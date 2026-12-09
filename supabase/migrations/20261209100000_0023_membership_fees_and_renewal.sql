-- TDSP 0023_membership_fees_and_renewal -- applied to DEV on Ecky's approval (9 Dec 2026). NOT applied to production.
-- Scope: Phase 2 / change request (fees, renewal and the limited dashboard are outside the TSh 350,000 Phase 1 scope).
--
-- Model (Ecky, 9 Dec 2026). Authentication, membership status and package entitlements stay separate:
--   auth            : a signed-in user (no new auth role; user_roles still holds Staff/Admin only)
--   membership state: none | pending (an application in membership_applications) | free | active | suspended | ended
--   package         : memberships.category (kawaida|hai|premium|null), billing_cycle (yearly|monthly), valid_until
-- Fees: Kawaida 20,000/yr or 2,000/mo; Hai 50,000 or 5,000; Premium 100,000 or 10,000; joining fee 10,000 ONCE for everyone.
-- Journey: register -> pay the joining fee (receipt) -> staff verify and approve (member number) -> FREE member (limited dashboard)
--   -> choose Kawaida/Hai/Premium, monthly or yearly -> Pay Now (receipt) or Pay Later (a saved selection only, NO payment record)
--   -> staff verify the package payment -> ACTIVE. The joining fee and the package are always TWO separate payments.
-- Transitions (derived from verified payments and dates, so no scheduled job is needed):
--   applicant + verified joining fee, then approval -> FREE (category null)
--   FREE + verified package payment                 -> ACTIVE (valid_until = old end date or today, + 1 month / 1 year)
--   ACTIVE -> valid_until + 3 days of grace has passed -> FREE (the ended package stays on record; number and history kept)
--   renewal on time or inside the grace period continues from the old end date (no gap, no lost days).
-- Package selection ("pay later") lives on memberships.selected_* (no new table). It grants nothing and charges nothing.
-- Free members: profile, membership/payments and notifications ONLY. Every other member function still demands ACTIVE.
-- Existing rows are unchanged. Legacy memberships (valid_until null) stay ACTIVE with no expiry.
-- NOTE: review_membership_application is NOT changed and still needs a category to approve; the form keeps asking for the
-- applicant's preferred package (non-binding), and the trigger in section 9 decides what they actually receive.

begin;

