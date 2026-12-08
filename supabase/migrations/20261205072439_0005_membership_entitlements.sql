-- TDSP 0005_membership_entitlements -- PREPARED, NOT APPLIED. Needs Ecky's review.
-- Depends on 0001_identity, 0003_applicant_private_details, 0002_membership (all applied 1 Dec 2026).
-- Does NOT change or re-apply any applied migration: it ADDS columns and objects, and REPLACES one function
-- (review_membership_application) with a stricter one. See "Rollback" at the end.
--
-- What it adds
--   1. The APPROVED subscription category on a membership (not the applicant's request), plus validity dates.
--      Category is a subscription package: it is NOT a constitutional class (Founder/Ordinary/Honorary).
--   2. A database-driven entitlement system: a catalogue of feature keys and a per-category mapping with access
--      type, optional limit and period, effective dates, and an APPROVAL flag. Nothing is mapped and nothing is
--      approved here: no benefit, quota or price is invented. Until TDSP approves a mapping it grants nothing.
--      Inheritance (proposed principle, Ecky 2 Dec 2026): a mapping written for a category also applies to every HIGHER
--      category (Kawaida < Hai < Premium); a higher category may add its own row for the same key (for example
--      'unlimited' for Premium) and the most specific row at or below the member's own category wins.
--   3. Server-side checks (get_my_member_access, check_my_entitlement) so no feature relies on the browser.
--   4. Explicit permissions (never roles): membership.category.assign, membership.status.manage, admission.record,
--      entitlements.configure, entitlements.approve. Nobody holds any of them until Ecky grants one by SQL.
--   5. The requested category chosen at sign-up is copied onto the application (validated, server-side).
--   6. review_membership_application now needs the explicit permission admission.record (the Admin ROLE alone no
--      longer decides), records the approved category and start date, and writes an audit entry.
--
-- NOT built here (blocked by TDSP decisions and the payment change request, doc 23): payment records, payment
-- verification, official receipt, the rule "no activation without verified payment". Until they exist, admission
-- is a manual decision by a named permission holder and payment must be checked OUTSIDE the system. Entitlement
-- usage COUNTING is also not built: limits are stored and returned, enforcement of a counter needs the services
-- that consume them.

begin;

-- ============================================================================
-- 1. Permissions: extend the allowed list
-- ============================================================================
alter table public.staff_permissions drop constraint staff_permissions_permission_check;
alter table public.staff_permissions add constraint staff_permissions_permission_check
  check (permission in ('applicant_private.view', 'admission.record', 'membership.category.assign',
                        'membership.status.manage', 'entitlements.configure', 'entitlements.approve'));

-- ============================================================================
-- 2. Approved category and validity on the membership
-- ============================================================================
alter table public.memberships
  add column category    text check (category in ('kawaida', 'hai', 'premium')),
  add column valid_from  date,
  add column valid_until date,
  add constraint memberships_validity_order check (valid_until is null or valid_from is null or valid_until >= valid_from);
-- valid_until stays NULL (no expiry) until TDSP decides the period and renewal rules (D3).
grant select (category, valid_from, valid_until) on public.memberships to authenticated;

-- Requested category chosen at sign-up -> application (validated; metadata is untrusted input, never used for access).
create function private.set_requested_category()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  select u.raw_user_meta_data ->> 'requested_category' into v from auth.users u where u.id = new.user_id;
  if new.requested_category is null and v in ('kawaida', 'hai', 'premium') then
    new.requested_category := v;
  end if;
  return new;
end $$;
revoke all on function private.set_requested_category() from public, anon, authenticated;
create trigger membership_applications_requested_category before insert on public.membership_applications
  for each row execute function private.set_requested_category();

-- ============================================================================
-- 3. Entitlements (configuration, no secrets). RLS on, no policies, no grants: only definer functions touch them.
-- ============================================================================
create table public.entitlements (
  key         text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  description text not null,
  created_at  timestamptz not null default now()
);
create table public.category_entitlements (
  category           text not null check (category in ('kawaida', 'hai', 'premium')),
  entitlement_key    text not null references public.entitlements (key) on delete cascade,
  access             text not null check (access in ('unlimited', 'limited')),
  usage_limit        integer check (usage_limit is null or usage_limit > 0),
  limit_period       text check (limit_period is null or limit_period in ('day', 'week', 'month', 'year')),
  effective_from     date,
  effective_to       date,
  approved           boolean not null default false,   -- grants NOTHING until true
  approval_reference text,                             -- where TDSP approved it (document, meeting, date)
  proposed_by        uuid,
  approved_by        uuid,
  updated_at         timestamptz not null default now(),
  primary key (category, entitlement_key),
  check (access = 'limited' or (usage_limit is null and limit_period is null)),
  check (effective_to is null or effective_from is null or effective_to >= effective_from),
  check (not approved or (approval_reference is not null and approved_by is not null))
);
alter table public.entitlements          enable row level security;
alter table public.category_entitlements enable row level security;
revoke all on public.entitlements, public.category_entitlements from public, anon, authenticated;
create trigger category_entitlements_touch before update on public.category_entitlements
  for each row execute function private.touch_updated_at();

-- Catalogue of PROPOSED technical keys (descriptions only; no category mapping, no approval).
insert into public.entitlements (key, description) values
  ('member.profile',                'Own member profile (always available to an active member; not a paid benefit)'),
  ('member.resources.basic',        'Basic information and resources (proposed, awaiting TDSP approval)'),
  ('member.resources.advanced',     'Expanded information and resources (proposed, awaiting TDSP approval)'),
  ('member.training.general',       'General training (proposed, awaiting TDSP approval)'),
  ('member.training.priority',      'Priority training invitations (proposed, awaiting TDSP approval)'),
  ('member.opportunities.general',  'General opportunity information (proposed, awaiting TDSP approval)'),
  ('member.opportunities.priority', 'Priority consideration for opportunities (proposed, awaiting TDSP approval)'),
  ('member.professional_advice',    'Professional advice (proposed, awaiting TDSP approval)'),
  ('member.market_links',           'Market and stakeholder linkage (proposed, awaiting TDSP approval)'),
  ('member.business_support',       'Business support (proposed, awaiting TDSP approval)'),
  ('member.premium_services',       'Premium member services (proposed, awaiting TDSP approval)');

-- ============================================================================
-- 4. Server-side access functions
-- ============================================================================
-- The effective state of a user's membership, computed in one place. 'none' when there is no membership row.
-- expired = active but past valid_until. The latest membership wins.
create function private.membership_state(p_user uuid)
returns table (membership_id uuid, member_number text, category text, status text, valid_from date, valid_until date, approved_at timestamptz, applied_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.member_number, m.category,
         case when m.status = 'active' and m.valid_until is not null and m.valid_until < current_date then 'expired' else m.status end,
         m.valid_from, m.valid_until, m.approved_at,
         (select a.created_at from public.membership_applications a where a.id = m.application_id and a.user_id = p_user)
  from public.memberships m where m.user_id = p_user order by m.approved_at desc limit 1
$$;
revoke all on function private.membership_state(uuid) from public, anon, authenticated;

create function private.category_rank(p text)
returns integer language sql immutable set search_path = '' as $$
  select case p when 'kawaida' then 1 when 'hai' then 2 when 'premium' then 3 end
$$;
revoke all on function private.category_rank(text) from public, anon, authenticated;

-- True when the user is an ACTIVE, unexpired member whose approved category (or a lower one, by inheritance) has the
-- entitlement approved and in date.
create function private.member_has_entitlement(p_user uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when s.status <> 'active' then false
      when p_key = 'member.profile' then true
      when s.category is null then false
      else exists (
        select 1 from public.category_entitlements e
        where e.entitlement_key = p_key and e.approved and private.category_rank(e.category) <= private.category_rank(s.category)
          and (e.effective_from is null or e.effective_from <= current_date)
          and (e.effective_to is null or e.effective_to >= current_date))
    end from private.membership_state(p_user) s
  ), false)
$$;
revoke all on function private.member_has_entitlement(uuid, text) from public, anon, authenticated;
grant execute on function private.member_has_entitlement(uuid, text) to authenticated;   -- usable inside future RLS policies

-- What the dashboard shows. Returns the caller's own state only; never another person's.
create function public.get_my_member_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); s record; ents jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into s from private.membership_state(v_uid);
  if not found then return jsonb_build_object('status', 'none'); end if;
  if s.status = 'active' then
    select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'access', k.access, 'usage_limit', k.usage_limit, 'limit_period', k.limit_period) order by k.key), '[]'::jsonb)
      into ents from (
        select 'member.profile'::text as key, 'unlimited'::text as access, null::integer as usage_limit, null::text as limit_period
        union all
        select * from (
          select distinct on (e.entitlement_key) e.entitlement_key, e.access, e.usage_limit, e.limit_period
          from public.category_entitlements e
          where e.approved and private.category_rank(e.category) <= private.category_rank(s.category)
            and (e.effective_from is null or e.effective_from <= current_date)
            and (e.effective_to is null or e.effective_to >= current_date)
          order by e.entitlement_key, private.category_rank(e.category) desc) best) k;
  end if;
  return jsonb_build_object('status', s.status, 'member_number', s.member_number, 'category', s.category,
                            'valid_from', s.valid_from, 'valid_until', s.valid_until,
                            'approved_at', s.approved_at, 'applied_at', s.applied_at, 'entitlements', ents);
