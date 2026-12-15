-- Behaviour tests for 0027_project_funding. Synthetic data only. ONE DO block that ends by raising TDSP_TEST_RESULT,
-- which rolls EVERYTHING back (including 0027 itself when the migration text is placed in front of this block for a dry run).
-- Run after the migration text in the SAME statement (dry run) or after 0027 is applied (then it changes nothing: it rolls back).
-- Covers: anonymous and member access, permission checks, independent verification, duplicate verification, pending/rejected/reversed
-- never counting, remaining never negative, paused/closed, draft projects, audit and append-only history, no donor data in the public function.
-- Assumes the editor role may `set local role` and that auth.uid() reads request.jwt.claims (as the earlier behaviour tests).

do $tdsp_test$
declare
  cr constant text := '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';  -- funding.manage only (records)
  cv constant text := '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';  -- funding.verify only (verifies)
  cb constant text := '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}';  -- both permissions
  ca constant text := '{"sub":"00000000-0000-0000-0000-0000000000f4","role":"authenticated"}';  -- ADMIN role, no funding permission
  cm constant text := '{"sub":"00000000-0000-0000-0000-0000000000f5","role":"authenticated"}';  -- ordinary signed-in user
  cn constant text := '{"role":"anon"}';
  mp0 int; pid uuid; pdraft uuid; pnone uuid; pay1 uuid; pay2 uuid; pay3 uuid; pay4 uuid; r text; n int; summary text; fails int;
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
  create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $f$
  begin insert into tdsp_test_results (test, passed, detail) values (p_name, coalesce(p_ok, false), p_detail); end $f$;

  select count(*) into mp0 from public.membership_payments;
  -- users (profiles come from the sign-up trigger); the permission check needs a verified profile
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
  select ('00000000-0000-0000-0000-0000000000' || u)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u || '@example.invalid', now(),
         jsonb_build_object('full_name', 'Test User ' || u, 'phone', '+2557123456' || right(u, 2), 'gender', 'female', 'region', 'R', 'district', 'D', 'ward', 'W')
  from unnest(array['f1','f2','f3','f4','f5']) as u;
  update public.profiles set email_verified_at = now() where id in (select id from auth.users where email like 'f_@example.invalid');
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000f4', 'admin');
  insert into public.staff_permissions (user_id, permission) values
    ('00000000-0000-0000-0000-0000000000f1', 'funding.manage'),
    ('00000000-0000-0000-0000-0000000000f2', 'funding.verify'),
    ('00000000-0000-0000-0000-0000000000f3', 'funding.manage'), ('00000000-0000-0000-0000-0000000000f3', 'funding.verify');

  -- three synthetic projects: published with a target to be set, DRAFT with a target, published without a target
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-funding-test', 'Mradi wa majaribio', 'Test project', 'Muhtasari', 'Summary', 'Maelezo', 'Description', 'ongoing', 'published', now(), true) returning id into pid;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, is_sample, funding_target_tzs)
    values ('zz-funding-draft', 'Rasimu', 'Draft', 'M', 'S', 'M', 'D', 'planned', 'draft', true, 500000) returning id into pdraft;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-funding-none', 'Bila lengo', 'No target', 'M', 'S', 'M', 'D', 'ongoing', 'published', now(), true) returning id into pnone;

  -- 1. catalogue and structure
  perform pg_temp.ck('both permission keys exist', (select count(*) from public.permissions where key in ('funding.manage', 'funding.verify')) = 2);
  perform pg_temp.ck('RLS is on for all three tables', (select count(*) from pg_class where relname in ('project_contributions', 'project_contribution_payments', 'project_contribution_payment_history') and relrowsecurity) = 3);
  perform pg_temp.ck('public function returns no donor or row data', (select count(*) from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name
    where r.routine_schema = 'public' and r.routine_name = 'get_project_funding' and p.parameter_mode = 'OUT' and p.parameter_name ilike '%donor%') = 0);

  -- 2. anonymous and ordinary users
  r := pg_temp.val_as(cn, 'anon', 'select count(*)::text from public.project_contributions');
  perform pg_temp.ck('anonymous cannot read contributions', r like '42501%', r);
  r := pg_temp.val_as(cn, 'anon', 'select count(*)::text from public.project_contribution_payments');
  perform pg_temp.ck('anonymous cannot read payments', r like '42501%', r);
  r := pg_temp.val_as(cn, 'anon', 'select count(*)::text from public.project_contribution_payment_history');
  perform pg_temp.ck('anonymous cannot read payment history', r like '42501%', r);
  r := pg_temp.val_as(cm, 'authenticated', 'select count(*)::text from public.project_contribution_payments');
  perform pg_temp.ck('an ordinary signed-in user reads zero payments (RLS)', r = '0', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_set_project_funding(%L, 1000, null, ''active'')', pid));
  perform pg_temp.ck('ordinary user cannot set funding', r like '42501%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_record_project_contribution(%L, ''X'', false, 1000, ''bank'', null, current_date)', pid));
  perform pg_temp.ck('ordinary user cannot record', r like '42501%', r);
  r := pg_temp.run_as(cm, 'authenticated', 'select * from public.staff_project_funding_overview()');
  perform pg_temp.ck('ordinary user cannot read the staff overview', r like '42501%', r);
  r := pg_temp.run_as(ca, 'authenticated', format('select public.staff_set_project_funding(%L, 1000, null, ''active'')', pid));
  perform pg_temp.ck('Admin ROLE without the permission cannot set funding', r like '42501%', r);
  r := pg_temp.run_as(cn, 'anon', format('select public.staff_set_project_funding(%L, 1000, null, ''active'')', pid));
  perform pg_temp.ck('anonymous cannot call a staff function', r like '42501%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('insert into public.project_contribution_payments (contribution_id, amount_tzs, payment_channel, received_on) values (gen_random_uuid(), 1, ''bank'', current_date)'));
  perform pg_temp.ck('staff cannot insert payments directly (no grant)', r like '42501%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('update public.projects set funding_target_tzs = 1 where id = %L', pid));
  perform pg_temp.ck('staff cannot write the target column directly', r like '42501%', r);

  -- 3. no target yet: nothing is public
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('a project without a target shows no figures', r = '0', r);

  -- 4. set the target
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_set_project_funding(%L, 1000000, current_date + 30, ''active'')', pid));
  perform pg_temp.ck('funding.manage sets target, deadline and state', r = 'ok', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_set_project_funding(%L, -5, null, ''active'')', pid));
  perform pg_temp.ck('negative target refused', r like '22023%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_set_project_funding(%L, 1000, null, ''nonsense'')', pid));
  perform pg_temp.ck('unknown state refused', r like '22023%', r);
  perform pg_temp.ck('target change is audited', exists (select 1 from public.audit_log where action = 'project.funding_set' and entity_id = pid));
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs || ''/'' || remaining_tzs || ''/'' || percent || ''/'' || funding_status from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('public sees target with 0 received', r = '0/1000000/0/open', r);

  -- 5. recording: pending counts for nothing
  r := pg_temp.val_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''Donor One'', false, 300000, ''bank'', ''REF1'', current_date)::text', pid));
  perform pg_temp.ck('funding.manage records a payment', r ~ '^[0-9a-f-]{36}$', r);
  pay1 := r::uuid;
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs::text from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('a pending payment does not count', r = '0', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, '' '', false, 1000, ''bank'', null, current_date)', pid));
  perform pg_temp.ck('blank donor name refused', r like '22023%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''X'', false, 0, ''bank'', null, current_date)', pid));
  perform pg_temp.ck('zero amount refused', r like '22023%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''X'', false, 10, ''bank'', null, current_date + 1)', pid));
  perform pg_temp.ck('future received date refused', r like '22023%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''X'', false, 10, ''cheque'', null, current_date)', pid));
  perform pg_temp.ck('unapproved channel refused (database check)', r like '23514%', r);
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''X'', false, 10, ''bank'', null, current_date)', pdraft));
  perform pg_temp.ck('a draft project cannot receive records', r like '22023%', r);

  -- 6. independent verification
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_decide_project_payment(%L, ''verified'', null)', pay1));
  perform pg_temp.ck('funding.manage alone cannot verify', r like '42501%', r);
  r := pg_temp.val_as(cb, 'authenticated', format('select public.staff_record_project_contribution(%L, ''Donor Two'', false, 200000, ''mobile_money'', ''REF2'', current_date)::text', pid));
  pay2 := r::uuid;
  r := pg_temp.run_as(cb, 'authenticated', format('select public.staff_decide_project_payment(%L, ''verified'', null)', pay2));
  perform pg_temp.ck('the person who recorded a payment cannot verify it', r like '42501%own_record%', r);
  r := pg_temp.run_as(cb, 'authenticated', format('select public.staff_decide_project_payment(%L, ''rejected'', ''x'')', pay2));
  perform pg_temp.ck('the person who recorded a payment cannot reject it', r like '42501%own_record%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''verified'', null)', pay1));
  perform pg_temp.ck('a different person with funding.verify verifies', r = 'ok', r);
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs || ''/'' || remaining_tzs || ''/'' || percent || ''/'' || contributions from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('only the verified amount counts (300000 of 1000000)', r = '300000/700000/30/1', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''verified'', null)', pay1));
  perform pg_temp.ck('a payment cannot be verified twice', r like '22023%bad_transition%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''rejected'', ''late'')', pay1));
  perform pg_temp.ck('a verified payment cannot be rejected', r like '22023%bad_transition%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''reversed'', null)', pay1));
  perform pg_temp.ck('a reversal needs a note', r like '22023%note_required%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''rejected'', null)', pay2));
  perform pg_temp.ck('a rejection needs a note', r like '22023%note_required%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''rejected'', ''receipt does not match'')', pay2));
  perform pg_temp.ck('a pending payment can be rejected with a note', r = 'ok', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''reversed'', ''wrong project'')', pay2));
  perform pg_temp.ck('a rejected payment cannot be reversed', r like '22023%bad_transition%', r);
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs::text from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('a rejected payment does not count', r = '300000', r);

  -- 7. reversal, over-funding, never negative
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''reversed'', ''banked in error'')', pay1));
  perform pg_temp.ck('a verified payment can be reversed with a note', r = 'ok', r);
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs::text from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('a reversed payment stops counting', r = '0', r);
  r := pg_temp.val_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''Donor Three'', false, 1200000, ''bank'', ''REF3'', current_date)::text', pid));
  pay3 := r::uuid;
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_decide_project_payment(%L, ''verified'', null)', pay3));
  perform pg_temp.ck('payment above the target verifies (never blocked)', r = 'ok', r);
  r := pg_temp.val_as(cn, 'anon', format('select received_tzs || ''/'' || remaining_tzs || ''/'' || percent || ''/'' || funding_status from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('over-funded: remaining 0, percent 100, funded, never negative', r = '1200000/0/100/funded', r);

  -- 8. paused and closed
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_set_project_funding(%L, 1000000, current_date + 30, ''paused'')', pid));
  perform pg_temp.ck('funding can be paused', r = 'ok', r);
  r := pg_temp.val_as(cn, 'anon', format('select funding_state from public.get_project_funding(%L)', pid));
  perform pg_temp.ck('paused project still shows progress and its state', r = 'paused', r);
  r := pg_temp.val_as(cr, 'authenticated', format('select public.staff_record_project_contribution(%L, ''Donor Four'', false, 50000, ''in_person'', null, current_date)::text', pid));
  perform pg_temp.ck('money can still be recorded while paused', r ~ '^[0-9a-f-]{36}$', r);
  pay4 := r::uuid;
  r := pg_temp.run_as(cr, 'authenticated', format('select public.staff_set_project_funding(%L, 1000000, current_date + 30, ''closed'')', pid));
  perform pg_temp.ck('funding can be closed', r = 'ok', r);

  -- 9. staff overview keeps pending and verified apart
  r := pg_temp.val_as(cv, 'authenticated', format('select verified_tzs || ''/'' || pending_tzs || ''/'' || remaining_tzs from public.staff_project_funding_overview() where project_id = %L', pid));
  perform pg_temp.ck('overview: verified and pending kept apart', r = '1200000/50000/0', r);
  r := pg_temp.val_as(cr, 'authenticated', 'select count(*)::text from public.project_contribution_payments');
  perform pg_temp.ck('a holder of funding.manage can read the payment rows (RLS)', r::int >= 4, r);
  r := pg_temp.val_as(cm, 'authenticated', 'select count(*)::text from public.project_contributions');
  perform pg_temp.ck('an ordinary user still reads zero contributions', r = '0', r);

  -- 10. draft and unpublished projects stay private
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_funding(%L)', pdraft));
  perform pg_temp.ck('a draft project with a target shows nothing publicly', r = '0', r);
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_funding(%L)', pnone));
  perform pg_temp.ck('a published project without a target shows nothing', r = '0', r);

  -- 11. history and audit
  select count(*) into n from public.project_contribution_payment_history where payment_id = pay1;
  perform pg_temp.ck('history recorded every step of a payment (recorded, verified, reversed)', n = 3, n::text);
  begin update public.project_contribution_payment_history set note = 'x' where payment_id = pay1; r := 'updated'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('history cannot be updated', r = '42501', r);
  begin delete from public.project_contribution_payment_history where payment_id = pay1; r := 'deleted'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('history cannot be deleted', r = '42501', r);
  begin truncate public.project_contribution_payment_history; r := 'truncated'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('history cannot be truncated', r = '42501', r);
  perform pg_temp.ck('verification and reversal are audited', (select count(*) from public.audit_log where action in ('project_payment.verified', 'project_payment.reversed', 'project_payment.rejected', 'project_payment.recorded') and entity_id = pid) >= 6);
  begin update public.project_contribution_payments set verification_status = 'verified', verified_by = recorded_by, verified_at = now() where id = pay4; r := 'updated'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('the database itself refuses verified_by = recorded_by', r = '23514', r);
  begin delete from public.projects where id = pid; r := 'deleted'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('a project with money records cannot be deleted', r = '23503', r);

  -- 12. nothing about membership was touched
  perform pg_temp.ck('membership payments untouched by funding rows', (select count(*) from public.membership_payments) = mp0);

  select count(*) filter (where not passed), string_agg(case when passed then 'PASS ' else 'FAIL ' end || test || coalesce(' [' || detail || ']', ''), E'\n' order by seq)
    into fails, summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT: % failed of %\n%', fails, (select count(*) from tdsp_test_results), summary;
end
$tdsp_test$;
