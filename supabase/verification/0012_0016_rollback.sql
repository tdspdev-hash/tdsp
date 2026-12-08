-- Rollback for 0012-0016 (applied to DEV 5 Dec 2026). NOT to be run unless Ecky approves a rollback. Run the blocks in this order, one transaction per block, newest first.
-- Prefer a forward fix migration to a rollback.
--
-- DESTRUCTIVE CONSEQUENCES:
--  0016: drops only functions (no data). The overview, work queue, application list, member directory and report stop working. dashboard.view and reports.export are deleted
--        from the catalogue (first removing any staff_permissions rows that grant them, which removes those staff members' access to those functions).
--  0015: drops the documents tables: ALL documents, versions and categories are lost. Files in the `documents` storage bucket are NOT deleted by dropping tables: delete the
--        objects and the bucket first (below) or they are orphaned. Public document links stop working.
--  0014: drops ALL market listings, buyer requirements and matches (members' postings are lost). marketplace.manage is removed from the catalogue.
--  0013: drops ALL service providers and categories (the public provider directory empties). providers.manage is removed.
--  0012: drops the farmers and farmer_groups tables: any loaded count data is lost; the overview then shows farmers and groups as errors unless 0016 is rolled back first.
-- Audit entries written by these functions stay in audit_log (append-only) and are never deleted.

-- ---- 0016 ----
begin;
drop function if exists public.admin_overview();
drop function if exists public.staff_work_queue();
drop function if exists public.staff_list_applications(text, integer, integer);
drop function if exists public.admin_list_members(text, text, integer, integer);
drop function if exists public.report_period_summary(date, date);
delete from public.staff_permissions where permission in ('dashboard.view', 'reports.export');
delete from public.permissions where key in ('dashboard.view', 'reports.export');
commit;

-- ---- 0015 ---- (delete the stored files first, from the Storage API or dashboard; deleting rows from storage.objects by SQL does not remove the underlying file data)
begin;
drop policy if exists documents_public_read on storage.objects;
drop policy if exists documents_staff_read on storage.objects;
drop policy if exists documents_staff_insert on storage.objects;
drop policy if exists documents_staff_update on storage.objects;
drop policy if exists documents_staff_delete on storage.objects;
drop function if exists public.get_published_documents(text, text, integer, integer);
drop function if exists public.staff_upsert_document(uuid, text, text, text, text, text, text);
drop function if exists public.staff_add_document_version(uuid, uuid, text, text, bigint, date);
drop function if exists public.staff_set_document_status(uuid, text);
drop function if exists public.is_published_document_file(text);
drop table if exists public.document_versions;
drop table if exists public.documents;
drop table if exists public.document_categories;
-- Remove the bucket only after its objects are gone (Storage API): delete from storage.buckets where id = 'documents';
commit;
-- documents.manage is a pre-existing catalogue key and is NOT deleted.

-- ---- 0014 ----
begin;
drop function if exists public.submit_market_listing(text, text, text, smallint, integer, date, date);
drop function if exists public.submit_buyer_requirement(text, text, text, smallint, integer, date);
drop function if exists public.get_my_market_listings();
drop function if exists public.get_my_buyer_requirements();
drop function if exists public.withdraw_my_market_listing(uuid);
drop function if exists public.withdraw_my_buyer_requirement(uuid);
drop function if exists public.get_approved_market_listings(integer, integer);
drop function if exists public.get_open_buyer_requirements(integer, integer);
drop function if exists public.staff_list_market_listings(text, integer, integer);
drop function if exists public.staff_list_buyer_requirements(text, integer, integer);
drop function if exists public.staff_review_market_listing(uuid, text, text);
drop function if exists public.staff_create_match(uuid, uuid, text);
drop table if exists public.market_matches;
drop table if exists public.buyer_requirements;
drop table if exists public.market_listings;
delete from public.staff_permissions where permission = 'marketplace.manage';
delete from public.permissions where key = 'marketplace.manage';
commit;

-- ---- 0013 ----
begin;
drop function if exists public.get_published_providers(text, smallint, integer, integer);
drop function if exists public.staff_list_providers(text, integer, integer);
drop function if exists public.staff_upsert_provider(uuid, text, text, text, text, smallint, integer, text, text, boolean);
drop function if exists public.staff_set_provider_status(uuid, text, text, text);
drop table if exists public.service_providers;
drop table if exists public.provider_categories;
delete from public.staff_permissions where permission = 'providers.manage';
delete from public.permissions where key = 'providers.manage';
commit;

-- ---- 0012 ----
begin;
drop table if exists public.farmers;
drop table if exists public.farmer_groups;
commit;

-- After any rollback, remove the matching rows from supabase_migrations.schema_migrations
-- (versions 20261205092815, 20261205092834, 20261205092905, 20261205093017, 20261205093033) and move the files back to supabase/proposals/.
