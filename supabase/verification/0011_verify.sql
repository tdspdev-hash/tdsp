-- Verification for 0011_reference_locations_and_routing (rebuilt 5 Dec 2026).
-- PART A: ONE read-only statement (SELECT only). Every branch returns three text columns: check_name, actual, expected. Run it right after the apply.
--         Any row where actual <> expected is a failure. It does not depend on row-count baselines of existing tables.
-- PART B: a separate behaviour test in ONE DO block. It builds synthetic fixtures and ALWAYS ends with `raise exception`, so nothing persists.
--         The outcome is returned as the error text. "FAIL count: 0" means every step passed. Do not report it as passed until it has been executed
--         against the applied migration.

-- ===================== PART A (read-only) =====================
with f(sig, is_new) as (values
  ('public.get_my_service_request_events(uuid)', true),
  ('public.staff_list_service_requests(text,text,integer,integer)', true),
  ('public.staff_update_service_request(uuid,text,text,text,uuid,text,boolean,boolean)', true),
  ('public.staff_set_service_routing(text,text)', true),
  ('public.staff_upsert_department(text,text,text,boolean)', true),
  ('public.submit_service_request(text,text,text)', false)
)
select 'A01 six new tables exist'::text as check_name,
       (select count(*) from information_schema.tables where table_schema = 'public'
         and table_name in ('ref_regions','ref_districts','value_chains','departments','service_type_routing','service_request_events'))::text as actual,
       '6'::text as expected
union all select 'A02 row level security enabled on all six',
       (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
           and c.relname in ('ref_regions','ref_districts','value_chains','departments','service_type_routing','service_request_events'))::text, '6'
union all select 'A03 no invented reference data: all six tables are empty (row count)',
       ((select count(*) from public.ref_regions) + (select count(*) from public.ref_districts) + (select count(*) from public.value_chains)
        + (select count(*) from public.departments) + (select count(*) from public.service_type_routing) + (select count(*) from public.service_request_events))::text, '0'
union all select 'A04 anon and authenticated hold SELECT on the three reference tables (3 tables x 2 roles)',
       (select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated')
         and privilege_type = 'SELECT' and table_name in ('ref_regions','ref_districts','value_chains'))::text, '6'
union all select 'A05 anon and authenticated hold no privilege other than SELECT on any of the six tables',
       (select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated')
         and privilege_type <> 'SELECT'
         and table_name in ('ref_regions','ref_districts','value_chains','departments','service_type_routing','service_request_events'))::text, '0'
union all select 'A06 anon and authenticated hold no privilege at all on departments, service_type_routing, service_request_events',
       (select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated')
         and table_name in ('departments','service_type_routing','service_request_events'))::text, '0'
union all select 'A07 three SELECT policies on the reference tables',
       (select count(*) from pg_policies where schemaname = 'public' and cmd = 'SELECT'
         and tablename in ('ref_regions','ref_districts','value_chains'))::text, '3'
union all select 'A08 no policy on departments, service_type_routing, service_request_events (definer functions only)',
       (select count(*) from pg_policies where schemaname = 'public'
         and tablename in ('departments','service_type_routing','service_request_events'))::text, '0'
union all select 'A09 no policy exists on service_requests (none before this migration; none added)',
       (select count(*) from pg_policies where schemaname = 'public' and tablename = 'service_requests')::text, '0'
union all select 'A10 service_requests has the two new columns department_key and assigned_to',
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'service_requests'
         and column_name in ('department_key','assigned_to'))::text, '2'
union all select 'A11 four new indexes exist',
       (select count(*) from pg_indexes where schemaname = 'public'
         and indexname in ('ref_districts_region','service_requests_status_created','service_requests_department','service_request_events_request'))::text, '4'
union all select 'A12 service_requests triggers service_requests_touch and service_requests_route both present',
       (select count(*) from pg_trigger where tgrelid = 'public.service_requests'::regclass and not tgisinternal
         and tgname in ('service_requests_touch','service_requests_route'))::text, '2'
