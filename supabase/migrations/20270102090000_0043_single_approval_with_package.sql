-- 0043: one submission, one approval (Ecky, 2 Jan 2027). An applicant pays the joining fee and the package with one
-- receipt, and one staff action verifies that receipt and approves the application. Applied to DEV and PROD 2 Jan 2027.
-- Compatible with the screens already live: an applicant who sends no package still pays the joining fee only.

-- 1. An applicant may now include a package in the joining receipt. The database still works out every amount.
create or replace function public.submit_membership_payment(p_ref text, p_plan text, p_category text, p_paid_on date, p_path text)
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
  else                                            -- an applicant: the joining fee, once, with the package if one is given
    if (p_plan is null) <> (p_category is null) then raise exception 'package_required' using errcode = '22023'; end if;
    v_cat := p_category;
    select a.id into v_app from public.membership_applications a
     where a.user_id = v_uid and a.status in ('submitted', 'needs_correction') order by a.created_at desc limit 1;
    if v_app is null then raise exception 'no_open_application' using errcode = '22023'; end if;
    v_joining := private.joining_fee_for(v_uid);
    if v_joining is null then raise exception 'fee_not_set' using errcode = '22023'; end if;
    if exists (select 1 from public.membership_payments p where p.user_id = v_uid and p.joining_tzs > 0 and p.status <> 'rejected') then
      raise exception 'payment_exists' using errcode = '23505';        -- the joining fee is already paid or waiting for review
    end if;
  end if;

  if p_plan is not null then
    select f.amount_tzs into v_package from public.membership_fees f where f.category = v_cat and f.plan = p_plan;
    if v_package is null then raise exception 'fee_not_set' using errcode = '22023'; end if;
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

-- 2. A new membership starts the package that was paid with the joining fee; with no package paid it starts free, as before.
create or replace function private.require_verified_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_pay record;
  v_today date := (now() at time zone 'Africa/Dar_es_Salaam')::date;
begin
  if exists (select 1 from public.membership_payments where application_id = new.application_id) then
    if not exists (select 1 from public.membership_payments where application_id = new.application_id and status = 'verified') then
      raise exception 'payment_not_verified' using errcode = '23514';
    end if;
    select p.plan, p.category into v_pay from public.membership_payments p
     where p.application_id = new.application_id and p.status = 'verified' and p.plan is not null
     order by p.created_at desc limit 1;
    if found then
      new.category := v_pay.category;
      new.billing_cycle := v_pay.plan;
      new.valid_from := v_today;
      new.valid_until := (v_today + case v_pay.plan when 'monthly' then interval '1 month' else interval '1 year' end)::date;
    else
      new.category := null; new.billing_cycle := null; new.valid_from := null; new.valid_until := null;
    end if;
  end if;
  return new;
end $$;

-- 3. One staff action: verify the waiting receipt and approve the application. Both happen, or neither does.
-- The two functions it calls keep their own checks (own payment, own application, already a member, audit log).
create or replace function public.staff_approve_application(p_id uuid, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_pay record;
begin
  if auth.uid() is null or not coalesce(private.has_permission('admission.record') and private.has_permission('payments.verify'), false) then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  select p.id, p.status, p.category into v_pay from public.membership_payments p
   where p.application_id = p_id and p.status <> 'rejected'
   order by (p.status = 'submitted') desc, p.created_at desc limit 1;
  if not found then raise exception 'payment_missing' using errcode = '23514'; end if;
  if v_pay.status = 'submitted' then perform public.review_membership_payment(v_pay.id, 'verified', null); end if;
  return public.review_membership_application(p_id, 'approved', p_note, v_pay.category);
end $$;
revoke all on function public.staff_approve_application(uuid, text) from public, anon;
grant execute on function public.staff_approve_application(uuid, text) to authenticated;
