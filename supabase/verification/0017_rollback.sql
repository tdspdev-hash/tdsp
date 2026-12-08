-- Rollback for 0017 (applied to DEV 5 Dec 2026). NOT to be run unless Ecky approves. Prefer a forward-fix migration.
-- DESTRUCTIVE: drops ALL member business profiles. Audit rows (business.*) stay in audit_log (append-only).
begin;
drop function if exists public.get_my_businesses(uuid);
drop function if exists public.save_my_business(uuid, jsonb);
drop function if exists public.submit_my_business(uuid);
drop function if exists public.staff_list_businesses(text, integer, integer);
drop function if exists public.staff_review_business(uuid, text, text, text);
drop table if exists public.businesses;
delete from public.staff_permissions where permission = 'businesses.review';
delete from public.permissions where key = 'businesses.review';
commit;
-- Then remove history version 20261205101509 from supabase_migrations.schema_migrations and move the file to supabase/proposals/.
