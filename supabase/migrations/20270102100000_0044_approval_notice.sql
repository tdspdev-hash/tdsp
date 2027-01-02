-- 0044: the facts for the approval email, for whoever approved (secretary and operation staff cannot read these tables).
-- Returns nothing unless the signed-in person approved this membership or is an admin. Applied to DEV and PROD 2 Jan 2027.
create or replace function public.staff_approval_notice(p_application uuid)
returns table (full_name text, email text, member_number text, approved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.full_name::text, a.email::text, m.member_number::text, m.approved_at
    from public.memberships m
    join public.membership_applications a on a.id = m.application_id
   where m.application_id = p_application
     and (m.approved_by = (select auth.uid()) or private.has_role('admin') or private.has_role('super_admin'));
$$;
revoke all on function public.staff_approval_notice(uuid) from public, anon;
grant execute on function public.staff_approval_notice(uuid) to authenticated;
