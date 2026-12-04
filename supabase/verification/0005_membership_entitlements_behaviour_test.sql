-- Behaviour tests for 0005_membership_entitlements. NOT YET RUN: 0005 is not applied.
-- Run ONLY after 0005 is applied, in the Dashboard SQL Editor (needs write access; NOT through the read-only MCP).
-- Synthetic data only. ONE DO block that ends by raising TDSP_TEST_RESULT, which rolls everything back.
-- Covers: tier access and inheritance, unapproved mappings grant nothing, self-approval refused, expired and
-- suspended members get nothing, Admin ROLE alone cannot decide/assign/configure, permission holders can, every
-- sensitive change is audited, a member cannot change their own category, nobody can read other members' access.
-- Assumes (confirm on first run): the editor role may `set local role`; auth.uid() reads request.jwt.claims.

do $tdsp_test$
declare
  c1 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';  -- Kawaida member
  c2 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';  -- Hai member
  c3 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';  -- Premium member
  c4 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';  -- expired member
  c5 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';  -- suspended member
  c6 constant text := '{"sub":"00000000-0000-0000-0000-0000000000a6","role":"authenticated"}';  -- applicant, no membership
  cd constant text := '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';  -- ADMIN role, no permission
  pc constant text := '{"sub":"00000000-0000-0000-0000-0000000000c5","role":"authenticated"}';  -- membership.category.assign + status.manage
  pe constant text := '{"sub":"00000000-0000-0000-0000-0000000000c6","role":"authenticated"}';  -- entitlements.configure + approve
  pv constant text := '{"sub":"00000000-0000-0000-0000-0000000000c7","role":"authenticated"}';  -- entitlements.approve only
  r text; n text; summary text; fails int; mid2 uuid; mid3 uuid;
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

  -- users (profiles come from the sign-up trigger) and one application + membership per member
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
  select ('00000000-0000-0000-0000-0000000000' || u)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u || '@example.invalid', now(),
         jsonb_build_object('full_name', 'Test User ' || u, 'phone', '+2557123456' || right(u, 2), 'gender', 'female', 'region', 'R', 'district', 'D', 'ward', 'W')
  from unnest(array['a1','a2','a3','a4','a5','a6','c3','c5','c6','c7']) as u;
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c3', 'admin');
  insert into public.membership_applications (reference, user_id, full_name, gender, phone, email, auth_method, region, district, ward, applicant_type, is_adult, status, reviewed_at)
  select 'APP-TEST-' || u, ('00000000-0000-0000-0000-0000000000' || u)::uuid, 'Test User ' || u, 'female', '+255712345678', u || '@example.invalid', 'email', 'R', 'D', 'W', 'farmer', true, 'approved', now()
  from unnest(array['a1','a2','a3','a4','a5']) as u;
  insert into public.memberships (member_number, application_id, user_id, approved_by, category, status, valid_from, valid_until)
  select 'TDSP/' || lpad(row_number() over ()::text, 4, '0') || '/2026', a.id, a.user_id, '00000000-0000-0000-0000-0000000000c3',
         (array['kawaida','hai','premium','hai','hai'])[row_number() over (order by a.reference)],
         (array['active','active','active','active','suspended'])[row_number() over (order by a.reference)], current_date - 30,
         (array[null, null, null, current_date - 1, null])[row_number() over (order by a.reference)]::date
  from public.membership_applications a where a.reference like 'APP-TEST-%';
  select id into mid2 from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a2';
  select id into mid3 from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a3';
  insert into public.staff_permissions (user_id, permission) values
    ('00000000-0000-0000-0000-0000000000c5', 'membership.category.assign'), ('00000000-0000-0000-0000-0000000000c5', 'membership.status.manage'),
    ('00000000-0000-0000-0000-0000000000c6', 'entitlements.configure'), ('00000000-0000-0000-0000-0000000000c6', 'entitlements.approve'),
    ('00000000-0000-0000-0000-0000000000c7', 'entitlements.approve');

  -- state
  r := pg_temp.run_as('{}', 'anon', 'select public.get_my_member_access()');
  insert into tdsp_test_results(test, passed, detail) values ('E1 anon cannot read member access', r like '42501:%', r);
  n := pg_temp.val_as(c6, 'authenticated', $q$select public.get_my_member_access() ->> 'status'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E2 an applicant without membership is "none" (no dashboard)', n = 'none', n);
  n := pg_temp.val_as(c4, 'authenticated', $q$select public.get_my_member_access() ->> 'status'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E3 an active membership past valid_until reads as "expired"', n = 'expired', n);
  n := pg_temp.val_as(c5, 'authenticated', $q$select public.get_my_member_access() ->> 'status'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E4 a suspended member reads as "suspended"', n = 'suspended', n);
  n := pg_temp.val_as(c2, 'authenticated', $q$select jsonb_array_length(public.get_my_member_access() -> 'entitlements')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E5 with nothing approved, an active member holds only member.profile (1)', n = '1', n);
  n := pg_temp.val_as(c4, 'authenticated', $q$select public.check_my_entitlement('member.profile')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E6 an expired member gets no entitlement, not even the profile', n = 'false', n);

  -- configuration: role is not permission; proposal is not approval; self-approval refused
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.admin_propose_category_entitlement('hai', 'member.training.general', 'unlimited', null, null, null, null)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E7 the ADMIN role alone cannot configure entitlements', r like '42501:forbidden%', r);
  r := pg_temp.run_as(pe, 'authenticated', $q$select public.admin_propose_category_entitlement('hai', 'member.training.general', 'unlimited', null, null, null, null)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E8 a configure-permission holder can propose a mapping', r = 'ok', r);
  n := pg_temp.val_as(c2, 'authenticated', $q$select public.check_my_entitlement('member.training.general')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E9 an UNAPPROVED mapping grants nothing', n = 'false', n);
  r := pg_temp.run_as(pe, 'authenticated', $q$select public.admin_approve_category_entitlement('hai', 'member.training.general', 'Minutes ref TEST')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E10 the proposer cannot approve their own mapping', r like '42501:self_approval%', r);
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.admin_approve_category_entitlement('hai', 'member.training.general', 'x')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E11 the ADMIN role alone cannot approve', r like '42501:forbidden%', r);
  r := pg_temp.run_as(pv, 'authenticated', $q$select public.admin_approve_category_entitlement('hai', 'member.training.general', '')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E12 approval needs a TDSP reference', r like '22023:reference_required%', r);
  r := pg_temp.run_as(pv, 'authenticated', $q$select public.admin_approve_category_entitlement('hai', 'member.training.general', 'Minutes ref TEST')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E13 a different approver can approve', r = 'ok', r);

  -- tiers and inheritance
  n := pg_temp.val_as(c2, 'authenticated', $q$select public.check_my_entitlement('member.training.general')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E14 Hai gets the approved Hai entitlement', n = 'true', n);
  n := pg_temp.val_as(c3, 'authenticated', $q$select public.check_my_entitlement('member.training.general')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E15 Premium inherits it (higher includes lower)', n = 'true', n);
  n := pg_temp.val_as(c1, 'authenticated', $q$select public.check_my_entitlement('member.training.general')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E16 Kawaida does NOT get a Hai entitlement (lower never gets higher)', n = 'false', n);
  n := pg_temp.val_as(c5, 'authenticated', $q$select public.check_my_entitlement('member.training.general')::text$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E17 a suspended Hai member gets nothing', n = 'false', n);
  perform pg_temp.run_as(pe, 'authenticated', $q$select public.admin_propose_category_entitlement('premium', 'member.training.general', 'limited', 5, 'month', null, null)$q$);
  perform pg_temp.run_as(pv, 'authenticated', $q$select public.admin_approve_category_entitlement('premium', 'member.training.general', 'Minutes ref TEST 2')$q$);
  n := pg_temp.val_as(c3, 'authenticated', $q$select (public.get_my_member_access() -> 'entitlements' -> 1 ->> 'access') || '|' || (public.get_my_member_access() -> 'entitlements' -> 1 ->> 'usage_limit')$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E18 the most specific row wins (Premium row overrides the inherited Hai row)', n = 'limited|5', n);
  r := pg_temp.run_as(pe, 'authenticated', $q$select public.admin_propose_category_entitlement('hai', 'member.training.general', 'limited', null, null, null, null)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E19 "limited" without a limit/period is a valid configuration only if the check allows it (limit may be null)', r = 'ok' or r like '23514:%', r);

  -- administrative changes: explicit permission, reason, audit, not your own
  r := pg_temp.run_as(cd, 'authenticated', format($q$select public.admin_set_membership_category(%L, 'premium', 'x')$q$, mid2));
  insert into tdsp_test_results(test, passed, detail) values ('E20 the ADMIN role alone cannot change a category', r like '42501:forbidden%', r);
  r := pg_temp.run_as(pc, 'authenticated', format($q$select public.admin_set_membership_category(%L, 'premium', '')$q$, mid2));
  insert into tdsp_test_results(test, passed, detail) values ('E21 a reason is required', r like '22023:reason_required%', r);
  r := pg_temp.run_as(pc, 'authenticated', format($q$select public.admin_set_membership_category(%L, 'platinum', 'x')$q$, mid2));
  insert into tdsp_test_results(test, passed, detail) values ('E22 only the three categories are accepted', r like '22023:invalid_category%', r);
  r := pg_temp.run_as(pc, 'authenticated', format($q$select public.admin_set_membership_category(%L, 'premium', 'Upgrade approved, TEST')$q$, mid2));
  insert into tdsp_test_results(test, passed, detail) values ('E23 a permission holder can change a category', r = 'ok', r);
  select count(*)::text into n from public.audit_log where action = 'membership.category_set' and entity_id = mid2 and details ->> 'to' = 'premium' and details ->> 'from' = 'hai';
  insert into tdsp_test_results(test, passed, detail) values ('E24 the change is audited with from/to/reason', n = '1', n);
  r := pg_temp.run_as(c2, 'authenticated', format($q$select public.admin_set_membership_category(%L, 'premium', 'self')$q$, mid2));
  insert into tdsp_test_results(test, passed, detail) values ('E25 a member cannot upgrade themselves', r like '42501:forbidden%', r);
  r := pg_temp.run_as(pc, 'authenticated', format($q$select public.admin_set_membership_status(%L, 'suspended', 'TEST suspension')$q$, mid3));
  insert into tdsp_test_results(test, passed, detail) values ('E26 a status-manage holder can suspend', r = 'ok', r);
  n := pg_temp.val_as(c3, 'authenticated', $q$select public.get_my_member_access() ->> 'status'$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E27 the suspended member immediately loses access', n = 'suspended', n);

  -- admission needs its own permission
  r := pg_temp.run_as(cd, 'authenticated', $q$select public.review_membership_application('00000000-0000-0000-0000-000000000000', 'rejected', 'x', null)$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E28 the ADMIN role alone can no longer decide an application', r like '42501:not_authorised%', r);
  r := pg_temp.run_as(c6, 'authenticated', $q$select * from public.entitlements$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E29 nobody reads the configuration tables through the API', r like '42501:%', r);
  r := pg_temp.run_as(c6, 'authenticated', $q$select public.get_approved_entitlement_matrix()$q$);
  insert into tdsp_test_results(test, passed, detail) values ('E30 a non-member cannot read the approved matrix', r like '42501:not_a_member%', r);

  select count(*) filter (where not passed) into fails from tdsp_test_results;
  select case when fails = 0 then 'ALL ' || count(*) || ' PASSED' else 'FAILURES: ' || fails end into summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT %\n%', summary,
    (select string_agg(format('%s %s %s', case when passed then 'PASS' else 'FAIL' end, test, detail), E'\n' order by seq) from tdsp_test_results);
end $tdsp_test$;
