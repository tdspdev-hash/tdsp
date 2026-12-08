-- 0009 (PREPARED, NOT APPLIED). Requires 0005. Baseline member features, default-deny for everything else.
-- Baseline = granted to EVERY active, unexpired member regardless of category, without a category_entitlements row:
--   member.profile (already implicit in 0005) and the Jobs portal (agreed: all three categories). Dashboard, My Membership,
--   My Service Requests, Notifications and Settings are plain active-member pages, not entitlements.
-- Nothing else changes: markets, training, documents and the rest still need an APPROVED category mapping.
begin;

create table public.baseline_entitlements (
  entitlement_key text primary key references public.entitlements (key) on delete cascade,
  note            text not null
);
alter table public.baseline_entitlements enable row level security;
revoke all on public.baseline_entitlements from public, anon, authenticated;

insert into public.entitlements (key, description) values
  ('member.jobs.access',   'Open the Jobs portal (baseline for every active member; agreed)'),
  ('member.jobs.bookmark', 'Save jobs (baseline for every active member; agreed with the Jobs portal)'),
  ('member.jobs.apply',    'Apply for a job (baseline for every active member; agreed with the Jobs portal)');
insert into public.baseline_entitlements (entitlement_key, note) values
  ('member.profile',       'Own profile'),
  ('member.jobs.access',   'Jobs portal open to all active categories'),
  ('member.jobs.bookmark', 'Part of the Jobs portal'),
  ('member.jobs.apply',    'Part of the Jobs portal');

-- Same bodies as 0005 except the implicit "member.profile" becomes "any baseline key".
create or replace function private.member_has_entitlement(p_user uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when s.status <> 'active' then false
      when exists (select 1 from public.baseline_entitlements b where b.entitlement_key = p_key) then true
      when s.category is null then false
      else exists (
        select 1 from public.category_entitlements e
        where e.entitlement_key = p_key and e.approved and private.category_rank(e.category) <= private.category_rank(s.category)
          and (e.effective_from is null or e.effective_from <= current_date)
          and (e.effective_to is null or e.effective_to >= current_date))
    end from private.membership_state(p_user) s
  ), false)
$$;

create or replace function public.get_my_member_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s record; ents jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into s from private.membership_state(v_uid);
  if not found then return jsonb_build_object('status', 'none'); end if;
  if s.status = 'active' then
    select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'access', k.access, 'usage_limit', k.usage_limit, 'limit_period', k.limit_period) order by k.key), '[]'::jsonb)
      into ents from (
        select b.entitlement_key as key, 'unlimited'::text as access, null::integer as usage_limit, null::text as limit_period
          from public.baseline_entitlements b
        union all
        select * from (
          select distinct on (e.entitlement_key) e.entitlement_key, e.access, e.usage_limit, e.limit_period
          from public.category_entitlements e
          where e.approved and private.category_rank(e.category) <= private.category_rank(s.category)
            and (e.effective_from is null or e.effective_from <= current_date)
            and (e.effective_to is null or e.effective_to >= current_date)
            and not exists (select 1 from public.baseline_entitlements b where b.entitlement_key = e.entitlement_key)
          order by e.entitlement_key, private.category_rank(e.category) desc) best) k;
  end if;
  return jsonb_build_object('status', s.status, 'member_number', s.member_number, 'category', s.category,
                            'valid_from', s.valid_from, 'valid_until', s.valid_until,
                            'approved_at', s.approved_at, 'applied_at', s.applied_at, 'entitlements', ents);
end $$;

commit;
