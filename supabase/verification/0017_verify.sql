-- 0017 verification (DEV, run 5 Dec 2026 after apply). PART A: read-only static checks. PART B: behaviour test with synthetic fixtures, ends with `raise exception` so nothing persists.
-- Result of the run is recorded in supabase/MIGRATIONS_LEDGER.md.
-- ===================== PART A (read-only) =====================
select 'A1 rls enabled' as check, (select relrowsecurity::text from pg_class where oid='public.businesses'::regclass) as actual, 'true' as expected
union all select 'A2 table grants to anon/authenticated', (select count(*)::text from information_schema.role_table_grants where table_schema='public' and table_name='businesses' and grantee in ('anon','authenticated','PUBLIC')), '0'
union all select 'A3 policies on businesses', (select count(*)::text from pg_policies where tablename='businesses'), '0'
union all select 'A4 permission key businesses.review', (select count(*)::text from public.permissions where key='businesses.review'), '1'
union all select 'A5 five functions are definer with search_path empty', (select count(*)::text from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('get_my_businesses','save_my_business','submit_my_business','staff_list_businesses','staff_review_business') and p.prosecdef and 'search_path=""' = any(p.proconfig)), '5'
union all select 'A6 anon may execute none of them', (select count(*)::text from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('get_my_businesses','save_my_business','submit_my_business','staff_list_businesses','staff_review_business') and has_function_privilege('anon',p.oid,'execute')), '0'
union all select 'A7 authenticated may execute all five', (select count(*)::text from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('get_my_businesses','save_my_business','submit_my_business','staff_list_businesses','staff_review_business') and has_function_privilege('authenticated',p.oid,'execute')), '5'
union all select 'A8 member read function hides internal columns', (pg_get_function_result('public.get_my_businesses(uuid)'::regprocedure) not like '%verification_notes%' and pg_get_function_result('public.get_my_businesses(uuid)'::regprocedure) not like '%reviewed_by%')::text, 'true'
union all select 'A9 indexes on businesses', (select count(*)::text from pg_indexes where tablename='businesses'), '3'
union all select 'A10 foreign keys (owner, region, district, value chain)', (select count(*)::text from pg_constraint where conrelid='public.businesses'::regclass and contype='f'), '4'
union all select 'A11 only businesses.review was added as a key', (select count(*)::text from public.permissions where key like 'business%'), '1';

-- ===================== PART B (rolled back, synthetic data) =====================
do $T$
declare
  uid_a uuid := gen_random_uuid(); uid_b uuid := gen_random_uuid(); uid_c uuid := gen_random_uuid(); uid_n uuid := gen_random_uuid();
  uid_s uuid := gen_random_uuid(); uid_x uuid := gen_random_uuid();
  v_u uuid; v_cnt integer := 0; steps text[][]; i integer; v_cat text;
  v_actor text; v_sql text; v_expect text; v_label text; v_got text; v_uid text;
  v_fails integer := 0; v_out text := '';
