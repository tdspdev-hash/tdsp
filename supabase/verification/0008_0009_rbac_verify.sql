-- Read-only checks to run in the SQL Editor AFTER applying 0008a, 0008b and 0009. Every row should say ok = true.
select 'super_admin enum value' as check, exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'app_role' and e.enumlabel = 'super_admin') as ok
union all select 'permissions seeded (20)', (select count(*) from public.permissions) = 20
union all select 'staff_permissions keys all in catalogue', not exists (select 1 from public.staff_permissions p where not exists (select 1 from public.permissions c where c.key = p.permission))
union all select 'no API access to permissions / baseline tables', not exists (select 1 from information_schema.role_table_grants where table_schema = 'public' and table_name in ('permissions', 'baseline_entitlements') and grantee in ('anon', 'authenticated', 'public'))
union all select 'RLS on permissions and baseline_entitlements', (select count(*) from pg_tables where schemaname = 'public' and tablename in ('permissions', 'baseline_entitlements') and rowsecurity) = 2
union all select 'baseline = profile + 3 jobs keys only', (select array_agg(entitlement_key order by entitlement_key) from public.baseline_entitlements) = array['member.jobs.access', 'member.jobs.apply', 'member.jobs.bookmark', 'member.profile']
union all select 'no category mapping approved by this change', (select count(*) from public.category_entitlements where approved) = 0
union all select 'role functions not callable by anon', not has_function_privilege('anon', 'public.admin_grant_role(uuid, public.app_role, text)', 'execute');
