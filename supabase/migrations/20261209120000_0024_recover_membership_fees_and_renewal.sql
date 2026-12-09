-- 0024 recovery of migration 0023 (two-stage membership). PREPARED, NOT APPLIED to any database (9 Dec 2026).
-- Forward-only: it never reverts 0023's file, it restores the behaviour that existed before it.
--   * Restores the 12 functions 0023 replaced to their last pre-0023 definitions (copied verbatim from migrations 0005, 0006, 0021, 0022).
--   * Drops the functions 0023 added (select_my_package, get_my_billing, staff_pending_payments, get_membership_fees and the
--     5-argument submit_membership_payment), and 0023's two unique indexes.
--   * Restores membership_payments_one_live only when no person has two live payments (it needs the old one-payment-per-application rule);
--     otherwise it raises a NOTICE and leaves it out, so this migration cannot fail on real data.
--   * Keeps every table, column and row: membership_fees, membership_payments.plan/category/joining_tzs,
--     memberships.billing_cycle/selected_*. Dropping them would destroy data and is not needed to restore the old behaviour.
-- After this, members the old rules call "active" are active again; nobody gets the 'free' state; package payments are not recognised.
-- Test it first as a rolled-back transaction on DEV; apply to DEV only with Ecky's approval.

-- 1. Remove what 0023 added.
drop function if exists public.select_my_package(text, text);
drop function if exists public.get_my_billing();
drop function if exists public.staff_pending_payments();
drop function if exists public.get_membership_fees();
drop function if exists public.submit_membership_payment(text, text, text, date, text);
drop index if exists public.membership_payments_joining_once;
drop index if exists public.membership_payments_one_waiting;

-- 2. Restore the previous one-live-payment-per-application rule, only if the data allows it.
do $$
begin
  if exists (select 1 from public.membership_payments where status <> 'rejected' group by application_id having count(*) > 1) then
    raise notice 'membership_payments_one_live NOT restored: some application has more than one live payment (joining fee and package).';
  else
    create unique index if not exists membership_payments_one_live on public.membership_payments (application_id) where status <> 'rejected';
  end if;
end
$$;

-- 3. Restore the previous function definitions (verbatim from the migrations named in each comment).

