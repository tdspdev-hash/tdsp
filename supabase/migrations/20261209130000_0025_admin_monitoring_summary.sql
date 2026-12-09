-- 0025 Admin monitoring summary (prepared 9 Dec 2026). ADDITIVE ONLY: one new read-only function, no table or data change.
-- Returns counts for the administrator's monitoring page. Admin role only (private.has_role('admin')); anon cannot execute.
-- It reports what the database knows. Email failures, auth errors, upload errors and backups are NOT recorded in the
-- database, so the page shows them as "not configured" instead of inventing numbers.
create or replace function public.admin_monitoring_summary()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Dar_es_Salaam')::date;
begin
  if not coalesce(private.has_role('admin'), false) then raise exception 'not_authorised' using errcode = '42501'; end if;
  return jsonb_build_object(
    'checked_at', now(),
    'pending_registrations', (select count(*) from public.membership_applications where status = 'submitted'),
    'joining_receipts_waiting', (select count(*) from public.membership_payments where status = 'submitted' and joining_tzs > 0 and plan is null),
    'package_payments_waiting', (select count(*) from public.membership_payments where status = 'submitted' and plan is not null),
    'rejected_payments_7d', (select count(*) from public.membership_payments where status = 'rejected' and verified_at > now() - interval '7 days'),
    'members_total', (select count(*) from public.memberships),
    'members_with_package', (select count(*) from public.memberships m, lateral private.membership_state(m.user_id) s where s.membership_id = m.id and s.status = 'active' and (s.valid_until is null or s.valid_until >= v_today)),
    'members_in_grace', (select count(*) from public.memberships m, lateral private.membership_state(m.user_id) s where s.membership_id = m.id and s.status = 'active' and s.valid_until < v_today),
    'members_basic_access', (select count(*) from public.memberships m, lateral private.membership_state(m.user_id) s where s.membership_id = m.id and s.status = 'free'),
    'admin_actions_7d', (select count(*) from public.audit_log where created_at > now() - interval '7 days'),
    'recent_actions', coalesce((select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'entity', a.entity_type) order by a.created_at desc)
                                from (select * from public.audit_log order by created_at desc limit 10) a), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_monitoring_summary() from public, anon, authenticated;
grant execute on function public.admin_monitoring_summary() to authenticated;
