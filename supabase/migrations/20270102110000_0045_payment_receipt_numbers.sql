-- 0045: TDSP's own receipt for a verified payment (Ecky, 2 Jan 2027). Every verified payment gets a number that is
-- unique, given by the database and never changed. Applied to DEV and PROD 2 Jan 2027.
-- Adds one column, one sequence, one trigger and one read function. Numbers payments that are already verified.
begin;

alter table public.membership_payments add column receipt_number text unique;
create sequence private.payment_receipt_seq;

create function private.set_receipt_number()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_n text;
begin
  if tg_op = 'UPDATE' and old.receipt_number is not null then
    new.receipt_number := old.receipt_number;            -- issued once, kept for good
  elsif new.status = 'verified' then
    v_n := nextval('private.payment_receipt_seq')::text; -- a sequence never hands out the same number twice
    new.receipt_number := 'TDSP/RCT/' || lpad(v_n, greatest(4, length(v_n)), '0') || '/'
      || to_char(coalesce(new.verified_at, now()) at time zone 'Africa/Dar_es_Salaam', 'YYYY');
  else
    new.receipt_number := null;                          -- nobody can type their own
  end if;
  return new;
end $$;
revoke all on function private.set_receipt_number() from public, anon, authenticated;

create trigger membership_payments_receipt_number before insert or update on public.membership_payments
  for each row execute function private.set_receipt_number();

-- Payments verified before today get numbers too, oldest first.
do $$
declare r record;
begin
  for r in select id from public.membership_payments where status = 'verified' and receipt_number is null order by verified_at, created_at loop
    update public.membership_payments set status = status where id = r.id;
  end loop;
end $$;

-- The facts printed on one receipt. Only for people who may verify payments; only for a verified payment.
create function public.staff_payment_receipt(p_payment uuid)
returns table (receipt_number text, full_name text, email text, member_number text, reference text,
               amount_tzs integer, joining_tzs integer, plan text, category text, paid_on date, verified_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return query
    select p.receipt_number, a.full_name::text, a.email::text, m.member_number::text, p.transaction_ref::text,
           p.amount_tzs, p.joining_tzs, p.plan::text, p.category::text, p.paid_on, p.verified_at
      from public.membership_payments p
      join public.membership_applications a on a.id = p.application_id
      left join public.memberships m on m.application_id = p.application_id
     where p.id = p_payment and p.status = 'verified' and p.receipt_number is not null;
end $$;
revoke all on function public.staff_payment_receipt(uuid) from public, anon;
grant execute on function public.staff_payment_receipt(uuid) to authenticated;

commit;