-- 1. Fee table. RLS on, no policies, no grants: read only through get_membership_fees().
create table public.membership_fees (
  category   text not null check (category in ('kawaida', 'hai', 'premium', 'all')),
  plan       text not null check (plan in ('yearly', 'monthly', 'joining')),
  amount_tzs integer not null check (amount_tzs > 0),
  source     text not null,
  primary key (category, plan),
  check ((plan = 'joining') = (category = 'all'))
);
alter table public.membership_fees enable row level security;
revoke all on public.membership_fees from public, anon, authenticated;
insert into public.membership_fees (category, plan, amount_tzs, source) values
  ('kawaida', 'yearly',  20000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('kawaida', 'monthly',  2000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('hai',     'yearly',  50000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('hai',     'monthly',  5000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('premium', 'yearly', 100000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('premium', 'monthly', 10000, 'TDSP membership form; confirmed by Ecky 9 Dec 2026'),
  ('all',     'joining', 10000, 'One-time joining fee for every member; confirmed by Ecky 9 Dec 2026');

create function public.get_membership_fees()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('category', category, 'plan', plan, 'amount_tzs', amount_tzs) order by category, plan), '[]'::jsonb)
  from public.membership_fees
$$;
revoke all on function public.get_membership_fees() from public, anon, authenticated;
grant execute on function public.get_membership_fees() to authenticated;

-- 2. Payments say what they pay for. The amount is set by the database from the fee table, never typed by the person.
--    plan null = joining fee only. joining_tzs > 0 = this payment includes the joining fee.
alter table public.membership_payments
  add column plan        text check (plan in ('yearly', 'monthly')),
  add column category    text check (category in ('kawaida', 'hai', 'premium')),
  add column joining_tzs integer not null default 0 check (joining_tzs >= 0),
  add constraint membership_payments_has_purpose check (plan is not null or joining_tzs > 0) not valid,   -- rows from 0022 predate this
  add constraint membership_payments_plan_needs_category check (plan is null or category is not null) not valid;

alter table public.memberships
  add column billing_cycle     text check (billing_cycle in ('yearly', 'monthly')),
  add column selected_category text check (selected_category in ('kawaida', 'hai', 'premium')),   -- chosen, not yet paid ("pay later")
  add column selected_plan     text check (selected_plan in ('yearly', 'monthly')),
  add column selected_at       timestamptz,
  add constraint memberships_selection_pair check ((selected_category is null) = (selected_plan is null));

-- The joining fee can be paid only once: at most one non-rejected payment may include it (database-enforced).
create unique index membership_payments_joining_once on public.membership_payments (user_id) where joining_tzs > 0 and status <> 'rejected';
-- One receipt waiting for review at a time per person (they can pay again after it is decided).
drop index public.membership_payments_one_live;
create unique index membership_payments_one_waiting on public.membership_payments (user_id) where status = 'submitted';

-- 3. Membership state. The latest membership wins (unchanged rule).
--    free   = approved member with no package, or a package that ended more than 3 days ago.
--    active = valid package, including the 3-day grace period after valid_until.
create or replace function private.membership_state(p_user uuid)
returns table(membership_id uuid, member_number text, category text, status text, valid_from date, valid_until date, approved_at timestamptz, applied_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.member_number, m.category,
         case when m.status <> 'active' then m.status
              when m.category is null then 'free'
              when m.valid_until is not null and m.valid_until + 3 < (now() at time zone 'Africa/Dar_es_Salaam')::date then 'free'
              else 'active' end,
         m.valid_from, m.valid_until, m.approved_at,
         (select a.created_at from public.membership_applications a where a.id = m.application_id and a.user_id = p_user)
  from public.memberships m where m.user_id = p_user order by m.approved_at desc limit 1
$$;

-- What the app reads. A free member gets only member.profile; the lapsed package and the grace period are reported, not hidden.
create or replace function private.member_access(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s record; m record; ents jsonb := '[]'::jsonb;
  v_today date := (now() at time zone 'Africa/Dar_es_Salaam')::date;
  v_in_grace boolean := false; v_lapsed boolean := false; v_cat text;
begin
  select * into s from private.membership_state(p_uid);
  if not found then return jsonb_build_object('status', 'none'); end if;
  select mm.billing_cycle, mm.category, mm.selected_category, mm.selected_plan into m from public.memberships mm where mm.id = s.membership_id;
  v_in_grace := s.status = 'active' and s.valid_until is not null and s.valid_until < v_today;
  v_lapsed   := s.status = 'free' and m.category is not null;            -- had a package that ended
  v_cat      := case when s.status = 'active' then s.category end;       -- entitlements follow the ACTIVE package only
  if s.status in ('active', 'free') then
    select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'access', k.access, 'usage_limit', k.usage_limit, 'limit_period', k.limit_period) order by k.key), '[]'::jsonb)
      into ents from (
        select 'member.profile'::text as key, 'unlimited'::text as access, null::integer as usage_limit, null::text as limit_period
        union all
        select * from (
          select distinct on (e.entitlement_key) e.entitlement_key, e.access, e.usage_limit, e.limit_period
          from public.category_entitlements e
          where v_cat is not null and e.approved and private.category_rank(e.category) <= private.category_rank(v_cat)
            and (e.effective_from is null or e.effective_from <= current_date)
            and (e.effective_to is null or e.effective_to >= current_date)
          order by e.entitlement_key, private.category_rank(e.category) desc) best) k;
  end if;
  return jsonb_build_object('status', s.status, 'member_number', s.member_number, 'category', v_cat,
    'package', m.category, 'billing_cycle', m.billing_cycle, 'selected_category', m.selected_category, 'selected_plan', m.selected_plan, 'lapsed', v_lapsed, 'in_grace', v_in_grace,
    'grace_until', case when s.valid_until is not null then (s.valid_until + 3) end,
    'valid_from', s.valid_from, 'valid_until', s.valid_until, 'approved_at', s.approved_at, 'applied_at', s.applied_at, 'entitlements', ents);
end $$;

create or replace function private.member_has_entitlement(p_user uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when s.status = 'free' then p_key = 'member.profile'            -- free: profile only, never a package benefit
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

-- 4. Free members may read their notifications (the limited dashboard's third section). Nothing else is opened.
create or replace function public.get_my_notification_counts()
returns table(total integer, unread integer) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status in ('active', 'free')) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query select count(*)::integer, (count(*) filter (where n.read_at is null))::integer
    from public.member_notifications n where n.user_id = auth.uid();
end $$;

create or replace function public.get_my_notifications(p_filter text default 'all', p_limit integer default 20, p_offset integer default 0)
returns table(id uuid, category text, title text, body text, link text, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status in ('active', 'free')) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select n.id, n.category, n.title, n.body, n.link, n.created_at, n.read_at
    from public.member_notifications n
    where n.user_id = auth.uid()
      and (coalesce(p_filter, 'all') = 'all' or (p_filter = 'unread' and n.read_at is null) or (p_filter = 'read' and n.read_at is not null))
    order by n.created_at desc, n.id
    limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
end $$;

create or replace function public.mark_all_my_notifications_read()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status in ('active', 'free')) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.mark_my_notification_read(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status in ('active', 'free')) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  update public.member_notifications set read_at = now() where id = p_id and user_id = auth.uid() and read_at is null;
end $$;
-- NOT changed (still ACTIVE only, so a free or lapsed member cannot use them): businesses, market listings, buyer requirements,
-- service requests, the entitlement matrix, and every table policy that calls membership_state() or member_has_entitlement().

-- 5. Choosing a package (Pay Later = this call alone) and paying. Applicants pay the joining fee only; members pay a package only.
create function public.select_my_package(p_category text, p_plan text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_mem uuid;
begin
  if v_uid is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  if p_category is not null and p_category not in ('kawaida', 'hai', 'premium') then raise exception 'invalid_category' using errcode = '22023'; end if;
  if p_plan is not null and p_plan not in ('yearly', 'monthly') then raise exception 'invalid_plan' using errcode = '22023'; end if;
  if (p_category is null) <> (p_plan is null) then raise exception 'invalid_plan' using errcode = '22023'; end if;   -- both or neither (neither clears)
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));
  select m.id into v_mem from public.memberships m where m.user_id = v_uid and m.status = 'active' order by m.approved_at desc limit 1;
  if v_mem is null then raise exception 'not_a_member' using errcode = '42501'; end if;       -- applicants cannot select a package
  if exists (select 1 from public.membership_payments p where p.user_id = v_uid and p.status = 'submitted') then
    raise exception 'payment_exists' using errcode = '23505';                                  -- no change while a receipt is being reviewed
  end if;
  update public.memberships set selected_category = p_category, selected_plan = p_plan, selected_at = case when p_category is null then null else now() end where id = v_mem;
  perform private.log_audit('membership.package_selected', 'membership', v_mem, jsonb_build_object('category', p_category, 'plan', p_plan));
end $$;
revoke all on function public.select_my_package(text, text) from public, anon, authenticated;
grant execute on function public.select_my_package(text, text) to authenticated;

drop function public.submit_membership_payment(text, integer, date, text);
-- p_plan null = the joining fee (applicants only). p_plan set = a package payment (members only); p_category defaults to their selection.
create function public.submit_membership_payment(p_ref text, p_plan text, p_category text, p_paid_on date, p_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_app uuid; v_cat text; v_mem record;
  v_package integer := 0; v_joining integer := 0; v_id uuid; v_constraint text;
begin
  if v_uid is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));
  if p_plan is not null and p_plan not in ('yearly', 'monthly') then raise exception 'invalid_plan' using errcode = '22023'; end if;
  if p_category is not null and p_category not in ('kawaida', 'hai', 'premium') then raise exception 'invalid_category' using errcode = '22023'; end if;

  select m.id, m.application_id, m.category, m.selected_category, m.selected_plan into v_mem from public.memberships m
   where m.user_id = v_uid and m.status = 'active' order by m.approved_at desc limit 1;
  if found then                                   -- a member (free, active or lapsed): package only, never the joining fee again
    p_plan := coalesce(p_plan, v_mem.selected_plan);
    v_cat  := coalesce(p_category, v_mem.selected_category);
    if p_plan is null or v_cat is null then raise exception 'package_required' using errcode = '22023'; end if;
    v_app := v_mem.application_id;
    select f.amount_tzs into v_package from public.membership_fees f where f.category = v_cat and f.plan = p_plan;
    if v_package is null then raise exception 'fee_not_set' using errcode = '22023'; end if;
  else                                            -- an applicant: the joining fee only, once
    if p_plan is not null or p_category is not null then raise exception 'joining_fee_only' using errcode = '22023'; end if;
    select a.id into v_app from public.membership_applications a
     where a.user_id = v_uid and a.status in ('submitted', 'needs_correction') order by a.created_at desc limit 1;
    if v_app is null then raise exception 'no_open_application' using errcode = '22023'; end if;
    select f.amount_tzs into v_joining from public.membership_fees f where f.category = 'all' and f.plan = 'joining';
    if v_joining is null then raise exception 'fee_not_set' using errcode = '22023'; end if;
    if exists (select 1 from public.membership_payments p where p.user_id = v_uid and p.joining_tzs > 0 and p.status <> 'rejected') then
      raise exception 'payment_exists' using errcode = '23505';        -- the joining fee is already paid or waiting for review
    end if;
  end if;

  if p_paid_on is null or p_paid_on > (now() at time zone 'Africa/Dar_es_Salaam')::date then raise exception 'invalid_date' using errcode = '22023'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> v_uid::text or not exists (
    select 1 from storage.objects o where o.bucket_id = 'payment-receipts' and o.name = p_path and o.owner_id = v_uid::text
  ) then raise exception 'receipt_not_found' using errcode = '22023'; end if;

  begin
    insert into public.membership_payments (application_id, user_id, transaction_ref, amount_tzs, paid_on, receipt_path, plan, category, joining_tzs)
    values (v_app, v_uid, btrim(p_ref), v_package + v_joining, p_paid_on, p_path, p_plan, v_cat, v_joining) returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'membership_payments_ref_live' then raise exception 'reference_used' using errcode = '23505'; end if;
    raise exception 'payment_exists' using errcode = '23505';
  end;
  perform private.log_audit('payment.submitted', 'membership_payment', v_id,
    jsonb_build_object('application_id', v_app, 'plan', p_plan, 'category', v_cat, 'package_tzs', v_package, 'joining_tzs', v_joining));
  return v_id;
