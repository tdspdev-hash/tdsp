-- 0008b (PREPARED, NOT APPLIED; Ecky applies it through the Dashboard SQL Editor). Requires 0001, 0003, 0005 and 0008a.
-- Categories (Kawaida/Hai/Premium) are NOT roles and are untouched. System roles: super_admin, admin, staff (user_roles);
-- "member" stays DERIVED from an active membership. No role implies a permission (0003 principle kept): admins and
-- staff hold only the permissions explicitly granted to them.
begin;

-- 1. Permission catalogue replaces the closed CHECK list. The six existing keys are kept verbatim.
--    Reconciliation: "membership.approve" is NOT added, the existing admission.record already means admitting a member.
create table public.permissions (
  key         text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  area        text not null,
  description text not null,
  created_at  timestamptz not null default now()
);
alter table public.permissions enable row level security;
revoke all on public.permissions from public, anon, authenticated;

insert into public.permissions (key, area, description) values
  ('applicant_private.view',       'membership', 'View an applicant''s private details'),
  ('admission.record',             'membership', 'Record the admission decision on a membership application'),
  ('membership.category.assign',   'membership', 'Assign or change a member''s approved category'),
  ('membership.status.manage',     'membership', 'Suspend, reinstate or end a membership'),
  ('entitlements.configure',       'entitlements', 'Propose category entitlement mappings'),
  ('entitlements.approve',         'entitlements', 'Approve category entitlement mappings (not the proposer)'),
  ('members.view',                 'members',    'View member records (proposed)'),
  ('members.manage',               'members',    'Edit member records (proposed)'),
  ('jobs.view',                    'jobs',       'View job postings in administration (proposed)'),
  ('jobs.create',                  'jobs',       'Create job postings (proposed)'),
  ('jobs.edit',                    'jobs',       'Edit job postings (proposed)'),
  ('jobs.publish',                 'jobs',       'Publish job postings (proposed)'),
  ('jobs.close',                   'jobs',       'Close job postings (proposed)'),
  ('job_applications.view',        'jobs',       'View job applications (proposed)'),
  ('job_applications.manage',      'jobs',       'Manage job applications (proposed)'),
  ('services.manage',              'services',   'Manage services and service requests (proposed)'),
  ('training.manage',              'training',   'Manage training content (proposed)'),
  ('documents.manage',             'documents',  'Manage member documents (proposed)'),
  ('roles.manage',                 'access',     'Grant and revoke system roles (proposed)'),
  ('permissions.manage',           'access',     'Grant and revoke staff permissions (proposed)');

alter table public.staff_permissions drop constraint staff_permissions_permission_check;
alter table public.staff_permissions add constraint staff_permissions_permission_fkey
  foreign key (permission) references public.permissions (key);

-- 2. super_admin counts as admin wherever the existing policies ask has_role('admin'). Nothing is weakened for others.
create or replace function private.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and (role = p_role or (p_role = 'admin' and role = 'super_admin'))
  )
$$;

-- 3. Guarded role and permission management. Every call is audited with a reason. Nobody changes their OWN access.
create function public.admin_grant_role(p_user uuid, p_role public.app_role, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_role('super_admin') or private.has_permission('roles.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'own_access' using errcode = '42501'; end if;
  if p_role in ('super_admin', 'admin') and not private.has_role('super_admin') then raise exception 'forbidden' using errcode = '42501'; end if;   -- only a super admin creates admins
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role, auth.uid()) on conflict do nothing;
  perform private.log_audit('role.granted', 'user', p_user, jsonb_build_object('role', p_role, 'reason', left(btrim(p_reason), 500)));
end $$;

create function public.admin_revoke_role(p_user uuid, p_role public.app_role, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_role('super_admin') or private.has_permission('roles.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'own_access' using errcode = '42501'; end if;
  if p_role in ('super_admin', 'admin') and not private.has_role('super_admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  delete from public.user_roles where user_id = p_user and role = p_role;
  update public.staff_permissions set revoked_at = now() where user_id = p_user and revoked_at is null
    and not exists (select 1 from public.user_roles r where r.user_id = p_user);   -- no role left: no permissions left
  perform private.log_audit('role.revoked', 'user', p_user, jsonb_build_object('role', p_role, 'reason', left(btrim(p_reason), 500)));
end $$;

create function public.admin_grant_permission(p_user uuid, p_permission text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_role('super_admin') or private.has_permission('permissions.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'own_access' using errcode = '42501'; end if;
  if p_permission in ('roles.manage', 'permissions.manage') and not private.has_role('super_admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.user_roles where user_id = p_user) then raise exception 'not_staff' using errcode = '22023'; end if;   -- members never hold admin permissions
  if not exists (select 1 from public.permissions where key = p_permission) then raise exception 'unknown_permission' using errcode = '22023'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  insert into public.staff_permissions (user_id, permission, granted_by) values (p_user, p_permission, auth.uid()) on conflict do nothing;
  perform private.log_audit('permission.granted', 'user', p_user, jsonb_build_object('permission', p_permission, 'reason', left(btrim(p_reason), 500)));
end $$;

create function public.admin_revoke_permission(p_user uuid, p_permission text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_role('super_admin') or private.has_permission('permissions.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'own_access' using errcode = '42501'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.staff_permissions set revoked_at = now() where user_id = p_user and permission = p_permission and revoked_at is null;
  perform private.log_audit('permission.revoked', 'user', p_user, jsonb_build_object('permission', p_permission, 'reason', left(btrim(p_reason), 500)));
end $$;

revoke all on function public.admin_grant_role(uuid, public.app_role, text), public.admin_revoke_role(uuid, public.app_role, text),
  public.admin_grant_permission(uuid, text, text), public.admin_revoke_permission(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_grant_role(uuid, public.app_role, text), public.admin_revoke_role(uuid, public.app_role, text),
  public.admin_grant_permission(uuid, text, text), public.admin_revoke_permission(uuid, text, text) to authenticated;

commit;
-- First super admin (by the TDSP project owner only, in the SQL Editor; never from the app):
--   insert into public.user_roles (user_id, role) values ('<auth user uuid>', 'super_admin');
