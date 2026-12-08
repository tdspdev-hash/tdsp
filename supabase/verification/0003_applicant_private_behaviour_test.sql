-- Behaviour tests for 0003_applicant_private_details. 0003 is APPLIED (live 1 Dec 2026); this behaviour test has NOT YET BEEN RUN.
-- Run ONLY after 0003 is applied, in the Supabase Dashboard SQL Editor (needs write access, so NOT through
-- the read-only MCP). Synthetic data only. Same method as 0001/0002 behaviour tests: ONE DO block that
-- always ends by raising an exception whose message is the result table, rolling everything back (no user,
-- object, grant, audit row survives). Expect an ERROR starting "TDSP_TEST_RESULT"; read the first line
-- ("ALL n PASSED" or "FAILURES: ...").
--
-- Covers: applicants cannot read each other's details; an ordinary member cannot; the Admin and Staff roles
-- alone do not grant access; only an explicitly permitted person can read; every administrative read is
-- audited (and failed reads are not); revoking the permission closes access; input checks; the sign-up
-- trigger copies then strips the sensitive metadata; storage POLICIES (rows in storage.objects, tested
-- with the same role switching). It does NOT test the Storage HTTP API (real uploads, signed URLs, size and
-- MIME enforcement): those need manual tests with a synthetic user (decision D18).
-- The incomplete-details-blocks-submit tests are T8b/T8c in 0002_membership_behaviour_test.sql.
--
-- Assumptions to confirm on first run: the editor role may `set local role anon/authenticated`; inserting
-- into auth.users and storage.objects with only these columns is accepted; auth.uid() reads request.jwt.claims.

do $tdsp_test$
declare
  ua constant text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';  -- applicant A
  ub constant text := '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';  -- applicant B
  um constant text := '{"sub":"00000000-0000-0000-0000-0000000000d4","role":"authenticated"}';  -- ordinary member / user
  cd constant text := '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';  -- admin role, NO permission
  cs constant text := '{"sub":"00000000-0000-0000-0000-0000000000c4","role":"authenticated"}';  -- staff role, NO permission
  cp constant text := '{"sub":"00000000-0000-0000-0000-0000000000c5","role":"authenticated"}';  -- holds applicant_private.view
  uid_a constant text := '00000000-0000-0000-0000-0000000000a1';
  uid_b constant text := '00000000-0000-0000-0000-0000000000b2';
  pa constant text := '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-0000000000f1.jpg';
  r text; n text; summary text; fails int;