end $$;
revoke all on function public.submit_membership_payment(text, text, text, date, text) from public, anon, authenticated;
grant execute on function public.submit_membership_payment(text, text, text, date, text) to authenticated;

-- 6. What the person sees: their state, what is owed, the fee list, the latest payment and their history, in one call.
create function public.get_my_billing()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  s record; v_joining integer; v_due boolean;
begin
  if v_uid is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  select * into s from private.membership_state(v_uid);
  select f.amount_tzs into v_joining from public.membership_fees f where f.category = 'all' and f.plan = 'joining';
  v_due := s.membership_id is null and not exists
           (select 1 from public.membership_payments p where p.user_id = v_uid and p.joining_tzs > 0 and p.status <> 'rejected');
  return jsonb_build_object(
    'state', coalesce(s.status, 'none'), 'joining_due', v_due, 'joining_tzs', v_joining,
    'fees', public.get_membership_fees(),
    'selection', (select jsonb_build_object('category', m.selected_category, 'plan', m.selected_plan, 'selected_at', m.selected_at)
                  from public.memberships m where m.id = s.membership_id and m.selected_category is not null),
    'payment', (select jsonb_build_object('transaction_ref', p.transaction_ref, 'amount_tzs', p.amount_tzs, 'paid_on', p.paid_on, 'plan', p.plan,
                                          'category', p.category, 'joining_tzs', p.joining_tzs, 'status', p.status, 'reject_reason', p.reject_reason, 'created_at', p.created_at)
                from public.membership_payments p where p.user_id = v_uid order by p.created_at desc limit 1),
    'history', coalesce((select jsonb_agg(jsonb_build_object('paid_on', p.paid_on, 'amount_tzs', p.amount_tzs, 'plan', p.plan, 'category', p.category,
                                          'joining_tzs', p.joining_tzs, 'status', p.status) order by p.created_at desc)
                from public.membership_payments p where p.user_id = v_uid), '[]'::jsonb));