union all select 'A13 append-only trigger present on service_request_events',
       (select count(*) from pg_trigger where tgrelid = 'public.service_request_events'::regclass and not tgisinternal
         and tgname = 'service_request_events_append_only')::text, '1'
union all select 'A14 routing trigger function private.route_service_request is SECURITY DEFINER with empty search_path',
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'private' and p.proname = 'route_service_request' and p.prosecdef and 'search_path=""' = any(p.proconfig))::text, '1'
union all select 'A15 the five new public functions exist with the exact argument lists',
       (select count(*) from f where is_new and to_regprocedure(sig) is not null)::text, '5'
union all select 'A16 staff_update_service_request: the 8-argument signature exists',
       (to_regprocedure('public.staff_update_service_request(uuid,text,text,text,uuid,text,boolean,boolean)') is not null)::text, 'true'
union all select 'A17 staff_update_service_request: no older 6-argument overload remains',
       (to_regprocedure('public.staff_update_service_request(uuid,text,text,text,uuid,text)') is null)::text, 'true'
union all select 'A18 all six functions (five new plus submit_service_request) are SECURITY DEFINER with empty search_path',
       (select count(*) from f join pg_proc p on p.oid = to_regprocedure(f.sig)
         where p.prosecdef and 'search_path=""' = any(p.proconfig))::text, '6'
union all select 'A19 authenticated can execute all six functions',
       (select count(*) from f join pg_proc p on p.oid = to_regprocedure(f.sig)
         where has_function_privilege('authenticated', p.oid, 'EXECUTE'))::text, '6'
union all select 'A20 anon can execute none of the six functions (this also covers a grant to PUBLIC)',
       (select count(*) from f join pg_proc p on p.oid = to_regprocedure(f.sig)
         where has_function_privilege('anon', p.oid, 'EXECUTE'))::text, '0'
union all select 'A21 PUBLIC holds no EXECUTE grant on any of the six functions',
       (select count(*) from f join pg_proc p on p.oid = to_regprocedure(f.sig)
         cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
         where a.grantee = 0 and a.privilege_type = 'EXECUTE')::text, '0'
union all select 'A22 submit_service_request contains no rate limit',
       (select (position('rate_limited' in p.prosrc) = 0)::text from pg_proc p where p.oid = to_regprocedure('public.submit_service_request(text,text,text)')), 'true'
union all select 'A23 submit_service_request records the initial event in service_request_events',
       (select (position('insert into public.service_request_events' in p.prosrc) > 0)::text from pg_proc p where p.oid = to_regprocedure('public.submit_service_request(text,text,text)')), 'true'
union all select 'A24 permission key reference.manage exists in the catalogue',
       (select count(*) from public.permissions where key = 'reference.manage')::text, '1'
union all select 'A25 nobody has been granted reference.manage by the migration (staff_permissions.permission)',
       (select count(*) from public.staff_permissions where permission = 'reference.manage')::text, '0'
order by 1;

-- ===================== PART B (rolled back, synthetic data) =====================
-- Not yet executed against the applied migration. Fixtures: auth.users rows (the profile trigger runs), membership_applications + memberships for two
-- active members, staff_permissions rows for two staff users. All inside the transaction; the final statement raises, so everything is discarded.
do $T$
declare
  uid_a  uuid := gen_random_uuid();  -- active member 1
  uid_b  uuid := gen_random_uuid();  -- active member 2
  uid_n  uuid := gen_random_uuid();  -- signed in, no membership
  uid_s  uuid := gen_random_uuid();  -- staff holding services.manage and reference.manage
  uid_s2 uuid := gen_random_uuid();  -- staff whose services.manage was revoked
  uid_t  uuid := gen_random_uuid();  -- no role, no permission
  v_u    uuid;
  v_cnt  integer := 0;
  steps  text[][];
  i      integer;
  v_actor text; v_sql text; v_expect text; v_label text; v_got text; v_uid text;
  v_fails integer := 0;
  v_out   text := '';
