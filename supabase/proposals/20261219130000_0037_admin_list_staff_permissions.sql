-- PROPOSAL 0037 (NOT APPLIED). Needs Ecky's approval, a DEV dry run, then PROD.
-- Purpose: let an administrator READ which permissions each staff member holds, so the Staff & Permissions page can show them.
-- Read-only: no table, policy or grant is changed. Existing admin_grant_permission / admin_revoke_permission stay as they are.
-- Rollback: drop function public.admin_list_staff_permissions();
begin;
create function public.admin_list_staff_permissions()
returns table (user_id uuid, permission text, granted_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select sp.user_id, sp.permission, sp.granted_at from public.staff_permissions sp where sp.revoked_at is null order by sp.user_id, sp.permission;
end $$;
revoke all on function public.admin_list_staff_permissions() from public, anon;
grant execute on function public.admin_list_staff_permissions() to authenticated;
commit;
