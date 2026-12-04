-- Behaviour tests for 0006_member_notifications. NOT YET RUN: 0006 is not applied.
-- Run ONLY after 0006 is applied, in the Dashboard SQL Editor (needs write access; NOT through the read-only MCP).
-- Synthetic data only. ONE DO block that ends by raising TDSP_TEST_RESULT, which rolls everything back.
-- This is the proof the browser tests cannot give: the database itself refuses other members and direct API access.
-- Covers: own rows only, counts, mark one, mark all, someone else's id changes nothing, no direct table access,
-- no create/update/delete through the API, anon refused, non-member and suspended member refused, link and category checks.
-- Assumes (confirm on first run): the editor role may `set local role`; auth.uid() reads request.jwt.claims.

do $tdsp_test$
declare
  c1 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';  -- Kawaida member (A)
  c2 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';  -- Hai member (B)
  c5 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';  -- suspended member
  c6 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a6","role":"authenticated"}';  -- applicant, no membership
  r text; n text; summary text; fails int; nb uuid;
begin
  create temp table tdsp_test_results (seq serial, test text, passed boolean, detail text) on commit drop;
  create function pg_temp.run_as(p_claims text, p_role text, p_sql text) returns text language plpgsql as $f$
  declare res text;
  begin
    perform set_config('request.jwt.claims', p_claims, true); execute 'set local role ' || p_role;
    begin execute p_sql; res := 'ok'; exception when others then res := sqlstate || ':' || sqlerrm; end;
    execute 'reset role'; return res;
  end $f$;
  create function pg_temp.val_as(p_claims text, p_role text, p_sql text) returns text language plpgsql as $f$
  declare res text;
  begin
    perform set_config('request.jwt.claims', p_claims, true); execute 'set local role ' || p_role;
    begin execute p_sql into res; exception when others then res := sqlstate || ':' || sqlerrm; end;
    execute 'reset role'; return res;
  end $f$;

  -- users, applications and memberships (same shape as the 0005 test): a1 Kawaida, a2 Hai, a5 suspended, a6 applicant
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
  select ('00000000-0000-0000-0000-0000000000' || u)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u || '@example.invalid', now(),
         jsonb_build_object('full_name', 'Test User ' || u, 'phone', '+2557123456' || right(u, 2), 'gender', 'female', 'region', 'R', 'district', 'D', 'ward', 'W')
  from unnest(array['a1','a2','a5','a6','c3']) as u;
  insert into public.membership_applications (reference, user_id, full_name, gender, phone, email, auth_method, region, district, ward, applicant_type, is_adult, status, reviewed_at)
  select 'APP-TEST-' || u, ('00000000-0000-0000-0000-0000000000' || u)::uuid, 'Test User ' || u, 'female', '+255712345678', u || '@example.invalid', 'email', 'R', 'D', 'W', 'farmer', true, 'approved', now()
  from unnest(array['a1','a2','a5']) as u;
  insert into public.memberships (member_number, application_id, user_id, approved_by, category, status, valid_from)
  select 'TDSP/' || lpad(row_number() over (order by a.reference)::text, 4, '0') || '/2026', a.id, a.user_id, '00000000-0000-0000-0000-0000000000c3',
         (array['kawaida','hai','hai'])[row_number() over (order by a.reference)],
         (array['active','active','suspended'])[row_number() over (order by a.reference)], current_date - 30
  from public.membership_applications a where a.reference like 'APP-TEST-%';

  -- notifications: A has 3 (2 unread), B has 2 (both unread); the applicant and the suspended member have one each
  insert into public.member_notifications (user_id, category, title, read_at) values
    ('00000000-0000-0000-0000-0000000000a1', 'membership', 'A1', null), ('00000000-0000-0000-0000-0000000000a1', 'training', 'A2', null),
    ('00000000-0000-0000-0000-0000000000a1', 'general', 'A3', now()),
    ('00000000-0000-0000-0000-0000000000a2', 'market', 'B1', null), ('00000000-0000-0000-0000-0000000000a2', 'service', 'B2', null),
    ('00000000-0000-0000-0000-0000000000a6', 'general', 'X1', null), ('00000000-0000-0000-0000-0000000000a5', 'general', 'S1', null);
  select id into nb from public.member_notifications where title = 'B1';

  -- reading: own rows only, accurate counts
  n := pg_temp.val_as(c1, 'authenticated', $q$select string_agg(title, ',' order by title) from public.get_my_notifications('all', 50, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N1 member A reads exactly their own three notifications', n = 'A1,A2,A3', n);
  n := pg_temp.val_as(c2, 'authenticated', $q$select string_agg(title, ',' order by title) from public.get_my_notifications('all', 50, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N2 member B never sees A''s notifications', n = 'B1,B2', n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select total || '/' || unread from public.get_my_notification_counts()$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N3 counts for A are total 3, unread 2', n = '3/2', n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select string_agg(title, ',' order by title) from public.get_my_notifications('unread', 50, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N4 the unread filter returns only unread rows', n = 'A1,A2', n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select string_agg(title, ',' order by title) from public.get_my_notifications('read', 50, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N5 the read filter returns only read rows', n = 'A3', n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select count(*)::text from public.get_my_notifications('all', 2, 2)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N6 paging: limit 2 offset 2 returns the last row only', n = '1', n);

  -- marking: only the caller's own rows change
  r := pg_temp.run_as(c1, 'authenticated', format('select public.mark_my_notification_read(%L)', nb));
  n := (select read_at is null from public.member_notifications where id = nb)::text;
  insert into tdsp_test_results(test, passed, detail) values ('N7 A cannot mark B''s notification as read (no error, no change)', r = 'ok' and n = 'true', r || ' unread=' || n);
  r := pg_temp.run_as(c2, 'authenticated', format('select public.mark_my_notification_read(%L)', nb));
  n := (select read_at is not null from public.member_notifications where id = nb)::text;
  insert into tdsp_test_results(test, passed, detail) values ('N8 B can mark their own notification as read', r = 'ok' and n = 'true', r || ' read=' || n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select public.mark_all_my_notifications_read()::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N9 mark all marks A''s two unread rows and returns 2', n = '2', n);
  n := (select count(*) from public.member_notifications where user_id = '00000000-0000-0000-0000-0000000000a2' and read_at is null)::text;
  insert into tdsp_test_results(test, passed, detail) values ('N10 marking all for A left B''s unread rows alone (B2 still unread = 1)', n = '1', n);

  -- direct API access and who may call what
  r := pg_temp.run_as(c1, 'authenticated', 'select * from public.member_notifications');
  insert into tdsp_test_results(test, passed, detail) values ('N11 no direct table read through the API', r like '42501:%', r);
  r := pg_temp.run_as(c1, 'authenticated', $q$insert into public.member_notifications (user_id, title) values ('00000000-0000-0000-0000-0000000000a1', 'self')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N12 a member cannot create a notification for themselves', r like '42501:%', r);
  r := pg_temp.run_as(c1, 'authenticated', $q$insert into public.member_notifications (user_id, title) values ('00000000-0000-0000-0000-0000000000a2', 'other')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N13 a member cannot create a notification for another member', r like '42501:%', r);
  r := pg_temp.run_as(c1, 'authenticated', $q$update public.member_notifications set title = 'x'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N14 a member cannot edit notifications directly', r like '42501:%', r);
  r := pg_temp.run_as(c1, 'authenticated', 'delete from public.member_notifications');
  insert into tdsp_test_results(test, passed, detail) values ('N15 a member cannot delete notifications directly', r like '42501:%', r);
  r := pg_temp.run_as('{}', 'anon', $q$select * from public.get_my_notifications('all', 5, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N16 a signed-out caller cannot read notifications', r like '42501:%', r);
  r := pg_temp.run_as('{}', 'anon', 'select public.get_my_notification_counts()');
  insert into tdsp_test_results(test, passed, detail) values ('N17 a signed-out caller cannot read counts', r like '42501:%', r);
  r := pg_temp.run_as(c6, 'authenticated', $q$select * from public.get_my_notifications('all', 5, 0)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('N18 an applicant without a membership is refused', r like '42501:not_a_member%', r);
  r := pg_temp.run_as(c5, 'authenticated', 'select public.get_my_notification_counts()');
  insert into tdsp_test_results(test, passed, detail) values ('N19 a suspended member is refused', r like '42501:not_a_member%', r);

  -- constraints (run as the editor role: these are data rules, not permissions)
  begin
    insert into public.member_notifications (user_id, title, link) values ('00000000-0000-0000-0000-0000000000a1', 't', 'https://example.org/x');
    r := 'inserted';
  exception when check_violation then r := 'check_violation'; end;
  insert into tdsp_test_results(test, passed, detail) values ('N20 an external URL is refused as a link', r = 'check_violation', r);
  begin
    insert into public.member_notifications (user_id, title, link) values ('00000000-0000-0000-0000-0000000000a1', 't', '//evil.example/x');
    r := 'inserted';
  exception when check_violation then r := 'check_violation'; end;
  insert into tdsp_test_results(test, passed, detail) values ('N21 a protocol-relative link is refused', r = 'check_violation', r);
  begin
    insert into public.member_notifications (user_id, title, category) values ('00000000-0000-0000-0000-0000000000a1', 't', 'invented');
    r := 'inserted';
  exception when check_violation then r := 'check_violation'; end;
  insert into tdsp_test_results(test, passed, detail) values ('N22 an unknown category is refused', r = 'check_violation', r);
  begin
    insert into public.member_notifications (user_id, title, link) values ('00000000-0000-0000-0000-0000000000a1', 'ok', '/member/membership');
    r := 'inserted';
  exception when check_violation then r := 'check_violation'; end;
  insert into tdsp_test_results(test, passed, detail) values ('N23 an internal route is accepted as a link', r = 'inserted', r);

  select count(*) filter (where not passed) into fails from tdsp_test_results;
  select case when fails = 0 then 'ALL ' || count(*) || ' PASSED' else 'FAILURES: ' || fails end into summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT %\n%', summary,
    (select string_agg(format('%s %s %s', case when passed then 'PASS' else 'FAIL' end, test, detail), E'\n' order by seq) from tdsp_test_results);
end $tdsp_test$;