begin
  create temp table tdsp_test_results (seq serial, test text, passed boolean, detail text) on commit drop;
  create function pg_temp.run_as(p_claims text, p_role text, p_sql text) returns text language plpgsql as $f$
  declare res text;
  begin
    perform set_config('request.jwt.claims', p_claims, true);
    execute 'set local role ' || p_role;
    begin execute p_sql; res := 'ok';
    exception when others then res := sqlstate || ':' || sqlerrm; end;
    execute 'reset role';
    return res;
  end $f$;
  create function pg_temp.val_as(p_claims text, p_role text, p_sql text) returns text language plpgsql as $f$
  declare res text;
  begin
    perform set_config('request.jwt.claims', p_claims, true);
    execute 'set local role ' || p_role;
    begin execute p_sql into res;
    exception when others then res := sqlstate || ':' || sqlerrm; end;
    execute 'reset role';
    return res;
  end $f$;

  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
    (uid_a::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.invalid', now(), '{"full_name":"Test Applicant A"}'),
    (uid_b::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.invalid', now(), '{"full_name":"Test Applicant B"}'),
    ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm@example.invalid', now(), '{"full_name":"Test Member"}'),
    ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.invalid', now(), '{"full_name":"Test Admin"}'),
    ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff@example.invalid', now(), '{"full_name":"Test Staff"}'),
    ('00000000-0000-0000-0000-0000000000c5', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'perm@example.invalid', now(), '{"full_name":"Test Permitted"}');
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c3', 'admin'), ('00000000-0000-0000-0000-0000000000c4', 'staff');

  -- anonymous
  r := pg_temp.run_as('{}', 'anon', 'select public.get_my_private_status()');
  insert into tdsp_test_results(test, passed, detail) values ('T1 anon cannot call the applicant functions', r like '42501:%', r);
  r := pg_temp.run_as('{}', 'anon', 'select 1 from public.applicant_private_details');
  insert into tdsp_test_results(test, passed, detail) values ('T2 anon cannot read the table', r like '42501:%', r);
  r := pg_temp.run_as(ua, 'authenticated', 'select 1 from public.applicant_private_details');
  insert into tdsp_test_results(test, passed, detail) values ('T3 even the applicant cannot select the table directly', r like '42501:%', r);
  r := pg_temp.run_as(cp, 'authenticated', 'select 1 from public.staff_permissions');
  insert into tdsp_test_results(test, passed, detail) values ('T4 nobody can read staff_permissions through the API', r like '42501:%', r);

  -- applicant writes (own row only) and input checks
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_date_of_birth(date '1990-03-14')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T5 A can set their date of birth', r = 'ok', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_date_of_birth(current_date + 1)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T6 a future date of birth is refused', r like '22023:invalid_date_of_birth%', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_date_of_birth(date '1850-01-01')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T7 a date before 1900 is refused', r like '22023:%', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_identification('passport', '12345678')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T8 an unknown identification type is refused', r like '22023:invalid_identification%', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_identification('nida', 'ab')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T9 a malformed identification number is refused', r like '22023:invalid_identification%', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$select public.set_my_identification('nida', '19900314000010000123')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T10 A can set identification', r = 'ok', r);
  r := pg_temp.run_as(ua, 'authenticated', format($q$select public.register_my_photo(%L)$q$, pa));
  insert into tdsp_test_results(test, passed, detail) values ('T11 linking a photo that was never uploaded is refused', r like '22023:photo_not_found%', r);
  insert into storage.objects (bucket_id, name, owner_id, metadata) values ('applicant-photos', pa, uid_a, '{"size": 2048, "mimetype": "image/jpeg"}');
  insert into storage.objects (bucket_id, name, owner_id, metadata) values
    ('applicant-photos', uid_a || '/00000000-0000-0000-0000-0000000000f3.png', uid_a, '{"size": 2048, "mimetype": "text/plain"}'),
    ('applicant-photos', uid_a || '/00000000-0000-0000-0000-0000000000f4.png', uid_a, '{"size": 9999999, "mimetype": "image/png"}');
  r := pg_temp.run_as(ua, 'authenticated', format($q$select public.register_my_photo(%L)$q$, uid_a || '/00000000-0000-0000-0000-0000000000f3.png'));
  insert into tdsp_test_results(test, passed, detail) values ('T11b a stored object with a non-image type is refused', r like '22023:invalid_photo_file%', r);
  r := pg_temp.run_as(ua, 'authenticated', format($q$select public.register_my_photo(%L)$q$, uid_a || '/00000000-0000-0000-0000-0000000000f4.png'));
  insert into tdsp_test_results(test, passed, detail) values ('T11c a stored object over the size limit is refused', r like '22023:invalid_photo_file%', r);
  r := pg_temp.run_as(ua, 'authenticated', format($q$select public.register_my_photo(%L)$q$, pa));
  insert into tdsp_test_results(test, passed, detail) values ('T12 A can link their own uploaded photo', r = 'ok', r);
  r := pg_temp.run_as(ub, 'authenticated', format($q$select public.register_my_photo(%L)$q$, pa));
  insert into tdsp_test_results(test, passed, detail) values ('T13 B cannot link A''s photo path', r like '22023:invalid_photo_path%', r);

  -- isolation: applicants see only whether THEIR items exist, never values, never another person's
  n := pg_temp.val_as(ua, 'authenticated', $q$select concat_ws('|', has_date_of_birth, has_identification, has_photo) from public.get_my_private_status()$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T14 A status shows all three on file', n = 'true|true|true', n);
  n := pg_temp.val_as(ub, 'authenticated', $q$select concat_ws('|', has_date_of_birth, has_identification, has_photo) from public.get_my_private_status()$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T15 B status shows nothing of A (false|false|false)', n = 'false|false|false', n);

  -- access: role alone is not permission
  r := pg_temp.run_as(ub, 'authenticated', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T16 another applicant cannot read A''s details', r like '42501:forbidden%', r);
  r := pg_temp.run_as(um, 'authenticated', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T17 an ordinary member cannot read them', r like '42501:forbidden%', r);
  r := pg_temp.run_as(cd, 'authenticated', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T18 the ADMIN role alone cannot read them', r like '42501:forbidden%', r);
  r := pg_temp.run_as(cs, 'authenticated', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T19 the STAFF role alone cannot read them', r like '42501:forbidden%', r);
  r := pg_temp.run_as('{}', 'anon', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T20 anon cannot call the administrative read', r like '42501:%', r);
  select count(*)::text into n from public.audit_log where action = 'applicant_private.view';
  insert into tdsp_test_results(test, passed, detail) values ('T21 refused reads create no audit entry (0)', n = '0', n);

  -- only an explicitly permitted person
  insert into public.staff_permissions (user_id, permission) values ('00000000-0000-0000-0000-0000000000c5', 'applicant_private.view');
  n := pg_temp.val_as(cp, 'authenticated', format($q$select concat_ws('|', date_of_birth::text, id_type, id_number, photo_path) from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T22 the permitted person retrieves A''s details', n = '1990-03-14|nida|19900314000010000123|' || pa, n);

  -- audit
  select count(*)::text into n from public.audit_log where action = 'applicant_private.view' and actor_id = '00000000-0000-0000-0000-0000000000c5' and entity_id = uid_a::uuid and details = '{}'::jsonb;
  insert into tdsp_test_results(test, passed, detail) values ('T23 that read wrote exactly one audit entry, with no values in it', n = '1', n);

  -- revoke
  update public.staff_permissions set revoked_at = now() where user_id = '00000000-0000-0000-0000-0000000000c5';
  r := pg_temp.run_as(cp, 'authenticated', format($q$select * from public.admin_get_applicant_private(%L)$q$, uid_a));
  insert into tdsp_test_results(test, passed, detail) values ('T24 a revoked permission closes access', r like '42501:forbidden%', r);

  -- storage POLICIES (rows in storage.objects)
  r := pg_temp.run_as(ua, 'authenticated', $q$insert into storage.objects (bucket_id, name, owner_id) values ('applicant-photos', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-0000000000f9.png', '00000000-0000-0000-0000-0000000000a1')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S1 an applicant can add a file in their own folder', r = 'ok', r);
  r := pg_temp.run_as(ua, 'authenticated', $q$insert into storage.objects (bucket_id, name, owner_id) values ('applicant-photos', '00000000-0000-0000-0000-0000000000b2/00000000-0000-0000-0000-0000000000f8.png', '00000000-0000-0000-0000-0000000000a1')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S2 an applicant cannot add a file in someone else''s folder', r like '42501:%', r);
  n := pg_temp.val_as(ua, 'authenticated', $q$select count(*)::text from storage.objects where bucket_id = 'applicant-photos'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S3 an applicant cannot read any file back (0)', n = '0', n);
  n := pg_temp.val_as(cd, 'authenticated', $q$select count(*)::text from storage.objects where bucket_id = 'applicant-photos'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S4 the Admin role alone cannot read files (0)', n = '0', n);
  n := pg_temp.val_as('{}', 'anon', $q$select count(*)::text from storage.objects where bucket_id = 'applicant-photos'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S5 anon cannot read files (0 or refused)', n = '0' or n like '42501:%', n);
  update public.staff_permissions set revoked_at = null where user_id = '00000000-0000-0000-0000-0000000000c5';
  n := pg_temp.val_as(cp, 'authenticated', $q$select count(*)::text from storage.objects where bucket_id = 'applicant-photos'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('S6 the permitted person reads ONLY the registered photograph (1 of the 4 files in the bucket)', n = '1', n);
  perform pg_temp.run_as(ua, 'authenticated', $q$update storage.objects set name = name || 'x' where bucket_id = 'applicant-photos'$q$);
  perform pg_temp.run_as(ua, 'authenticated', $q$delete from storage.objects where bucket_id = 'applicant-photos'$q$);
  select count(*)::text into n from storage.objects where bucket_id = 'applicant-photos';
  insert into tdsp_test_results(test, passed, detail) values ('S7 applicants can neither rename nor delete files (still 4 files as seen by the owner role, names unchanged)', n = '4' and not exists (select 1 from storage.objects where bucket_id = 'applicant-photos' and name like '%x'), n);
  select (public = false)::text || '|' || file_size_limit::text into n from storage.buckets where id = 'applicant-photos';
  insert into tdsp_test_results(test, passed, detail) values ('S8 the bucket is private with the PROPOSED 5 MB limit', n = 'true|5242880', n);

  -- sign-up trigger: copies, then strips, the sensitive metadata; bad values never fail sign-up
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'new@example.invalid',
     '{"full_name":"Test New","date_of_birth":"1992-05-06","id_type":"voter_id","id_number":"V-998877","applicant_type":"farmer"}');
  select concat_ws('|', date_of_birth::text, id_type, id_number) into n from public.applicant_private_details where user_id = '00000000-0000-0000-0000-0000000000e1';
  insert into tdsp_test_results(test, passed, detail) values ('G1 sign-up metadata is copied into the restricted table', n = '1992-05-06|voter_id|V-998877', n);
  select (raw_user_meta_data ?| array['date_of_birth', 'id_type', 'id_number'])::text into n from auth.users where id = '00000000-0000-0000-0000-0000000000e1';
  insert into tdsp_test_results(test, passed, detail) values ('G2 and removed from the auth record', n = 'false', n);
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bad@example.invalid',
     '{"full_name":"Test Bad","date_of_birth":"2026-13-45","id_type":"passport","id_number":"x"}');
  select count(*)::text into n from public.applicant_private_details where user_id = '00000000-0000-0000-0000-0000000000e2';
  insert into tdsp_test_results(test, passed, detail) values ('G3 invalid sign-up values are ignored and do not fail sign-up (no row)', n = '0', n);

  select count(*) filter (where not passed) into fails from tdsp_test_results;
  select case when fails = 0 then 'ALL ' || count(*) || ' PASSED' else 'FAILURES: ' || fails end into summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT %\n%', summary,
    (select string_agg(format('%s %s %s', case when passed then 'PASS' else 'FAIL' end, test, detail), E'\n' order by seq) from tdsp_test_results);
end $tdsp_test$;
