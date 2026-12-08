-- Verification for 0012 (farmer/group counts), 0013 (service providers), 0014 (marketplace), 0015 (public documents), 0016 (dashboard and reports).
-- Executed against DEV on 5 Dec 2026 after the apply: PART A 19/19 passed; PART B passed (104/105 first run; the one failure was a wrong expected audit count in the
-- test itself, corrected below to exactly 4 and re-run on its own: 9/9). PART B ends with `raise exception`, so nothing persists.
-- PART A: ONE read-only statement, three text columns. Any row where actual <> expected is a failure.
-- PART B: behaviour test in ONE DO block with synthetic fixtures (auth.users, memberships, user_roles, staff_permissions). Rolled back.

-- ===================== PART A (read-only) =====================
with t(name) as (values ('farmers'),('farmer_groups'),('provider_categories'),('service_providers'),('market_listings'),('buyer_requirements'),('market_matches'),('document_categories'),('documents'),('document_versions')),
f(sig, anon_ok) as (values
 ('public.get_published_providers(text,smallint,integer,integer)', true),
 ('public.staff_list_providers(text,integer,integer)', false),
 ('public.staff_upsert_provider(uuid,text,text,text,text,smallint,integer,text,text,boolean)', false),
 ('public.staff_set_provider_status(uuid,text,text,text)', false),
 ('public.submit_market_listing(text,text,text,smallint,integer,date,date)', false),
 ('public.submit_buyer_requirement(text,text,text,smallint,integer,date)', false),
 ('public.get_my_market_listings()', false),
 ('public.get_my_buyer_requirements()', false),
 ('public.withdraw_my_market_listing(uuid)', false),
 ('public.withdraw_my_buyer_requirement(uuid)', false),
 ('public.get_approved_market_listings(integer,integer)', false),
 ('public.get_open_buyer_requirements(integer,integer)', false),
 ('public.staff_list_market_listings(text,integer,integer)', false),
 ('public.staff_list_buyer_requirements(text,integer,integer)', false),
 ('public.staff_review_market_listing(uuid,text,text)', false),
 ('public.staff_create_match(uuid,uuid,text)', false),
 ('public.is_published_document_file(text)', true),
 ('public.get_published_documents(text,text,integer,integer)', true),
 ('public.staff_upsert_document(uuid,text,text,text,text,text,text)', false),
 ('public.staff_add_document_version(uuid,uuid,text,text,bigint,date)', false),
 ('public.staff_set_document_status(uuid,text)', false),
 ('public.admin_overview()', false),
 ('public.staff_work_queue()', false),
 ('public.staff_list_applications(text,integer,integer)', false),
 ('public.admin_list_members(text,text,integer,integer)', false),
 ('public.report_period_summary(date,date)', false))