end $$;
revoke all on function public.get_my_billing() from public, anon, authenticated;
grant execute on function public.get_my_billing() to authenticated;

create or replace function public.get_my_payment()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('transaction_ref', transaction_ref, 'amount_tzs', amount_tzs, 'paid_on', paid_on, 'plan', plan, 'category', category,
                            'joining_tzs', joining_tzs, 'status', status, 'reject_reason', reject_reason, 'created_at', created_at)
  from public.membership_payments where user_id = (select auth.uid()) order by created_at desc limit 1
$$;

-- 7. Staff: payments of one application, and a queue of every receipt waiting (renewals have no application in review).
create or replace function public.staff_application_payments(p_application uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'transaction_ref', transaction_ref, 'amount_tzs', amount_tzs, 'paid_on', paid_on,
                   'plan', plan, 'category', category, 'joining_tzs', joining_tzs, 'status', status, 'reject_reason', reject_reason, 'created_at', created_at) order by created_at desc)
                   from public.membership_payments where application_id = p_application), '[]'::jsonb);
end $$;

create function public.staff_pending_payments()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'application_id', p.application_id, 'full_name', pr.full_name,
                   'member_number', m.member_number, 'transaction_ref', p.transaction_ref, 'amount_tzs', p.amount_tzs, 'paid_on', p.paid_on,
                   'plan', p.plan, 'category', p.category, 'joining_tzs', p.joining_tzs, 'created_at', p.created_at) order by p.created_at)
                   from public.membership_payments p
                   left join public.profiles pr on pr.id = p.user_id
                   left join public.memberships m on m.application_id = p.application_id
                   where p.status = 'submitted'), '[]'::jsonb);
