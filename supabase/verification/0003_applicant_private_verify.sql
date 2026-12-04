-- Read-only checks for 0003_applicant_private_details. The migration is APPLIED (live 1 Dec 2026); this script has not been run since.
-- Run after applying, through the read-only MCP or the SQL Editor. Expected result stated per query.

-- V1. Both tables exist with RLS on (expect 2 rows, rls = true).
select relname, relrowsecurity as rls from pg_class
where oid in ('public.applicant_private_details'::regclass, 'public.staff_permissions'::regclass);

-- V2. NO policies on either table, and NO table or column privileges for anon/authenticated/PUBLIC (expect 0 rows each).
select tablename, policyname from pg_policies where schemaname = 'public' and tablename in ('applicant_private_details', 'staff_permissions');
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('applicant_private_details', 'staff_permissions') and grantee in ('anon', 'authenticated', 'PUBLIC');
select table_name, column_name, grantee from information_schema.column_privileges
where table_schema = 'public' and table_name in ('applicant_private_details', 'staff_permissions') and grantee in ('anon', 'authenticated', 'PUBLIC');

-- V3. Function access: the five public functions are executable by authenticated only (anon false), all definer with an empty search_path.
select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       p.prosecdef as definer, p.proconfig
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('set_my_date_of_birth', 'set_my_identification', 'register_my_photo', 'get_my_private_status', 'admin_get_applicant_private') order by 1;

-- V4. Bucket is private with the proposed limits (expect public = false, 5242880, {image/jpeg,image/png}).
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'applicant-photos';

-- V5. Exactly two storage policies for the bucket: insert (own folder, authenticated) and select (permission holders). No update/delete.
select policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'applicant_photos_%';

-- V6. The sign-up trigger still exists and handle_new_user still has an empty search_path (expect 1 row each).
select tgname from pg_trigger where tgname = 'on_auth_user_created';
select proname, proconfig from pg_proc where proname = 'handle_new_user' and pronamespace = 'private'::regnamespace;

-- V7. Nobody holds the permission yet (expect 0 rows) until Ecky grants it to a named person.
select count(*) as active_grants from public.staff_permissions where revoked_at is null;

-- V8. Identification columns and checks exist (expect id_type, id_number; constraints id_type_known, id_number_shape, id_pair).
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'applicant_private_details' and column_name in ('id_type', 'id_number');
select conname from pg_constraint where conrelid = 'public.applicant_private_details'::regclass and conname in ('id_type_known', 'id_number_shape', 'id_pair');

-- V9. Sensitive sign-up keys must NOT remain in auth metadata (expect 0 rows once users have signed up through the trigger).
select count(*) as leftover from auth.users where raw_user_meta_data ?| array['date_of_birth', 'id_type', 'id_number'];

-- V10. locked_at, photo_content_type and photo_size_bytes columns exist (expect 3 column rows), and the two private helper functions exist with an empty search_path (expect 2 function rows).
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'applicant_private_details' and column_name in ('locked_at', 'photo_content_type', 'photo_size_bytes');
select proname, prosecdef, proconfig from pg_proc where pronamespace = 'private'::regnamespace and proname in ('details_locked', 'photo_is_registered');

-- V11. The select policy must mention the registered-photo check (expect qual to contain photo_is_registered).
select policyname, qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'applicant_photos_select_permitted';