end $$;

-- Boolean check for server code and RPCs that gate a feature.
create function public.check_my_entitlement(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.member_has_entitlement((select auth.uid()), p_key)
$$;

-- The APPROVED category matrix, for the "included in higher categories" part of the dashboard. Members only.
create function public.get_approved_entitlement_matrix()
returns table (category text, entitlement_key text, access text, usage_limit integer, limit_period text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query select e.category, e.entitlement_key, e.access, e.usage_limit, e.limit_period
    from public.category_entitlements e
    where e.approved and (e.effective_to is null or e.effective_to >= current_date) order by 1, 2;
end $$;

revoke all on function public.get_my_member_access(), public.check_my_entitlement(text), public.get_approved_entitlement_matrix() from public, anon, authenticated;
grant execute on function public.get_my_member_access(), public.check_my_entitlement(text), public.get_approved_entitlement_matrix() to authenticated;

-- ============================================================================
-- 5. Administrative changes: explicit permissions, reasons required, audited, one record at a time.
-- ============================================================================
create function public.admin_set_membership_category(p_membership_id uuid, p_category text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text; v_user uuid;
begin
  if auth.uid() is null or not private.has_permission('membership.category.assign') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_category is null or p_category not in ('kawaida', 'hai', 'premium') then raise exception 'invalid_category' using errcode = '22023'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  select category, user_id into v_old, v_user from public.memberships where id = p_membership_id for update;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if v_user = auth.uid() then raise exception 'own_membership' using errcode = '42501'; end if;   -- nobody changes their own category
  update public.memberships set category = p_category where id = p_membership_id;
  perform private.log_audit('membership.category_set', 'membership', p_membership_id,
    jsonb_build_object('from', v_old, 'to', p_category, 'reason', left(btrim(p_reason), 500)));
end $$;

create function public.admin_set_membership_status(p_membership_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text; v_user uuid;
begin
  if auth.uid() is null or not private.has_permission('membership.status.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('active', 'suspended', 'ended') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  select status, user_id into v_old, v_user from public.memberships where id = p_membership_id for update;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if v_user = auth.uid() then raise exception 'own_membership' using errcode = '42501'; end if;
  update public.memberships set status = p_status where id = p_membership_id;
  perform private.log_audit('membership.status_set', 'membership', p_membership_id,
    jsonb_build_object('from', v_old, 'to', p_status, 'reason', left(btrim(p_reason), 500)));
end $$;

-- Propose or change a mapping (never approves). Needs entitlements.configure.
create function public.admin_propose_category_entitlement(p_category text, p_key text, p_access text, p_limit integer, p_period text,
                                                          p_from date, p_to date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('entitlements.configure') then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.category_entitlements (category, entitlement_key, access, usage_limit, limit_period, effective_from, effective_to, approved, proposed_by)
  values (p_category, p_key, p_access, p_limit, p_period, p_from, p_to, false, auth.uid())
  on conflict (category, entitlement_key) do update
    set access = excluded.access, usage_limit = excluded.usage_limit, limit_period = excluded.limit_period,
        effective_from = excluded.effective_from, effective_to = excluded.effective_to,
        approved = false, approval_reference = null, approved_by = null, proposed_by = auth.uid();   -- any change needs approval again
  perform private.log_audit('entitlement.proposed', 'entitlement', null, jsonb_build_object('category', p_category, 'key', p_key, 'access', p_access, 'limit', p_limit, 'period', p_period));
end $$;

-- Approve a mapping with its TDSP reference. Needs entitlements.approve and a DIFFERENT person than the proposer.
create function public.admin_approve_category_entitlement(p_category text, p_key text, p_reference text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_proposer uuid;
begin
  if auth.uid() is null or not private.has_permission('entitlements.approve') then raise exception 'forbidden' using errcode = '42501'; end if;
  if nullif(btrim(p_reference), '') is null then raise exception 'reference_required' using errcode = '22023'; end if;
  select proposed_by into v_proposer from public.category_entitlements where category = p_category and entitlement_key = p_key for update;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if v_proposer is not distinct from auth.uid() then raise exception 'self_approval' using errcode = '42501'; end if;
  update public.category_entitlements set approved = true, approval_reference = left(btrim(p_reference), 300), approved_by = auth.uid()
   where category = p_category and entitlement_key = p_key;
  perform private.log_audit('entitlement.approved', 'entitlement', null, jsonb_build_object('category', p_category, 'key', p_key, 'reference', left(btrim(p_reference), 300)));
end $$;

revoke all on function public.admin_set_membership_category(uuid, text, text), public.admin_set_membership_status(uuid, text, text),
  public.admin_propose_category_entitlement(text, text, text, integer, text, date, date),
  public.admin_approve_category_entitlement(text, text, text) from public, anon, authenticated;
grant execute on function public.admin_set_membership_category(uuid, text, text), public.admin_set_membership_status(uuid, text, text),
  public.admin_propose_category_entitlement(text, text, text, integer, text, date, date),
  public.admin_approve_category_entitlement(text, text, text) to authenticated;

-- ============================================================================
-- 6. Admission decision: replace the 0002 function (Admin ROLE alone is no longer enough).
--    Now needs the explicit permission admission.record, records the approved category and start date, and refuses
--    to decide your own application. Payment verification is NOT checked: that workflow does not exist yet.
--    OPEN (D5, D6, D7): who admits (General Meeting vs delegation) and the meeting reference are not recorded yet.
-- ============================================================================
drop function public.review_membership_application(uuid, text, text);
create function public.review_membership_application(p_id uuid, p_decision text, p_note text default null, p_category text default null)
returns text   -- Member ID on approval, otherwise null
language plpgsql security definer set search_path = '' as $$
declare
  v_app    public.membership_applications%rowtype;
  v_next   integer;
  v_number text;
  v_note   text := nullif(btrim(p_note), '');
  v_owner  uuid;
  v_cat    text;
begin
  if auth.uid() is null or not private.has_permission('admission.record') then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'needs_correction', 'rejected') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision <> 'approved' and v_note is null then
    raise exception 'note_required' using errcode = '22023';
  end if;
  select user_id into v_owner from public.membership_applications where id = p_id;
  if v_owner is null then raise exception 'not_reviewable' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_owner::text, 0));
  select * into v_app from public.membership_applications where id = p_id for update;
  if not found or v_app.status <> 'submitted' then raise exception 'not_reviewable' using errcode = '22023'; end if;
  if v_app.user_id = auth.uid() then raise exception 'own_application' using errcode = '42501'; end if;
  if p_decision = 'approved' and exists (
    select 1 from public.memberships m where m.user_id = v_app.user_id and m.status in ('active', 'suspended')
  ) then raise exception 'already_member' using errcode = '23505'; end if;

  if p_decision = 'approved' then
    v_cat := coalesce(p_category, v_app.requested_category);        -- the approver may confirm or change the requested category
    if v_cat is null or v_cat not in ('kawaida', 'hai', 'premium') then raise exception 'category_required' using errcode = '22023'; end if;
  end if;

  update public.membership_applications
     set status = p_decision, review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;

  if p_decision = 'approved' then
    update private.member_number_counter set last_value = last_value + 1 where only_row returning last_value into v_next;
    v_number := 'TDSP/' || case when v_next < 10000 then lpad(v_next::text, 4, '0') else v_next::text end
                || '/' || to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY');
    insert into public.memberships (member_number, application_id, user_id, approved_by, category, valid_from)
    values (v_number, p_id, v_app.user_id, auth.uid(), v_cat, current_date);
  end if;

  perform private.log_audit('membership.' || p_decision, 'membership_application', p_id,
                            jsonb_build_object('member_number', v_number, 'category', v_cat));
  return v_number;
end $$;
revoke all on function public.review_membership_application(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.review_membership_application(uuid, text, text, text) to authenticated;

commit;

-- Rollback (only if no membership has been approved through the new function): drop the new functions and tables
-- (entitlements, category_entitlements), drop memberships.category/valid_from/valid_until and the trigger
-- membership_applications_requested_category, restore the old staff_permissions check, and re-create the 0002
-- review_membership_application(uuid, text, text) from the 0002 file. Data in the dropped columns would be lost.
-- Grant permissions by name in the SQL Editor, for example:
--   insert into public.staff_permissions (user_id, permission) values ('<auth user uuid>', 'admission.record');
-- Never commit real ids.
