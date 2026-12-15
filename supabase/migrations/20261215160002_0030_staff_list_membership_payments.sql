-- 0030_staff_list_membership_payments (applied to DEV and PROD on 15 Dec 2026). Purpose: the staff Payments page as a real ledger.
-- Today staff can only see receipts that are still WAITING (staff_pending_payments) or the receipts of one application.
-- Nobody can see what was verified or rejected, or total the money received: membership_payments has no read policy and
-- no function lists it. This adds ONE read-only function for people who already hold payments.verify (the permission the
-- queue and the decisions already need). It returns no receipt file path (a receipt is opened per payment through
-- staff_open_receipt(), which the database logs) and no private identity details.
-- Additive only: no table, column, policy or existing function is changed.

create function public.staff_list_membership_payments(p_status text default null, p_limit integer default 300, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('payments.verify'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  if p_status is not null and p_status not in ('submitted', 'verified', 'rejected') then raise exception 'bad_status' using errcode = '22023'; end if;
  return coalesce((
    select jsonb_agg(x.j order by x.created_at desc)
    from (
      select p.created_at,
             jsonb_build_object(
               'id', p.id, 'application_id', p.application_id, 'full_name', pr.full_name, 'member_number', m.member_number,
               'transaction_ref', p.transaction_ref, 'amount_tzs', p.amount_tzs, 'joining_tzs', p.joining_tzs, 'plan', p.plan,
               'category', p.category, 'paid_on', p.paid_on, 'status', p.status, 'reject_reason', p.reject_reason,
               'verified_by_name', vb.full_name, 'verified_at', p.verified_at, 'created_at', p.created_at
             ) as j
      from public.membership_payments p
      left join public.profiles pr on pr.id = p.user_id
      left join public.profiles vb on vb.id = p.verified_by
      left join public.memberships m on m.application_id = p.application_id
      where (p_status is null or p.status = p_status)
      order by p.created_at desc
      limit least(greatest(coalesce(p_limit, 300), 1), 500) offset greatest(coalesce(p_offset, 0), 0)
    ) x
  ), '[]'::jsonb);
end $$;

revoke all on function public.staff_list_membership_payments(text, integer, integer) from public, anon;
grant execute on function public.staff_list_membership_payments(text, integer, integer) to authenticated;