-- private.membership_state (from migration 0005)
create or replace function private.membership_state(p_user uuid)
returns table (membership_id uuid, member_number text, category text, status text, valid_from date, valid_until date, approved_at timestamptz, applied_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.member_number, m.category,
         case when m.status = 'active' and m.valid_until is not null and m.valid_until < current_date then 'expired' else m.status end,
         m.valid_from, m.valid_until, m.approved_at,
         (select a.created_at from public.membership_applications a where a.id = m.application_id and a.user_id = p_user)
  from public.memberships m where m.user_id = p_user order by m.approved_at desc limit 1
$$;

-- private.member_access (from migration 0021)
create or replace function private.member_access(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s record; ents jsonb := '[]'::jsonb;
begin
  select * into s from private.membership_state(p_uid);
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
    'valid_from', s.valid_from, 'valid_until', s.valid_until, 'approved_at', s.approved_at, 'applied_at', s.applied_at, 'entitlements', ents);
end $$;

-- private.member_has_entitlement (from migration 0005)
create or replace function private.member_has_entitlement(p_user uuid, p_key text)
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

-- public.get_my_notification_counts (from migration 0006)
create or replace function public.get_my_notification_counts()
returns table (total integer, unread integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query select count(*)::integer, (count(*) filter (where n.read_at is null))::integer
    from public.member_notifications n where n.user_id = auth.uid();
end $$;

-- public.get_my_notifications (from migration 0006)
create or replace function public.get_my_notifications(p_filter text default 'all', p_limit integer default 20, p_offset integer default 0)
returns table (id uuid, category text, title text, body text, link text, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select n.id, n.category, n.title, n.body, n.link, n.created_at, n.read_at
    from public.member_notifications n
    where n.user_id = auth.uid()
      and (coalesce(p_filter, 'all') = 'all'
           or (p_filter = 'unread' and n.read_at is null)
           or (p_filter = 'read' and n.read_at is not null))
    order by n.created_at desc, n.id
    limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- public.mark_all_my_notifications_read (from migration 0006)
create or replace function public.mark_all_my_notifications_read()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- public.mark_my_notification_read (from migration 0006)
create or replace function public.mark_my_notification_read(p_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now()
   where id = p_id and user_id = auth.uid() and read_at is null;
end $$;

-- public.submit_membership_payment (from migration 0022)
create or replace function public.submit_membership_payment(p_ref text, p_amount integer, p_paid_on date, p_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_app uuid;
  v_id  uuid;
  v_constraint text;
begin
  if v_uid is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));
  select id into v_app from public.membership_applications
   where user_id = v_uid and status in ('submitted', 'needs_correction') order by created_at desc limit 1;
  if v_app is null then raise exception 'no_open_application' using errcode = '22023'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Africa/Dar_es_Salaam')::date then
    raise exception 'invalid_date' using errcode = '22023';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> v_uid::text or not exists (
    select 1 from storage.objects o where o.bucket_id = 'payment-receipts' and o.name = p_path and o.owner_id = v_uid::text
  ) then
    raise exception 'receipt_not_found' using errcode = '22023';
  end if;
  begin
    insert into public.membership_payments (application_id, user_id, transaction_ref, amount_tzs, paid_on, receipt_path)
    values (v_app, v_uid, btrim(p_ref), p_amount, p_paid_on, p_path) returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'membership_payments_ref_live' then raise exception 'reference_used' using errcode = '23505'; end if;
    raise exception 'payment_exists' using errcode = '23505';
  end;
  perform private.log_audit('payment.submitted', 'membership_payment', v_id, jsonb_build_object('application_id', v_app));
  return v_id;
end $$;
revoke all on function public.submit_membership_payment(text, integer, date, text) from public, anon, authenticated;
grant execute on function public.submit_membership_payment(text, integer, date, text) to authenticated;

-- public.get_my_payment (from migration 0022)
create or replace function public.get_my_payment()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('transaction_ref', transaction_ref, 'amount_tzs', amount_tzs, 'paid_on', paid_on,
                            'status', status, 'reject_reason', reject_reason, 'created_at', created_at)
  from public.membership_payments where user_id = (select auth.uid()) order by created_at desc limit 1
$$;

-- public.staff_application_payments (from migration 0022)
create or replace function public.staff_application_payments(p_application uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'transaction_ref', transaction_ref, 'amount_tzs', amount_tzs,
                   'paid_on', paid_on, 'status', status, 'reject_reason', reject_reason, 'created_at', created_at) order by created_at desc)
                   from public.membership_payments where application_id = p_application), '[]'::jsonb);
end $$;

-- public.review_membership_payment (from migration 0022)
create or replace function public.review_membership_payment(p_payment uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_row    public.membership_payments%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('verified', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_decision = 'rejected' and v_reason is null then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into v_row from public.membership_payments where id = p_payment for update;
  if not found or v_row.status <> 'submitted' then raise exception 'not_reviewable' using errcode = '22023'; end if;
  if v_row.user_id = auth.uid() then raise exception 'own_payment' using errcode = '42501'; end if;
  update public.membership_payments
     set status = p_decision, reject_reason = case when p_decision = 'rejected' then v_reason end,
         verified_by = auth.uid(), verified_at = now()
   where id = p_payment;
  perform private.log_audit('payment.' || p_decision, 'membership_payment', p_payment,
                            jsonb_build_object('application_id', v_row.application_id));
end $$;

-- private.require_verified_payment (from migration 0022)
create or replace function private.require_verified_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.membership_payments where application_id = new.application_id)
     and not exists (select 1 from public.membership_payments where application_id = new.application_id and status = 'verified') then
    raise exception 'payment_not_verified' using errcode = '23514';
  end if;
  return new;
end $$;