begin
  foreach v_u in array array[uid_a, uid_b, uid_c, uid_n, uid_s, uid_x] loop
    insert into auth.users (id, email, raw_user_meta_data)
      values (v_u, 'verify-' || left(v_u::text, 8) || '@example.invalid', jsonb_build_object('full_name', 'Verify ' || left(v_u::text, 4)));
    update public.profiles set email_verified_at = now() where id = v_u; -- 0019: staff power needs a verified email
  end loop;
  foreach v_u in array array[uid_a, uid_b, uid_c] loop
    v_cnt := v_cnt + 1;
    v_cat := case v_cnt when 1 then 'kawaida' when 2 then 'hai' else 'premium' end;
    insert into public.membership_applications
      (reference, user_id, full_name, gender, phone, auth_method, email, region, district, ward, applicant_type, is_adult, status, reviewed_at)
      values ('TST/' || v_cnt || '/2026', v_u, 'Verify Member ' || v_cnt, 'male', '+25570000000' || v_cnt, 'email',
              'verify-' || left(v_u::text, 8) || '@example.invalid', 'R', 'D', 'W', 'farmer', true, 'approved', now());
    insert into public.memberships (member_number, application_id, user_id, approved_by, category, valid_from, valid_until)
      values ('TDSP/900' || v_cnt || '/2026', (select a.id from public.membership_applications a where a.user_id = v_u), v_u, uid_s,
              v_cat, current_date - 1, current_date + 300);
  end loop;
  insert into public.user_roles (user_id, role) values (uid_s,'staff'),(uid_x,'staff');
  insert into public.staff_permissions (user_id, permission) values (uid_s,'businesses.review');

  steps := array[
   ['A','kawaida member registers an informal business (name only)','select set_config(''t.a1'',(select public.save_my_business(null,''{"business_name":"Alpha Farm","registration_type":"informal"}''::jsonb)::text),true)','ok'],
   ['B','hai member registers a business','select set_config(''t.b1'',(select public.save_my_business(null,''{"business_name":"Bravo Foods","registration_type":"informal"}''::jsonb)::text),true)','ok'],
   ['C','premium member registers a formal business','select set_config(''t.c1'',(select public.save_my_business(null,''{"business_name":"Charlie Ltd","registration_type":"formal","registration_authority":"BRELA","registration_number":"123"}''::jsonb)::text),true)','ok'],
   ['N','non-member refused','select public.save_my_business(null,''{"business_name":"Nope","registration_type":"informal"}''::jsonb)','ERR:not_a_member'],
   ['anon','anon refused','select public.save_my_business(null,''{"business_name":"Nope","registration_type":"informal"}''::jsonb)','ERR:42501'],
   ['anon','anon cannot list','select * from public.get_my_businesses()','ERR:42501'],
   ['A','second business, same member (other arrangement)','select set_config(''t.a2'',(select public.save_my_business(null,''{"business_name":"Alpha Shop","registration_type":"other","registration_note":"Group activity"}''::jsonb)::text),true)','ok'],
   ['A','member sees exactly their own 2 businesses','select 1/(case when (select count(*) from public.get_my_businesses())=2 then 1 else 0 end)','ok'],
   ['B','another member sees only their own and not As by id','select 1/(case when (select count(*) from public.get_my_businesses())=1 and (select count(*) from public.get_my_businesses(current_setting(''t.a1'')::uuid))=0 then 1 else 0 end)','ok'],
   ['B','B cannot edit As business','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Hijack","registration_type":"informal"}''::jsonb)','ERR:not_found'],
   ['B','B cannot submit As business','select public.submit_my_business(current_setting(''t.a1'')::uuid)','ERR:not_found'],
   ['A','business name required','select public.save_my_business(null,''{"registration_type":"informal"}''::jsonb)','ERR:business_name_required'],
   ['A','invalid phone refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","phone":"123"}''::jsonb)','ERR:23514'],
   ['A','invalid email refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","email":"x"}''::jsonb)','ERR:23514'],
   ['A','invalid website refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","website":"ftp://x"}''::jsonb)','ERR:23514'],
   ['A','year before 1900 refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","year_established":1800}''::jsonb)','ERR:23514'],
   ['A','invalid registration type refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"bogus"}''::jsonb)','ERR:23514'],
   ['A','negative employees refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","number_of_employees":-1}''::jsonb)','ERR:23514'],
   ['A','unknown district refused','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","district_id":999999}''::jsonb)','ERR:district_region_mismatch'],
   ['A','unknown value chain refused by foreign key','select public.save_my_business(null,''{"business_name":"Bad","registration_type":"informal","value_chain_key":"nope"}''::jsonb)','ERR:23503'],
   ['A','payload cannot set verification fields','select set_config(''t.a3'',(select public.save_my_business(null,''{"business_name":"Sneaky","registration_type":"informal","verification_status":"verified","reviewed_by":"00000000-0000-0000-0000-000000000000"}''::jsonb)::text),true)','ok'],
   ['postgres','the sneaky business is still a draft with no reviewer','select 1/(case when (select verification_status from public.businesses where id=current_setting(''t.a3'')::uuid)=''draft'' and (select reviewed_by from public.businesses where id=current_setting(''t.a3'')::uuid) is null then 1 else 0 end)','ok'],
   ['A','member cannot read the table directly','select * from public.businesses','ERR:42501'],
   ['A','member cannot update the table directly','update public.businesses set verification_status=''verified''','ERR:42501'],
   ['A','incomplete profile cannot be submitted','select public.submit_my_business(current_setting(''t.a1'')::uuid)','ERR:incomplete'],
   ['A','complete the informal profile: no registration number or certificate needed','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Alpha Farm","business_type":"production","business_structure":"sole_proprietor","business_stage":"startup","industry":"Maize farming","main_products":"Maize","physical_address":"Village X","registration_type":"informal"}''::jsonb)','ok'],
   ['A','informal business submits without a certificate','select public.submit_my_business(current_setting(''t.a1'')::uuid)','ok'],
   ['A','submitted business is locked','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Alpha Farm","business_type":"production","business_structure":"sole_proprietor","business_stage":"startup","industry":"Maize farming","main_products":"Maize","physical_address":"Village X","registration_type":"informal"}''::jsonb)','ERR:locked_under_review'],
   ['A','cannot submit twice','select public.submit_my_business(current_setting(''t.a1'')::uuid)','ERR:not_submittable'],
   ['C','formal business with authority but no number cannot submit','select public.save_my_business(current_setting(''t.c1'')::uuid,''{"business_name":"Charlie Ltd","business_type":"trading","business_structure":"company","business_stage":"growing","industry":"Trade","main_products":"Grain","physical_address":"Town Y","registration_type":"formal","registration_authority":"BRELA"}''::jsonb); select public.submit_my_business(current_setting(''t.c1'')::uuid)','ERR:incomplete'],
   ['C','formal business with number submits','select public.save_my_business(current_setting(''t.c1'')::uuid,''{"business_name":"Charlie Ltd","business_type":"trading","business_structure":"company","business_stage":"growing","industry":"Trade","main_products":"Grain","physical_address":"Town Y","registration_type":"formal","registration_authority":"BRELA","registration_number":"123"}''::jsonb); select public.submit_my_business(current_setting(''t.c1'')::uuid)','ok'],
   ['A','member cannot review','select public.staff_review_business(current_setting(''t.a1'')::uuid,''verified'')','ERR:forbidden'],
   ['X','staff without businesses.review cannot review','select public.staff_review_business(current_setting(''t.a1'')::uuid,''verified'')','ERR:forbidden'],
   ['X','staff without businesses.review cannot list','select * from public.staff_list_businesses()','ERR:forbidden'],
   ['anon','anon cannot call the staff list','select * from public.staff_list_businesses()','ERR:42501'],
   ['S','reviewer sees the 2 submitted businesses and no drafts','select 1/(case when (select count(*) from public.staff_list_businesses())=2 then 1 else 0 end)','ok'],
   ['S','invalid decision refused','select public.staff_review_business(current_setting(''t.a1'')::uuid,''bogus'')','ERR:invalid_decision'],
   ['S','requires_changes needs feedback','select public.staff_review_business(current_setting(''t.a1'')::uuid,''requires_changes'')','ERR:feedback_required'],
   ['S','a draft is not reviewable','select public.staff_review_business(current_setting(''t.a2'')::uuid,''verified'')','ERR:not_reviewable'],
   ['S','pick up for review','select public.staff_review_business(current_setting(''t.a1'')::uuid,''under_review'')','ok'],
   ['A','under-review business is locked','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Alpha Farm","business_type":"production","business_structure":"sole_proprietor","business_stage":"startup","industry":"Maize farming","main_products":"Maize","physical_address":"Village X","registration_type":"informal"}''::jsonb)','ERR:locked_under_review'],
   ['S','request changes with feedback and an internal note','select public.staff_review_business(current_setting(''t.a1'')::uuid,''requires_changes'',''Add more detail'',''internal: check address'')','ok'],
   ['A','member sees the feedback; the result type has no internal notes','select 1/(case when (select member_feedback from public.get_my_businesses(current_setting(''t.a1'')::uuid))=''Add more detail'' and pg_get_function_result(''public.get_my_businesses(uuid)''::regprocedure) not like ''%verification_notes%'' then 1 else 0 end)','ok'],
   ['A','owner edits after requires_changes','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Alpha Farm","business_type":"production","business_structure":"sole_proprietor","business_stage":"startup","industry":"Maize farming","main_products":"Maize","physical_address":"Village X","registration_type":"informal"}''::jsonb)','ok'],
   ['postgres','still requires_changes until resubmitted','select 1/(case when (select verification_status from public.businesses where id=current_setting(''t.a1'')::uuid)=''requires_changes'' then 1 else 0 end)','ok'],
   ['A','owner resubmits','select public.submit_my_business(current_setting(''t.a1'')::uuid)','ok'],
   ['S','staff verifies','select public.staff_review_business(current_setting(''t.a1'')::uuid,''verified'')','ok'],
   ['postgres','verified: reviewer and time recorded, feedback cleared, internal note kept','select 1/(case when (select verification_status from public.businesses where id=current_setting(''t.a1'')::uuid)=''verified'' and (select reviewed_by is not null and reviewed_at is not null and member_feedback is null and verification_notes=''internal: check address'' from public.businesses where id=current_setting(''t.a1'')::uuid) then 1 else 0 end)','ok'],
   ['S','a verified business cannot be reviewed again','select public.staff_review_business(current_setting(''t.a1'')::uuid,''rejected'',''x'')','ERR:not_reviewable'],
   ['A','editing a verified business sends it back for review','select public.save_my_business(current_setting(''t.a1'')::uuid,''{"business_name":"Alpha Farm","business_type":"production","business_structure":"sole_proprietor","business_stage":"startup","industry":"Maize farming","main_products":"Maize","physical_address":"Village X","registration_type":"informal"}''::jsonb)','ok'],
   ['postgres','after the edit: submitted, reviewer cleared','select 1/(case when (select verification_status from public.businesses where id=current_setting(''t.a1'')::uuid)=''submitted'' and (select reviewed_by is null and reviewed_at is null from public.businesses where id=current_setting(''t.a1'')::uuid) then 1 else 0 end)','ok'],
   ['S','reject with feedback','select public.staff_review_business(current_setting(''t.c1'')::uuid,''rejected'',''Registration number could not be confirmed'')','ok'],
   ['C','rejected business can be edited and resubmitted','select public.save_my_business(current_setting(''t.c1'')::uuid,''{"business_name":"Charlie Ltd","business_type":"trading","business_structure":"company","business_stage":"growing","industry":"Trade","main_products":"Grain","physical_address":"Town Y","registration_type":"formal","registration_authority":"BRELA","registration_number":"123"}''::jsonb); select public.submit_my_business(current_setting(''t.c1'')::uuid)','ok'],
   ['postgres','business audit rows: 5 create, 5 update, 4 submit, 4 review (refused calls log nothing)','select 1/(case when (select count(*) from public.audit_log where action=''business.create'')=5 and (select count(*) from public.audit_log where action=''business.update'')=5 and (select count(*) from public.audit_log where action=''business.submit'')=4 and (select count(*) from public.audit_log where action=''business.review'')=4 then 1 else 0 end)','ok'],
   ['postgres','audit details hold the decision only, never the internal note','select 1/(case when (select count(*) from public.audit_log where action=''business.review'' and details::text like ''%internal%'')=0 then 1 else 0 end)','ok'],
   ['postgres','no business row is verified by anyone except the reviewer','select 1/(case when (select count(*) from public.businesses where verification_status=''verified'')=0 then 1 else 0 end)','ok']
  ];

  for i in 1 .. array_length(steps, 1) loop
    v_actor := steps[i][1]; v_label := steps[i][2]; v_sql := steps[i][3]; v_expect := steps[i][4];
    v_sql := v_sql;
    execute 'reset role';
    if v_actor = 'postgres' then
      null;
    elsif v_actor = 'anon' then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      execute 'set local role anon';
    else
      v_uid := case v_actor when 'A' then uid_a::text when 'B' then uid_b::text when 'C' then uid_c::text when 'N' then uid_n::text when 'S' then uid_s::text else uid_x::text end;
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

  raise exception E'RESULT (rolled back, nothing persists)\nFAIL count: %\nSTEPS: %\n%', v_fails, array_length(steps,1), v_out;
end $T$;