begin
  -- fixtures (as the table owner)
  foreach v_u in array array[uid_a, uid_b, uid_n, uid_s, uid_s2, uid_t] loop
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
      values ('TDSP/900' || v_cnt || '/2026', (select a.id from public.membership_applications a where a.user_id = v_u), v_u, uid_s,
              'kawaida', current_date - 1, current_date + 300);
  end loop;
  insert into public.staff_permissions (user_id, permission) values (uid_s, 'services.manage'), (uid_s, 'reference.manage');
  insert into public.staff_permissions (user_id, permission, revoked_at) values (uid_s2, 'services.manage', now());

  -- steps: actor | label | sql | expectation ('ok' or 'ERR:<text or sqlstate>'; 'ERR:' alone means any error)
  steps := array[
   -- submissions and the initial history event
   ['A','submit request 1','select set_config(''t.r1'',(select id::text from public.submit_service_request(''training'',''First request'')),true)','ok'],
   ['A','11 more submissions: no rate limit','select count(*) from generate_series(1,11) g, lateral public.submit_service_request(''other'',''Bulk request ''||g) x','ok'],
   ['postgres','member A has 12 requests','select 1/(case when (select count(*) from public.service_requests where user_id=''{A}'')=12 then 1 else 0 end)','ok'],
   ['postgres','initial submitted event exists once, from_status null, by A, no department','select 1/(case when (select count(*) from public.service_request_events where request_id=current_setting(''t.r1'')::uuid and from_status is null and to_status=''submitted'' and changed_by=''{A}'' and department_key is null)=1 then 1 else 0 end)','ok'],
   ['postgres','each of the 12 requests has exactly one initial event','select 1/(case when (select count(*) from public.service_request_events e join public.service_requests r on r.id=e.request_id where r.user_id=''{A}'' and e.to_status=''submitted'')=12 then 1 else 0 end)','ok'],
   ['A','submit validation: bad type','select * from public.submit_service_request(''bogus'',''Subject here'')','ERR:invalid_service_type'],
   ['A','submit validation: short subject','select * from public.submit_service_request(''other'',''ab'')','ERR:invalid_subject'],
   ['N','non-member cannot submit','select * from public.submit_service_request(''other'',''Subject here'')','ERR:not_a_member'],
   ['anon','anon cannot submit','select * from public.submit_service_request(''other'',''Subject here'')','ERR:42501'],
   -- member history ownership
   ['A','member A sees the history of own request','select 1/(case when (select count(*) from public.get_my_service_request_events(current_setting(''t.r1'')::uuid))=1 then 1 else 0 end)','ok'],
   ['B','member B sees nothing of A''s request','select 1/(case when (select count(*) from public.get_my_service_request_events(current_setting(''t.r1'')::uuid))=0 then 1 else 0 end)','ok'],
   ['N','non-member refused history','select * from public.get_my_service_request_events(current_setting(''t.r1'')::uuid)','ERR:not_a_member'],
   ['anon','anon refused history','select * from public.get_my_service_request_events(current_setting(''t.r1'')::uuid)','ERR:42501'],
   -- denial of unauthorised staff operations
   ['A','member cannot list the staff queue','select * from public.staff_list_service_requests()','ERR:forbidden'],
   ['S2','staff without services.manage cannot list','select * from public.staff_list_service_requests()','ERR:forbidden'],
   ['S2','staff without services.manage cannot update','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''in_review'')','ERR:forbidden'],
   ['S2','staff without services.manage or reference.manage cannot set routing','select public.staff_set_service_routing(''market'',null)','ERR:forbidden'],
   ['A','member cannot create a department','select public.staff_upsert_department(''x_dept'',''x'',''x'')','ERR:forbidden'],
   ['T','user without any permission cannot update','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''in_review'')','ERR:forbidden'],
   ['anon','anon cannot list the staff queue','select * from public.staff_list_service_requests()','ERR:42501'],
   ['anon','anon cannot update','select public.staff_update_service_request(gen_random_uuid(),''in_review'')','ERR:42501'],
   -- authorised staff: departments, routing, status history
   ['S','staff creates a TEST department','select public.staff_upsert_department(''test_dept'',''Idara ya majaribio'',''Test department'')','ok'],
   ['S','staff routes market to test_dept','select public.staff_set_service_routing(''market'',''test_dept'')','ok'],
   ['S','routing to an unknown department refused','select public.staff_set_service_routing(''market'',''nope'')','ERR:unknown_department'],
   ['A','member submits a market request','select set_config(''t.r2'',(select id::text from public.submit_service_request(''market'',''Market request'')),true)','ok'],
   ['postgres','routing trigger set the department on the request and on its initial event','select 1/(case when (select department_key from public.service_requests where id=current_setting(''t.r2'')::uuid)=''test_dept'' and (select department_key from public.service_request_events where request_id=current_setting(''t.r2'')::uuid)=''test_dept'' then 1 else 0 end)','ok'],
   ['S','staff moves request 1 to in_review with a note','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''in_review'',''Reviewing'',null,null,''Looking at it'')','ok'],
   ['postgres','history has 2 events; the latest is submitted to in_review by staff S with the note','select 1/(case when (select count(*) from public.service_request_events where request_id=current_setting(''t.r1'')::uuid)=2 and exists (select 1 from public.service_request_events where request_id=current_setting(''t.r1'')::uuid and from_status=''submitted'' and to_status=''in_review'' and changed_by=''{S}'' and note=''Looking at it'') then 1 else 0 end)','ok'],
   ['A','member A now sees 2 history events of own request','select 1/(case when (select count(*) from public.get_my_service_request_events(current_setting(''t.r1'')::uuid))=2 then 1 else 0 end)','ok'],
   ['S','staff completes request 1','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''completed'')','ok'],
   ['postgres','closed_at is set','select 1/(case when (select closed_at is not null from public.service_requests where id=current_setting(''t.r1'')::uuid) then 1 else 0 end)','ok'],
   ['S','staff reopens request 1','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''in_progress'')','ok'],
   ['postgres','closed_at is cleared','select 1/(case when (select closed_at is null from public.service_requests where id=current_setting(''t.r1'')::uuid) then 1 else 0 end)','ok'],
   ['S','invalid status refused','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''bogus'')','ERR:invalid_status'],
   ['S','unknown request refused','select public.staff_update_service_request(gen_random_uuid(),''in_review'')','ERR:not_found'],
   ['S','unknown department refused on update','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_review'',null,''nope'')','ERR:unknown_department'],
   -- assignee validation
   ['S','assignee S (holds services.manage) accepted','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,''{S}'')','ok'],
   ['postgres','assigned_to is S','select 1/(case when (select assigned_to from public.service_requests where id=current_setting(''t.r2'')::uuid)=''{S}'' then 1 else 0 end)','ok'],
   ['S','assignee S2 (permission revoked) refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,''{S2}'')','ERR:assignee_cannot_manage_requests'],
   ['S','assignee T (no permission) refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,''{T}'')','ERR:assignee_cannot_manage_requests'],
   ['S','assignee that is only a member (A) refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,''{A}'')','ERR:assignee_cannot_manage_requests'],
   ['S','unknown assignee id refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,gen_random_uuid())','ERR:assignee_cannot_manage_requests'],
   -- preserve versus clear
   ['S','update with NULL department and assignee preserves both','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'')','ok'],
   ['postgres','department and assignee preserved','select 1/(case when (select department_key=''test_dept'' and assigned_to=''{S}'' from public.service_requests where id=current_setting(''t.r2'')::uuid) then 1 else 0 end)','ok'],
   ['S','a department together with the clear-department flag is refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,''test_dept'',null,null,true,false)','ERR:conflicting_arguments'],
   ['S','an assignee together with the clear-assignee flag is refused','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,''{S}'',null,false,true)','ERR:conflicting_arguments'],
   ['S','clear the department explicitly','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,null,null,true,false)','ok'],
   ['postgres','department cleared, assignee kept, newest event records department NULL','select 1/(case when (select department_key is null and assigned_to=''{S}'' from public.service_requests where id=current_setting(''t.r2'')::uuid) and (select department_key is null from public.service_request_events where request_id=current_setting(''t.r2'')::uuid order by id desc limit 1) then 1 else 0 end)','ok'],
   ['S','clear the assignee explicitly','select public.staff_update_service_request(current_setting(''t.r2'')::uuid,''in_progress'',null,null,null,null,false,true)','ok'],
   ['postgres','assignee cleared','select 1/(case when (select assigned_to is null from public.service_requests where id=current_setting(''t.r2'')::uuid) then 1 else 0 end)','ok'],
   ['S','a blank stage clears the stage','select public.staff_update_service_request(current_setting(''t.r1'')::uuid,''in_progress'','' '')','ok'],
   ['postgres','stage is now NULL','select 1/(case when (select stage is null from public.service_requests where id=current_setting(''t.r1'')::uuid) then 1 else 0 end)','ok'],
   -- direct table access and append-only history
   ['A','member cannot read events directly','select * from public.service_request_events','ERR:42501'],
   ['A','member cannot insert events directly','insert into public.service_request_events (request_id,to_status) values (gen_random_uuid(),''submitted'')','ERR:42501'],
   ['A','member cannot read departments directly','select * from public.departments','ERR:42501'],
   ['A','member cannot read routing directly','select * from public.service_type_routing','ERR:42501'],
   ['anon','anon cannot read departments directly','select * from public.departments','ERR:42501'],
   ['anon','anon can read reference regions','select * from public.ref_regions','ok'],
   ['anon','anon can read value chains','select * from public.value_chains','ok'],
   ['A','member cannot write reference regions','insert into public.ref_regions (name) values (''Test region'')','ERR:42501'],
   ['anon','anon cannot write value chains','insert into public.value_chains (key,name_sw,name_en) values (''test_vc'',''x'',''x'')','ERR:42501'],
   ['postgres','history is append-only: update refused','update public.service_request_events set note=''x''','ERR:'],
   ['postgres','history is append-only: delete refused','delete from public.service_request_events','ERR:'],
   -- no invented reference data, no automatic grants
   ['postgres','no regions, districts or value chains exist','select 1/(case when (select count(*) from public.ref_regions)=0 and (select count(*) from public.ref_districts)=0 and (select count(*) from public.value_chains)=0 then 1 else 0 end)','ok'],
   ['postgres','reference.manage is held only by the test fixture S','select 1/(case when (select count(*) from public.staff_permissions where permission=''reference.manage'' and user_id<>''{S}'')=0 then 1 else 0 end)','ok']
  ];

  for i in 1 .. array_length(steps, 1) loop
    v_actor := steps[i][1]; v_label := steps[i][2]; v_sql := steps[i][3]; v_expect := steps[i][4];
    v_sql := replace(replace(replace(replace(replace(replace(v_sql,
               '{A}', uid_a::text), '{B}', uid_b::text), '{S2}', uid_s2::text), '{S}', uid_s::text), '{T}', uid_t::text), '{N}', uid_n::text);
    execute 'reset role';
    if v_actor = 'postgres' then
      null;
    elsif v_actor = 'anon' then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      execute 'set local role anon';
    else
      v_uid := case v_actor when 'A' then uid_a::text when 'B' then uid_b::text when 'N' then uid_n::text
                            when 'S' then uid_s::text when 'S2' then uid_s2::text else uid_t::text end;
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
      v_out := v_out || 'pass  ' || lpad(i::text, 2, '0') || ' ' || v_label || E'\n';
    else
      v_fails := v_fails + 1;
      v_out := v_out || 'FAIL  ' || lpad(i::text, 2, '0') || ' ' || v_label || '  [expected ' || v_expect || ', got ' || left(v_got, 160) || E']\n';
    end if;
  end loop;

  raise exception E'RESULT (rolled back, nothing persists)\nFAIL count: %\n%', v_fails, v_out;
end $T$;
