-- Read-only checks to run after applying 0002_membership (revised 1 Dec 2026).
-- Safe through the read-only MCP or the Dashboard SQL Editor.

-- 1. Both tables exist with RLS on (expect 2 rows, rls = true).
select relname, relrowsecurity as rls
from pg_class
where oid in ('public.membership_applications'::regclass, 'public.memberships'::regclass);

-- 2. Policies (expect 4, all SELECT).
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and tablename in ('membership_applications', 'memberships')
order by 1, 2;

-- 3. Table-level privileges (expect NONE for anon and authenticated: access is by column).
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('membership_applications', 'memberships')
  and grantee in ('anon', 'authenticated')
order by 1, 2, 3;

-- 4. Column privileges (expect authenticated SELECT only; reviewed_by and approved_by must NOT appear; nothing for anon).
select table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and table_name in ('membership_applications', 'memberships')
  and grantee in ('anon', 'authenticated')
order by 1, 4, 2;
select 'reviewed_by readable by authenticated (expect false)' as check,
       has_column_privilege('authenticated', 'public.membership_applications', 'reviewed_by', 'select') as value
union all
select 'approved_by readable by authenticated (expect false)',
       has_column_privilege('authenticated', 'public.memberships', 'approved_by', 'select');

-- 5. Function access (expect submit: anon false, authenticated true; review: anon false, authenticated true; both definer).
--    There must be NO get_membership_application_status function any more.
select p.proname,
       has_function_privilege('anon', p.oid, 'execute')          as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       p.prosecdef                                               as security_definer
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname like '%membership%'
order by 1;

-- 6. Effective table access (expect all false for both roles in every column of this query, including the counter).
select t, r,
       has_table_privilege(r, t, 'select') as sel,
       has_table_privilege(r, t, 'insert') as ins,
       has_table_privilege(r, t, 'update') as upd,
       has_table_privilege(r, t, 'delete') as del
from unnest(array['public.membership_applications', 'public.memberships',
                  'private.member_number_counter']) as t,
     unnest(array['anon', 'authenticated']) as r
order by 1, 2;

-- 7. Definer functions have an empty search_path (expect 2 rows, proconfig = {search_path=""}).
select proname, proconfig from pg_proc
where pronamespace = 'public'::regnamespace and proname like '%membership%';

-- 8. Guards exist (expect both index names) and the old per-phone index is gone (expect 0 rows for the third query).
select indexname from pg_indexes
where schemaname = 'public'
  and indexname in ('membership_applications_open_user', 'memberships_one_active_per_user');
select count(*) as old_phone_index_expect_0 from pg_indexes
where schemaname = 'public' and indexname = 'membership_applications_open_phone';

-- 9. user_id is NOT NULL on both tables (expect two rows, is_nullable = NO).
select table_name, column_name, is_nullable from information_schema.columns
where table_schema = 'public' and column_name = 'user_id'
  and table_name in ('membership_applications', 'memberships');

-- 10. Counter starts at 0 (or at the agreed last paper number).
select last_value from private.member_number_counter;

-- 11. Settings table: RLS on, no privileges for anon/authenticated/PUBLIC, and NO minimum age entered yet (expect rls = true, 0 grant rows, 0 setting rows until TDSP approves D22).
select relrowsecurity as rls from pg_class where oid = 'public.membership_settings'::regclass;
select grantee, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name = 'membership_settings' and grantee in ('anon', 'authenticated', 'PUBLIC');
select count(*) as settings_rows from public.membership_settings;
-- 12. 0003 must be applied first: the table the submit function reads exists (expect 1 row).
select to_regclass('public.applicant_private_details') as private_details_table;
