-- TDSP 0022_membership_payment_receipts -- APPLIED to DEV 8 Dec 2026 (Ecky approved). NOT applied to PROD.
-- Scope: Phase 2 / change request (payment proof is outside the Phase 1 scope).
-- Adds: one table, one private bucket, one permission, five functions and one guard on memberships.
-- Changes no existing table, row or function. Stores no fee amount and no payment account.

begin;

insert into public.permissions (key, area, description)
values ('payments.verify', 'membership', 'View payment receipts and verify or reject them');

create table public.membership_payments (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.membership_applications (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  transaction_ref text not null check (char_length(btrim(transaction_ref)) between 4 and 60),
  amount_tzs      integer not null check (amount_tzs between 1 and 100000000),   -- what the applicant says they paid
  paid_on         date not null,
  receipt_path    text not null unique,
  status          text not null default 'submitted' check (status in ('submitted', 'verified', 'rejected')),
  reject_reason   text check (reject_reason is null or char_length(reject_reason) <= 500),
  verified_by     uuid,                                                          -- no FK: history survives account removal
  verified_at     timestamptz,
  created_at      timestamptz not null default now()
);
-- One live receipt per application, and one live use of a transaction reference across all applicants.
create unique index membership_payments_one_live on public.membership_payments (application_id) where status <> 'rejected';
create unique index membership_payments_ref_live on public.membership_payments (lower(btrim(transaction_ref))) where status <> 'rejected';
create index membership_payments_user on public.membership_payments (user_id, created_at desc);
-- RLS on, NO policies and NO grants: only the functions below can touch the table.
alter table public.membership_payments enable row level security;
revoke all on public.membership_payments from public, anon, authenticated;

create function public.submit_membership_payment(p_ref text, p_amount integer, p_paid_on date, p_path text)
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

-- The caller's latest receipt (no file path, no reviewer).
create function public.get_my_payment()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('transaction_ref', transaction_ref, 'amount_tzs', amount_tzs, 'paid_on', paid_on,
                            'status', status, 'reject_reason', reject_reason, 'created_at', created_at)
  from public.membership_payments where user_id = (select auth.uid()) order by created_at desc limit 1
$$;

create function public.staff_application_payments(p_application uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'transaction_ref', transaction_ref, 'amount_tzs', amount_tzs,
                   'paid_on', paid_on, 'status', status, 'reject_reason', reject_reason, 'created_at', created_at) order by created_at desc)
                   from public.membership_payments where application_id = p_application), '[]'::jsonb);
end $$;

-- Returns the file path for a short-lived link and records who looked.
create function public.staff_open_receipt(p_payment uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  select receipt_path into v_path from public.membership_payments where id = p_payment;
  if v_path is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.log_audit('payment.receipt_viewed', 'membership_payment', p_payment);
  return v_path;
end $$;

create function public.review_membership_payment(p_payment uuid, p_decision text, p_reason text default null)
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

-- If a receipt was uploaded, membership cannot be created until one is verified. Applications with no upload
-- (paid at the office) are unchanged: the admin's existing "payment checked" confirmation still applies.
create function private.require_verified_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.membership_payments where application_id = new.application_id)
     and not exists (select 1 from public.membership_payments where application_id = new.application_id and status = 'verified') then
    raise exception 'payment_not_verified' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function private.require_verified_payment() from public, anon, authenticated;
create trigger memberships_require_verified_payment before insert on public.memberships
  for each row execute function private.require_verified_payment();

revoke all on function public.submit_membership_payment(text, integer, date, text) from public, anon, authenticated;
revoke all on function public.get_my_payment() from public, anon, authenticated;
revoke all on function public.staff_application_payments(uuid) from public, anon, authenticated;
revoke all on function public.staff_open_receipt(uuid) from public, anon, authenticated;
revoke all on function public.review_membership_payment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_membership_payment(text, integer, date, text) to authenticated;
grant execute on function public.get_my_payment() to authenticated;
grant execute on function public.staff_application_payments(uuid) to authenticated;
grant execute on function public.staff_open_receipt(uuid) to authenticated;
grant execute on function public.review_membership_payment(uuid, text, text) to authenticated;

-- Private bucket. An applicant may add files only inside their own folder; no applicant read, update or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png']);

create function private.receipt_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membership_payments where receipt_path = p_name)
$$;
revoke all on function private.receipt_is_registered(text) from public, anon, authenticated;
grant execute on function private.receipt_is_registered(text) to authenticated;

create policy payment_receipts_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy payment_receipts_select_verifier on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-receipts'
         and (select private.has_permission('payments.verify'))
         and private.receipt_is_registered(name));

commit;
