-- Read-only checks for 0005_membership_entitlements. NOT yet run (0005 is not applied). Expected result per query.

-- V1. RLS on and NO policies / NO grants for the two config tables (expect rls = true for both; 0 rows for each of the next two).
select relname, relrowsecurity as rls from pg_class where oid in ('public.entitlements'::regclass, 'public.category_entitlements'::regclass);
select tablename, policyname from pg_policies where schemaname = 'public' and tablename in ('entitlements', 'category_entitlements');
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('entitlements', 'category_entitlements') and grantee in ('anon', 'authenticated', 'PUBLIC');

-- V2. Catalogue has the 11 proposed keys and NOTHING is mapped or approved yet (expect 11, 0, 0).
select count(*) as catalogue from public.entitlements;
select count(*) as mappings from public.category_entitlements;
select count(*) as approved_mappings from public.category_entitlements where approved;

-- V3. Memberships gained category, valid_from, valid_until, readable by authenticated; approved_by still NOT readable (expect 3 rows, then false).
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'memberships' and column_name in ('category', 'valid_from', 'valid_until');
select has_column_privilege('authenticated', 'public.memberships', 'approved_by', 'select') as approved_by_readable;

-- V4. Function access: member and admin functions executable by authenticated only, all definer, empty search_path (expect 9 rows, anon = false).
select p.proname, pg_get_function_identity_arguments(p.oid) as args, has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated, p.prosecdef as definer, p.proconfig
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('get_my_member_access', 'check_my_entitlement', 'get_approved_entitlement_matrix', 'admin_set_membership_category',
                    'admin_set_membership_status', 'admin_propose_category_entitlement', 'admin_approve_category_entitlement', 'review_membership_application') order by 1;

-- V5. The OLD three-argument review function is gone; the new four-argument one exists (expect exactly 1 row: uuid, text, text, text).
select pg_get_function_identity_arguments(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'review_membership_application';

-- V6. Permission list extended (expect the six names).
select pg_get_constraintdef(oid) from pg_constraint where conname = 'staff_permissions_permission_check';

-- V7. Trigger copying the requested category exists (expect 1 row).
select tgname from pg_trigger where tgname = 'membership_applications_requested_category';

-- V8. Nobody holds any of the new permissions yet (expect 0).
select count(*) from public.staff_permissions where revoked_at is null and permission <> 'applicant_private.view';