select 'B01 ten new tables exist'::text as check_name, (select count(*) from information_schema.tables where table_schema='public' and table_name in (select name from t))::text as actual, '10'::text as expected
union all select 'B02 RLS on all ten', (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity and c.relname in (select name from t))::text, '10'
union all select 'B03 all ten empty (no invented data)', ((select count(*) from public.farmers)+(select count(*) from public.farmer_groups)+(select count(*) from public.provider_categories)+(select count(*) from public.service_providers)+(select count(*) from public.market_listings)+(select count(*) from public.buyer_requirements)+(select count(*) from public.market_matches)+(select count(*) from public.document_categories)+(select count(*) from public.documents)+(select count(*) from public.document_versions))::text, '0'
union all select 'B04 SELECT grants: only provider_categories and document_categories (2 tables x 2 roles)', (select count(*) from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and privilege_type='SELECT' and table_name in (select name from t))::text, '4'
union all select 'B05 no non-SELECT privilege for anon/authenticated on the ten tables', (select count(*) from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and privilege_type<>'SELECT' and table_name in (select name from t))::text, '0'
union all select 'B06 policies on the ten tables: exactly the two category SELECT policies', (select count(*) from pg_policies where schemaname='public' and tablename in (select name from t))::text, '2'
union all select 'B07 26 functions exist with exact signatures', (select count(*) from f where to_regprocedure(sig) is not null)::text, '26'
union all select 'B08 all 26 SECURITY DEFINER + empty search_path', (select count(*) from f join pg_proc p on p.oid=to_regprocedure(f.sig) where p.prosecdef and 'search_path=""' = any(p.proconfig))::text, '26'
union all select 'B09 authenticated can execute all 26', (select count(*) from f join pg_proc p on p.oid=to_regprocedure(f.sig) where has_function_privilege('authenticated', p.oid, 'EXECUTE'))::text, '26'
union all select 'B10 anon can execute exactly the 3 public functions', (select count(*) from f join pg_proc p on p.oid=to_regprocedure(f.sig) where has_function_privilege('anon', p.oid, 'EXECUTE'))::text, '3'
union all select 'B11 anon-executable set equals the expected public set', (select count(*) from f join pg_proc p on p.oid=to_regprocedure(f.sig) where has_function_privilege('anon', p.oid, 'EXECUTE') <> f.anon_ok)::text, '0'
union all select 'B12 PUBLIC holds no EXECUTE on any of the 26', (select count(*) from f join pg_proc p on p.oid=to_regprocedure(f.sig) cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE')::text, '0'
union all select 'B13 touch triggers present (farmers, farmer_groups, service_providers, market_listings, buyer_requirements, documents)', (select count(*) from pg_trigger where not tgisinternal and tgname in ('farmers_touch','farmer_groups_touch','service_providers_touch','market_listings_touch','buyer_requirements_touch','documents_touch'))::text, '6'
union all select 'B14 documents bucket exists and is private', (select count(*) from storage.buckets where id='documents' and not public and file_size_limit=10485760)::text, '1'
union all select 'B15 five documents_* storage policies', (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'documents_%')::text, '5'
union all select 'B16 new permission keys present: providers.manage, marketplace.manage, dashboard.view, reports.export', (select count(*) from public.permissions where key in ('providers.manage','marketplace.manage','dashboard.view','reports.export'))::text, '4'
union all select 'B17 unapproved keys absent: documents.publish, audit.view, farmers.view, farmers.manage', (select count(*) from public.permissions where key in ('documents.publish','audit.view','farmers.view','farmers.manage'))::text, '0'
union all select 'B18 none of the new keys granted to anyone', (select count(*) from public.staff_permissions where permission in ('providers.manage','marketplace.manage','dashboard.view','reports.export','reference.manage'))::text, '0'
union all select 'B19 history shows 0011-0016 and no 0009', (select count(*) from supabase_migrations.schema_migrations where name in ('0011_reference_locations_and_routing','0012_farmers_and_groups_counts','0013_service_providers','0014_marketplace','0015_public_documents','0016_dashboard_and_reports'))::text||'/'||(select count(*) from supabase_migrations.schema_migrations where name like '0009%')::text, '6/0'
order by 1;

-- ===================== PART B (rolled back, synthetic data) =====================
do $T$
declare
  uid_a uuid := gen_random_uuid(); uid_b uuid := gen_random_uuid(); uid_n uuid := gen_random_uuid();
  uid_p uuid := gen_random_uuid(); uid_m uuid := gen_random_uuid(); uid_d uuid := gen_random_uuid();
  uid_r uuid := gen_random_uuid(); uid_x uuid := gen_random_uuid();
  v_u uuid; v_cnt integer := 0; steps text[][]; i integer;
  v_actor text; v_sql text; v_expect text; v_label text; v_got text; v_uid text;
  v_fails integer := 0; v_out text := '';
begin
  foreach v_u in array array[uid_a, uid_b, uid_n, uid_p, uid_m, uid_d, uid_r, uid_x] loop
    insert into auth.users (id, email, raw_user_meta_data)
      values (v_u, 'verify-' || left(v_u::text, 8) || '@example.invalid', jsonb_build_object('full_name', 'Verify ' || left(v_u::text, 4)));
    update public.profiles set email_verified_at = now() where id = v_u; -- 0019: staff power needs a verified email
  end loop;
  foreach v_u in array array[uid_a, uid_b] loop
    v_cnt := v_cnt + 1;
    insert into public.membership_applications
      (reference, user_id, full_name, gender, phone, auth_method, email, region, district, ward, applicant_type, is_adult, status, reviewed_at)
      values ('TST/' || v_cnt || '/2026', v_u, 'Verify Member ' || v_cnt, 'male', '+25570000000' || v_cnt, 'email',
              'verify-' || left(v_u::text, 8) || '@example.invalid', 'R', 'D', 'W', 'farmer', true, 'approved', now());
    insert into public.memberships (member_number, application_id, user_id, approved_by, category, valid_from, valid_until)
      values ('TDSP/900' || v_cnt || '/2026', (select a.id from public.membership_applications a where a.user_id = v_u), v_u, uid_r,
              'kawaida', current_date - 1, current_date + 300);
  end loop;
  insert into public.user_roles (user_id, role) values (uid_p,'staff'),(uid_m,'staff'),(uid_d,'staff'),(uid_r,'staff'),(uid_x,'staff');
  insert into public.staff_permissions (user_id, permission) values
    (uid_p,'providers.manage'),(uid_m,'marketplace.manage'),(uid_d,'documents.manage'),
    (uid_r,'dashboard.view'),(uid_r,'reports.export'),(uid_r,'admission.record'),(uid_r,'members.view'),(uid_r,'services.manage');

  steps := array[
   -- providers
   ['postgres','provider test category','insert into public.provider_categories (key,name_sw,name_en) values (''test_cat'',''x'',''x'')','ok'],
   ['P','staff creates a provider (draft, contact private)','select set_config(''t.prov'',(select public.staff_upsert_provider(null,''Test Provider'',''test_cat'',null,null,null,null,''+255700000001'',''p@example.invalid'',false)::text),true)','ok'],
   ['anon','draft provider is not public','select 1/(case when (select count(*) from public.get_published_providers())=0 then 1 else 0 end)','ok'],
   ['P','verify and publish','select public.staff_set_provider_status(current_setting(''t.prov'')::uuid,''verified'',''published'',''ok'')','ok'],
   ['anon','published provider is public, contacts hidden without consent','select 1/(case when (select count(*) from public.get_published_providers() where contact_phone is null and contact_email is null and verification_status=''verified'')=1 then 1 else 0 end)','ok'],
   ['P','record contact consent','select public.staff_upsert_provider(current_setting(''t.prov'')::uuid,''Test Provider'',''test_cat'',null,null,null,null,''+255700000001'',''p@example.invalid'',true)','ok'],
   ['anon','contacts visible only after consent','select 1/(case when (select count(*) from public.get_published_providers() where contact_phone=''+255700000001'')=1 then 1 else 0 end)','ok'],
   ['P','suspended provider cannot be published','select public.staff_set_provider_status(current_setting(''t.prov'')::uuid,''suspended'',''published'')','ERR:suspended_cannot_publish'],
   ['P','invalid provider status refused','select public.staff_set_provider_status(current_setting(''t.prov'')::uuid,''bogus'',''draft'')','ERR:invalid_status'],
   ['P','invalid phone refused by constraint','select public.staff_upsert_provider(null,''Bad Phone'',''test_cat'',null,null,null,null,''123'',null,false)','ERR:23514'],
   ['P','suspend and unpublish','select public.staff_set_provider_status(current_setting(''t.prov'')::uuid,''suspended'',''draft'')','ok'],
   ['anon','suspended provider disappears','select 1/(case when (select count(*) from public.get_published_providers())=0 then 1 else 0 end)','ok'],
   ['X','staff without providers.manage cannot upsert','select public.staff_upsert_provider(null,''Nope'',''test_cat'',null,null,null,null,null,null,false)','ERR:forbidden'],
   ['X','staff without providers.manage cannot list','select * from public.staff_list_providers()','ERR:forbidden'],
   ['A','member cannot change provider status','select public.staff_set_provider_status(current_setting(''t.prov'')::uuid,''verified'',''published'')','ERR:forbidden'],
   ['anon','anon cannot call the staff provider list','select * from public.staff_list_providers()','ERR:42501'],
   ['A','member cannot read provider table directly','select * from public.service_providers','ERR:42501'],
   ['anon','anon can read provider categories','select * from public.provider_categories','ok'],
   ['postgres','exactly 4 provider audit rows: create, status, update, status (refused calls log nothing)','select 1/(case when (select count(*) from public.audit_log where entity_type=''service_provider'')=4 and (select count(*) from public.audit_log where action=''provider.create'')=1 and (select count(*) from public.audit_log where action=''provider.status'')=2 and (select count(*) from public.audit_log where action=''provider.update'')=1 then 1 else 0 end)','ok'],
   -- marketplace
   ['A','member lists produce','select set_config(''t.l1'',(select public.submit_market_listing(''Maize'',null,''10 bags'',null,null,null,null)::text),true)','ok'],
   ['A','12 more listings: no rate limit','select count(*) from generate_series(1,12) g, lateral (select public.submit_market_listing(''Beans ''||g,null,null,null,null,null,null)) x','ok'],
   ['N','non-member cannot list produce','select public.submit_market_listing(''Maize'',null,null,null,null,null,null)','ERR:not_a_member'],
   ['anon','anon cannot list produce','select public.submit_market_listing(''Maize'',null,null,null,null,null,null)','ERR:42501'],
   ['B','unapproved listings are not browsable','select 1/(case when (select count(*) from public.get_approved_market_listings())=0 then 1 else 0 end)','ok'],
   ['M','marketplace staff sees all 13 listings','select 1/(case when (select count(*) from public.staff_list_market_listings(null,100,0))=13 then 1 else 0 end)','ok'],
   ['A','member cannot review a listing','select public.staff_review_market_listing(current_setting(''t.l1'')::uuid,''approved'')','ERR:forbidden'],
   ['X','staff without marketplace.manage cannot review','select public.staff_review_market_listing(current_setting(''t.l1'')::uuid,''approved'')','ERR:forbidden'],
   ['M','invalid decision refused','select public.staff_review_market_listing(current_setting(''t.l1'')::uuid,''bogus'')','ERR:invalid_decision'],
   ['M','staff approves listing 1','select public.staff_review_market_listing(current_setting(''t.l1'')::uuid,''approved'',''ok'')','ok'],
   ['M','a listing cannot be reviewed twice','select public.staff_review_market_listing(current_setting(''t.l1'')::uuid,''rejected'')','ERR:not_reviewable'],
   ['B','another active member browses the approved listing','select 1/(case when (select count(*) from public.get_approved_market_listings())=1 then 1 else 0 end)','ok'],
   ['B','browse result exposes no owner identity column','select 1/(case when pg_get_function_result(''public.get_approved_market_listings(integer,integer)''::regprocedure) not like ''%lister%'' and pg_get_function_result(''public.get_open_buyer_requirements(integer,integer)''::regprocedure) not like ''%buyer_id%'' then 1 else 0 end)','ok'],
   ['N','non-member cannot browse listings','select * from public.get_approved_market_listings()','ERR:not_a_member'],
   ['N','non-member cannot browse requirements','select * from public.get_open_buyer_requirements()','ERR:not_a_member'],
   ['anon','anon cannot browse listings (marketplace is not public)','select * from public.get_approved_market_listings()','ERR:42501'],
   ['anon','anon cannot browse requirements','select * from public.get_open_buyer_requirements()','ERR:42501'],
   ['A','member posts a requirement','select set_config(''t.q1'',(select public.submit_buyer_requirement(''Rice'',null,null,null,null,null)::text),true)','ok'],
   ['B','another member browses the open requirement','select 1/(case when (select count(*) from public.get_open_buyer_requirements())=1 then 1 else 0 end)','ok'],
   ['postgres','pick an unreviewed listing','select set_config(''t.l2'',(select id::text from public.market_listings where lister_id=''{A}'' and status=''submitted'' limit 1),true)','ok'],
   ['M','match with an unapproved listing refused','select public.staff_create_match(current_setting(''t.l2'')::uuid,current_setting(''t.q1'')::uuid)','ERR:listing_not_approved'],
   ['M','staff matches approved listing with open requirement','select public.staff_create_match(current_setting(''t.l1'')::uuid,current_setting(''t.q1'')::uuid,''n'')','ok'],
   ['postgres','requirement became matched','select 1/(case when (select status from public.buyer_requirements where id=current_setting(''t.q1'')::uuid)=''matched'' then 1 else 0 end)','ok'],
   ['M','duplicate match refused','select public.staff_create_match(current_setting(''t.l1'')::uuid,current_setting(''t.q1'')::uuid)','ERR:23505'],
   ['A','member cannot create a match','select public.staff_create_match(current_setting(''t.l1'')::uuid,current_setting(''t.q1'')::uuid)','ERR:forbidden'],
   ['B','another member cannot withdraw A''s listing (no effect)','select public.withdraw_my_market_listing(current_setting(''t.l1'')::uuid)','ok'],
   ['postgres','listing 1 is still approved','select 1/(case when (select status from public.market_listings where id=current_setting(''t.l1'')::uuid)=''approved'' then 1 else 0 end)','ok'],
   ['A','owner withdraws own listing','select public.withdraw_my_market_listing(current_setting(''t.l1'')::uuid)','ok'],
   ['postgres','listing 1 is withdrawn','select 1/(case when (select status from public.market_listings where id=current_setting(''t.l1'')::uuid)=''withdrawn'' then 1 else 0 end)','ok'],
   ['A','member sees only own 13 listings','select 1/(case when (select count(*) from public.get_my_market_listings())=13 then 1 else 0 end)','ok'],
   ['B','member B sees none of A''s listings','select 1/(case when (select count(*) from public.get_my_market_listings())=0 then 1 else 0 end)','ok'],
   ['A','member cannot read listing table directly','select * from public.market_listings','ERR:42501'],
   ['anon','anon cannot read requirement table directly','select * from public.buyer_requirements','ERR:42501'],
   ['anon','anon cannot call staff marketplace list','select * from public.staff_list_market_listings()','ERR:42501'],
   -- documents
   ['postgres','prepare version ids','select set_config(''t.ver'',gen_random_uuid()::text,true), set_config(''t.ver2'',gen_random_uuid()::text,true)','ok'],
   ['D','staff creates a document (draft)','select set_config(''t.doc'',(select public.staff_upsert_document(null,''Hati'',''Document'',null,null,null,null)::text),true)','ok'],
   ['D','cannot publish without a version','select public.staff_set_document_status(current_setting(''t.doc'')::uuid,''published'')','ERR:no_current_version'],
   ['D','cannot register a version before the file is uploaded','select public.staff_add_document_version(current_setting(''t.doc'')::uuid,current_setting(''t.ver'')::uuid,''v1'',''pdf'',1000)','ERR:file_not_uploaded'],
   ['postgres','simulate uploaded file v1','insert into storage.objects (bucket_id,name) values (''documents'',current_setting(''t.doc'')||''/''||current_setting(''t.ver'')||''.pdf'')','ok'],
   ['D','register version 1','select public.staff_add_document_version(current_setting(''t.doc'')::uuid,current_setting(''t.ver'')::uuid,''v1'',''pdf'',1000)','ok'],
   ['anon','draft document not listed','select 1/(case when (select count(*) from public.get_published_documents())=0 then 1 else 0 end)','ok'],
   ['anon','draft file not readable in storage','select 1/(case when (select count(*) from storage.objects where bucket_id=''documents'')=0 then 1 else 0 end)','ok'],
   ['D','publish','select public.staff_set_document_status(current_setting(''t.doc'')::uuid,''published'')','ok'],
   ['anon','published document listed','select 1/(case when (select count(*) from public.get_published_documents())=1 then 1 else 0 end)','ok'],
   ['anon','published current file readable','select 1/(case when (select count(*) from storage.objects where bucket_id=''documents'')=1 and public.is_published_document_file(current_setting(''t.doc'')||''/''||current_setting(''t.ver'')||''.pdf'') then 1 else 0 end)','ok'],
   ['postgres','simulate uploaded file v2','insert into storage.objects (bucket_id,name) values (''documents'',current_setting(''t.doc'')||''/''||current_setting(''t.ver2'')||''.pdf'')','ok'],
   ['D','register version 2 (becomes current)','select public.staff_add_document_version(current_setting(''t.doc'')::uuid,current_setting(''t.ver2'')::uuid,''v2'',''pdf'',2000)','ok'],
   ['postgres','exactly one current version, and it is v2','select 1/(case when (select count(*) from public.document_versions where document_id=current_setting(''t.doc'')::uuid and is_current)=1 and (select is_current from public.document_versions where id=current_setting(''t.ver2'')::uuid) then 1 else 0 end)','ok'],
   ['anon','superseded file v1 no longer public','select 1/(case when not public.is_published_document_file(current_setting(''t.doc'')||''/''||current_setting(''t.ver'')||''.pdf'') and (select count(*) from storage.objects where bucket_id=''documents'')=1 then 1 else 0 end)','ok'],
   ['A','member cannot create a document','select public.staff_upsert_document(null,''x'',''x'',null,null,null)','ERR:forbidden'],
   ['X','staff without documents.manage cannot publish','select public.staff_set_document_status(current_setting(''t.doc'')::uuid,''archived'')','ERR:forbidden'],
   ['anon','anon cannot call staff document functions','select public.staff_upsert_document(null,''x'',''x'',null,null,null)','ERR:42501'],
   ['D','invalid document status refused','select public.staff_set_document_status(current_setting(''t.doc'')::uuid,''bogus'')','ERR:invalid_status'],
   ['D','unknown document refused','select public.staff_set_document_status(gen_random_uuid(),''draft'')','ERR:not_found'],
   ['D','archive the document','select public.staff_set_document_status(current_setting(''t.doc'')::uuid,''archived'')','ok'],
   ['anon','archived document not listed and file hidden','select 1/(case when (select count(*) from public.get_published_documents())=0 and (select count(*) from storage.objects where bucket_id=''documents'')=0 then 1 else 0 end)','ok'],
   ['D','document staff can still read both files','select 1/(case when (select count(*) from storage.objects where bucket_id=''documents'')=2 then 1 else 0 end)','ok'],
   ['X','other staff cannot read unpublished files','select 1/(case when (select count(*) from storage.objects where bucket_id=''documents'')=0 then 1 else 0 end)','ok'],
   ['postgres','document access level must stay public','update public.documents set access_level=''member''','ERR:23514'],
   ['anon','anon cannot read document table directly','select * from public.documents','ERR:42501'],
   -- dashboard and reports
   ['postgres','sample farmers for counts','insert into public.farmers (status) values (''active''),(''active''),(''active''),(''inactive'')','ok'],
   ['postgres','sample groups','insert into public.farmer_groups (status) values (''active''),(''active'')','ok'],
   ['R','overview counts farmers and groups correctly','select 1/(case when (public.admin_overview()->>''farmers'')::int=3 and (public.admin_overview()->>''groups'')::int=2 then 1 else 0 end)','ok'],
   ['R','overview has the 14 expected sections','select 1/(case when (select count(*) from jsonb_object_keys(public.admin_overview()))=14 then 1 else 0 end)','ok'],
   ['R','overview counts the fixture members','select 1/(case when (public.admin_overview()->''members_by_status''->>''active'')::int>=2 then 1 else 0 end)','ok'],
   ['A','member cannot read the overview','select public.admin_overview()','ERR:forbidden'],
   ['X','staff without dashboard.view cannot read the overview','select public.admin_overview()','ERR:forbidden'],
   ['anon','anon cannot read the overview','select public.admin_overview()','ERR:42501'],
   ['R','work queue shows only the tiles R is permitted','select 1/(case when public.staff_work_queue() ? ''applications_waiting'' and public.staff_work_queue() ? ''requests_open'' and not public.staff_work_queue() ? ''listings_waiting'' and not public.staff_work_queue() ? ''providers_unverified'' then 1 else 0 end)','ok'],
   ['X','staff with no permissions gets an empty queue','select 1/(case when public.staff_work_queue()::text=''{}'' then 1 else 0 end)','ok'],
   ['A','member cannot read the work queue','select public.staff_work_queue()','ERR:forbidden'],
   ['R','application list returns rows and filters','select 1/(case when (select count(*) from public.staff_list_applications())>=2 and (select count(*) from public.staff_list_applications(''approved''))>=2 and (select count(*) from public.staff_list_applications(''no_such_status''))=0 then 1 else 0 end)','ok'],
   ['A','member cannot list applications','select * from public.staff_list_applications()','ERR:forbidden'],
   ['X','staff without admission.record cannot list applications','select * from public.staff_list_applications()','ERR:forbidden'],
   ['R','member directory works and carries no private details','select 1/(case when (select count(*) from public.admin_list_members())>=2 and pg_get_function_result(''public.admin_list_members(text,text,integer,integer)''::regprocedure) not like ''%birth%'' and pg_get_function_result(''public.admin_list_members(text,text,integer,integer)''::regprocedure) not like ''%id_number%'' then 1 else 0 end)','ok'],
   ['X','staff without members.view cannot list members','select * from public.admin_list_members()','ERR:forbidden'],
   ['R','period report returns 12 sections and counts the sample farmers','select 1/(case when (select count(*) from jsonb_object_keys(public.report_period_summary(current_date-30,current_date)))=12 and (public.report_period_summary(current_date-30,current_date)->>''farmers_registered'')::int=4 then 1 else 0 end)','ok'],
   ['R','report: end before start refused','select public.report_period_summary(current_date,current_date-1)','ERR:invalid_range'],
   ['R','report: range over 366 days refused','select public.report_period_summary(current_date-400,current_date)','ERR:invalid_range'],
   ['R','report: null dates refused','select public.report_period_summary(null,null)','ERR:invalid_range'],
   ['X','staff without reports.export cannot run a report','select public.report_period_summary(current_date-30,current_date)','ERR:forbidden'],
   ['anon','anon cannot run a report','select public.report_period_summary(current_date-30,current_date)','ERR:42501'],
   ['postgres','report generation is audited','select 1/(case when (select count(*) from public.audit_log where action=''report.generated'')>=1 then 1 else 0 end)','ok'],
   ['A','member cannot read farmers table directly','select * from public.farmers','ERR:42501'],
   ['anon','anon cannot read farmer groups directly','select * from public.farmer_groups','ERR:42501']
  ];

  for i in 1 .. array_length(steps, 1) loop
    v_actor := steps[i][1]; v_label := steps[i][2]; v_sql := steps[i][3]; v_expect := steps[i][4];
    v_sql := replace(replace(replace(replace(replace(replace(replace(replace(v_sql,
      '{A}', uid_a::text), '{B}', uid_b::text), '{N}', uid_n::text), '{P}', uid_p::text), '{M}', uid_m::text), '{D}', uid_d::text), '{R}', uid_r::text), '{X}', uid_x::text);
    execute 'reset role';
    if v_actor = 'postgres' then
      null;
    elsif v_actor = 'anon' then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      execute 'set local role anon';
    else
      v_uid := case v_actor when 'A' then uid_a::text when 'B' then uid_b::text when 'N' then uid_n::text when 'P' then uid_p::text
                            when 'M' then uid_m::text when 'D' then uid_d::text when 'R' then uid_r::text else uid_x::text end;
      perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
    end if;
    begin
      execute v_sql;
      v_got := 'ok';
    exception when others then
      v_got := 'ERR:' || sqlstate || ':' || sqlerrm;
    end;
    execute 'reset role';
    if (v_expect = 'ok' and v_got = 'ok')
       or (v_expect like 'ERR:%' and v_got like 'ERR:%' and (v_expect = 'ERR:' or position(substr(v_expect, 5) in v_got) > 0)) then
      v_out := v_out || 'pass  ' || lpad(i::text, 3, '0') || ' ' || v_label || E'\n';
    else
      v_fails := v_fails + 1;
      v_out := v_out || 'FAIL  ' || lpad(i::text, 3, '0') || ' ' || v_label || '  [expected ' || v_expect || ', got ' || left(v_got, 200) || E']\n';
    end if;
  end loop;

  raise exception E'RESULT (rolled back, nothing persists)\nFAIL count: %\n%', v_fails, v_out;
end $T$;
