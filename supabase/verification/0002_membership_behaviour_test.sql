-- Behaviour tests for 0002_membership (revised 1 Dec 2026; T30-T30d, suspended-member reapplication, added 2 Dec 2026). 0002 is APPLIED (live 1 Dec 2026); this behaviour test has NOT YET BEEN RUN.
-- Run ONLY after 0003 AND 0002 are applied (in that order), in the Supabase Dashboard SQL Editor (needs write access, so NOT
-- through the read-only MCP). Synthetic data only. Same method as 0001_identity_behaviour_test.sql:
--
-- One DO block. It always ends by raising an exception whose message is the result table, which
-- rolls everything back: no test user, profile, application, membership, role, audit row or counter
-- change survives, pass or fail. Expect an ERROR starting "TDSP_TEST_RESULT"; that is the normal
-- output. Read the first line ("ALL n PASSED" or "FAILURES: ...") then one line per test.
--
-- Assumptions to confirm on first run (not verifiable without the live database):
--   * the editor role (postgres) may `set local role anon/authenticated`;
--   * inserting into auth.users with only these columns is accepted;
--   * auth.uid() reads request.jwt.claims (current Supabase behaviour).

do $tdsp_test$
declare
  ca constant text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';  -- applicant A (email confirmed)
  cb constant text := '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';  -- applicant B
  cu constant text := '{"sub":"00000000-0000-0000-0000-0000000000d4","role":"authenticated"}';  -- unconfirmed email
  ci constant text := '{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}';  -- incomplete profile
  cd constant text := '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';  -- admin
  ref text; r text; n text; summary text; fails int;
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

  -- synthetic users. The sign-up trigger creates profiles from the metadata.
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
    ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.invalid', now(),
     '{"full_name":"Test Applicant A","phone":"+255712345678","gender":"female","region":"Dar es Salaam","district":"Temeke","ward":"Mbagala","applicant_type":"farmer","adult":true}'),
    ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.invalid', now(),
     '{"full_name":"Test Applicant B","phone":"+255712345679","gender":"male","region":"Dar es Salaam","district":"Temeke","ward":"Mbagala","applicant_type":"other","applicant_type_other":"Beekeeper","adult":true}'),
    ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@example.invalid', null,
     '{"full_name":"Test Unconfirmed","phone":"+255712345680","gender":"male","region":"R","district":"D","ward":"W","applicant_type":"farmer","adult":true}'),
    ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e@example.invalid', now(),
     '{"full_name":"Test Incomplete","applicant_type":"farmer","adult":true}'),
    ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.invalid', now(),
     '{"full_name":"Test Admin","phone":"+255712345681","gender":"male","region":"R","district":"D","ward":"W"}');
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c3', 'admin');

  -- anonymous
  r := pg_temp.run_as('{}', 'anon', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T1 anon cannot call submit', r like '42501:%', r);
  r := pg_temp.run_as('{}', 'anon', 'select 1 from public.membership_applications');
  insert into tdsp_test_results(test, passed, detail) values ('T2 anon cannot read applications', r like '42501:%', r);
  r := pg_temp.run_as('{}', 'anon', 'select 1 from public.memberships');
  insert into tdsp_test_results(test, passed, detail) values ('T3 anon cannot read memberships', r like '42501:%', r);

  -- verification and completeness
  r := pg_temp.run_as(cu, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T4 unconfirmed email is refused', r like '42501:identity_unverified%', r);
  r := pg_temp.run_as(ci, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T5 incomplete profile is refused', r like '22023:profile_incomplete%', r);

  -- input checks
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.submit_membership_application('astronaut')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T6 unknown applicant type is refused', r like '22023:invalid_applicant_type%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.submit_membership_application('other')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T7 "other" needs a description', r like '22023:applicant_type_other_required%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.submit_membership_application(null, null, null, false)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T8 under-18 / unconfirmed age is refused', r like '22023:adult_required%', r);

  -- the database, not only the form, requires the approved private details before an application
  r := pg_temp.run_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T8b missing date of birth / identification / photograph blocks submit', r like '22023:private_details_incomplete%', r);
  insert into public.applicant_private_details (user_id, date_of_birth, id_type, id_number, photo_path) values
    ('00000000-0000-0000-0000-0000000000a1', date '1990-03-14', 'nida', '19900314000010000123', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-0000000000f1.jpg');
  insert into public.applicant_private_details (user_id, date_of_birth) values ('00000000-0000-0000-0000-0000000000b2', date '1985-01-01');
  r := pg_temp.run_as(cb, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T8c partial details (date only) still block submit', r like '22023:private_details_incomplete%', r);
  update public.applicant_private_details set id_type = 'voter_id', id_number = 'V-123456789', photo_path = '00000000-0000-0000-0000-0000000000b2/00000000-0000-0000-0000-0000000000f2.png'
    where user_id = '00000000-0000-0000-0000-0000000000b2';

  -- minimum age: enforced from the STORED date of birth, from a setting TDSP must approve (fails closed while unset)
  r := pg_temp.run_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T8d with no minimum age configured (D22 unresolved), submit is refused', r like '22023:minimum_age_not_configured%', r);
  insert into public.membership_settings (key, value) values ('minimum_age_years', '18');   -- synthetic value, rolled back
  update public.applicant_private_details set date_of_birth = (current_date - interval '10 years')::date where user_id = '00000000-0000-0000-0000-0000000000b2';
  r := pg_temp.run_as(cb, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T8e a stored date of birth under the minimum is refused even though the form said adult=true', r like '22023:under_minimum_age%', r);
  update public.applicant_private_details set date_of_birth = date '1985-01-01' where user_id = '00000000-0000-0000-0000-0000000000b2';
  r := pg_temp.run_as(ca, 'authenticated', 'select 1 from public.membership_settings');
  insert into tdsp_test_results(test, passed, detail) values ('T8f applicants cannot read the settings table', r like '42501:%', r);

  -- success
  ref := pg_temp.val_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T9 A submits; gets an APP-YYYY-XXXXXXXX reference', ref ~ '^APP-[0-9]{4}-[0-9A-F]{8}$', ref);
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.set_my_date_of_birth(date '1960-01-01')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T9b after submitting, A cannot change the date of birth (locked)', r like '22023:details_locked%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.set_my_identification('nida', '99999999999999999999')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T9c nor the identification', r like '22023:details_locked%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$select public.register_my_photo('00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-0000000000f1.jpg')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T9d nor the photograph', r like '22023:details_locked%', r);
  n := pg_temp.val_as(ca, 'authenticated', $q$select concat_ws('|', status, auth_method, phone, phone_verified::text, email, applicant_type) from public.membership_applications$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T10 row is linked to A: submitted, email, contact phone unverified',
    n = 'submitted|email|+255712345678|false|a@example.invalid|farmer', n);
  r := pg_temp.run_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T11 second open application is refused', r like '23505:application_exists%', r);

  -- isolation and write protection
  n := pg_temp.val_as(cb, 'authenticated', 'select count(*)::text from public.membership_applications');
  insert into tdsp_test_results(test, passed, detail) values ('T12 B sees no application of A (0)', n = '0', n);
  n := pg_temp.val_as(ca, 'authenticated', 'select count(*)::text from public.membership_applications');
  insert into tdsp_test_results(test, passed, detail) values ('T13 A sees exactly their own (1)', n = '1', n);
  r := pg_temp.run_as(ca, 'authenticated', 'select reviewed_by from public.membership_applications');
  insert into tdsp_test_results(test, passed, detail) values ('T14 applicant cannot read reviewed_by', r like '42501:%', r);
  r := pg_temp.run_as(ca, 'authenticated', 'select * from public.membership_applications');
  insert into tdsp_test_results(test, passed, detail) values ('T15 select * is refused (column grants)', r like '42501:%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$update public.membership_applications set status = 'approved'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T16 applicant cannot update their application', r like '42501:%', r);
  r := pg_temp.run_as(ca, 'authenticated', $q$insert into public.memberships (member_number, application_id, user_id, approved_by) values ('TDSP/9999/2026', gen_random_uuid(), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T17 applicant cannot insert a membership', r like '42501:%', r);

  -- review
  r := pg_temp.run_as(ca, 'authenticated', format($q$select public.review_membership_application((select id from public.membership_applications limit 1), 'approved')$q$));
  insert into tdsp_test_results(test, passed, detail) values ('T18 non-admin cannot review', r like '42501:%', r);
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.review_membership_application(gen_random_uuid(), 'approved')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T19 unknown application is not reviewable', r like '22023:not_reviewable%', r);
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.review_membership_application((select id from public.membership_applications limit 1), 'rejected')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T20 rejection needs a note', r like '22023:note_required%', r);

  -- an admin cannot decide their own application
  insert into public.membership_applications (reference, user_id, full_name, gender, phone, email, auth_method, region, district, ward, applicant_type, is_adult, status)
  values ('APP-2026-ADMINOWN', '00000000-0000-0000-0000-0000000000c3', 'Test Admin', 'male', '+255712345681', 'admin@example.invalid', 'email', 'R', 'D', 'W', 'farmer', true, 'submitted');
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.review_membership_application((select id from public.membership_applications where reference = 'APP-2026-ADMINOWN'), 'approved')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T21 admin cannot approve their own application', r like '42501:own_application%', r);

  -- approval
  n := pg_temp.val_as(cd, 'authenticated', $q$select public.review_membership_application((select id from public.membership_applications where user_id = '00000000-0000-0000-0000-0000000000a1'), 'approved')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T22 admin approves A; Member ID is TDSP/0001/YYYY', n ~ '^TDSP/0001/[0-9]{4}$', n);
  n := pg_temp.val_as(ca, 'authenticated', $q$select concat_ws('|', member_number, status) from public.memberships$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T23 A now sees their own active membership', n ~ '^TDSP/0001/[0-9]{4}\|active$', n);
  n := pg_temp.val_as(cb, 'authenticated', 'select count(*)::text from public.memberships');
  insert into tdsp_test_results(test, passed, detail) values ('T24 B sees no membership (0)', n = '0', n);
  r := pg_temp.run_as(ca, 'authenticated', 'select approved_by from public.memberships');
  insert into tdsp_test_results(test, passed, detail) values ('T25 member cannot read approved_by', r like '42501:%', r);
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.review_membership_application((select id from public.membership_applications where user_id = '00000000-0000-0000-0000-0000000000a1'), 'rejected', 'x')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('T26 a decided application cannot be decided again', r like '22023:not_reviewable%', r);
  r := pg_temp.run_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T27 an active member cannot submit again', r like '23505:application_exists%', r);

  -- "other" applicant type, and the audit trail
  ref := pg_temp.val_as(cb, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T28 B (applicant type other, from sign-up data) submits', ref ~ '^APP-', ref);
  select count(*)::text into n from public.audit_log where action in ('membership.submitted', 'membership.approved');
  insert into tdsp_test_results(test, passed, detail) values ('T29 audit log has 2 submissions + 1 approval', n = '3', n);

  -- A SUSPENDED member cannot submit another application. Placed after T29 on purpose: T29 counts audit rows exactly,
  -- and this block must not change that count. A is already a member (T22); the editor role (postgres) suspends
  -- A's membership the way staff would. A's earlier application is 'approved', not 'submitted', so the ONLY thing that
  -- can refuse the call is the suspended membership; A also still passes the private-details and minimum-age checks.
  update public.memberships set status = 'suspended' where user_id = '00000000-0000-0000-0000-0000000000a1';
  select md5(m::text) into n from public.memberships m where m.user_id = '00000000-0000-0000-0000-0000000000a1';          -- snapshot of the suspended row
  create temp table tdsp_t30 (memberships bigint, applications bigint, audit_rows bigint, row_hash text) on commit drop;
  insert into tdsp_t30 select
    (select count(*) from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a1'),
    (select count(*) from public.membership_applications where user_id = '00000000-0000-0000-0000-0000000000a1'),
    (select count(*) from public.audit_log),
    n;
  r := pg_temp.run_as(ca, 'authenticated', 'select public.submit_membership_application()');
  insert into tdsp_test_results(test, passed, detail) values ('T30 a suspended member cannot submit another application (23505 application_exists)', r like '23505:application_exists%', r);
  select (t.memberships = (select count(*) from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a1')
          and t.applications = (select count(*) from public.membership_applications where user_id = '00000000-0000-0000-0000-0000000000a1'))::text
    into n from tdsp_t30 t;
  insert into tdsp_test_results(test, passed, detail) values ('T30b the refused call created no membership and no application for A', n = 'true', n);
  select (m.status = 'suspended' and md5(m::text) = (select row_hash from tdsp_t30))::text into n
    from public.memberships m where m.user_id = '00000000-0000-0000-0000-0000000000a1';
  insert into tdsp_test_results(test, passed, detail) values ('T30c the suspended membership is unchanged (same row, still suspended)', n = 'true', n);
  select (t.audit_rows = (select count(*) from public.audit_log))::text into n from tdsp_t30 t;
  insert into tdsp_test_results(test, passed, detail) values ('T30d the refused call wrote no audit row', n = 'true', n);

  select count(*) filter (where not passed), 'FAILURES: ' into fails, summary from tdsp_test_results;
  select case when fails = 0 then 'ALL ' || count(*) || ' PASSED' else 'FAILURES: ' || fails end
    into summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT %\n%', summary,
    (select string_agg(format('%s %s %s', case when passed then 'PASS' else 'FAIL' end, test, detail), E'\n' order by seq) from tdsp_test_results);
end $tdsp_test$;