end $$;
revoke all on function public.staff_pending_payments() from public, anon, authenticated;
grant execute on function public.staff_pending_payments() to authenticated;

-- 8. Verifying a package payment from a member starts or renews the package: one month or one year from the old end date
--    (no gap when paid on time or inside the 3-day grace), otherwise from today. Verifying a joining-only payment changes nothing
--    here: the member number is issued when staff approve the application.
create or replace function public.review_membership_payment(p_payment uuid, p_decision text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_row public.membership_payments%rowtype; v_reason text := nullif(btrim(p_reason), '');
  v_mem record; v_today date := (now() at time zone 'Africa/Dar_es_Salaam')::date; v_base date; v_new date;
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('verified', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_decision = 'rejected' and v_reason is null then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into v_row from public.membership_payments where id = p_payment for update;
  if not found or v_row.status <> 'submitted' then raise exception 'not_reviewable' using errcode = '22023'; end if;
  if v_row.user_id = auth.uid() then raise exception 'own_payment' using errcode = '42501'; end if;
  update public.membership_payments
     set status = p_decision, reject_reason = case when p_decision = 'rejected' then v_reason end, verified_by = auth.uid(), verified_at = now()
   where id = p_payment;
  perform private.log_audit('payment.' || p_decision, 'membership_payment', p_payment, jsonb_build_object('application_id', v_row.application_id));
  if p_decision = 'verified' and v_row.plan is not null then
    select m.id, m.category, m.valid_until into v_mem from public.memberships m where m.application_id = v_row.application_id and m.status = 'active' for update;
    if found then                                  -- an existing member: start or renew the package
      v_base := case when v_mem.category is not null and v_mem.valid_until is not null and v_mem.valid_until + 3 >= v_today
                     then v_mem.valid_until else v_today end;
      v_new := (v_base + case v_row.plan when 'monthly' then interval '1 month' else interval '1 year' end)::date;
      update public.memberships
         set category = v_row.category, billing_cycle = v_row.plan, valid_until = v_new, selected_category = null, selected_plan = null, selected_at = null,
             valid_from = case when v_base = v_today then v_today else coalesce(valid_from, v_today) end
       where id = v_mem.id;
      perform private.log_audit('membership.package_renewed', 'membership', v_mem.id,
        jsonb_build_object('plan', v_row.plan, 'category', v_row.category, 'valid_until', v_new));
    end if;
  end if;
end $$;

-- 9. Approval (review_membership_application is unchanged) inserts the membership. When the application has payments, a VERIFIED
--    joining-fee payment is required and the new member starts FREE (no package, whatever category the approver passed).
--    No payment rows at all (legacy path) -> unchanged. A package is only ever started by a verified package payment (section 8).
create or replace function private.require_verified_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.membership_payments where application_id = new.application_id) then
    if not exists (select 1 from public.membership_payments where application_id = new.application_id and status = 'verified') then
      raise exception 'payment_not_verified' using errcode = '23514';
    end if;
    new.category := null; new.billing_cycle := null; new.valid_from := null; new.valid_until := null;
  end if;
  return new;
end $$;

commit;
