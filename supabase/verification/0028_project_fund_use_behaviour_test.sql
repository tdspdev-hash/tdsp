-- Behaviour tests for 0028_project_fund_use. Synthetic data only. ONE DO block that ends by raising TDSP_TEST_RESULT,
-- which rolls EVERYTHING back (including 0028 itself when the migration text is placed in front of this block for a dry run).
-- Needs 0027 to be present. Covers: permissions, the cap (lines never exceed VERIFIED money), the lock while public, publishing by a
-- second person, public visibility only when published AND completed AND statement published, no creator data in the public function, audit.

do $tdsp_test$
declare
  cm constant text := '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';  -- funding.manage only
  cv constant text := '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';  -- funding.verify only
  cb constant text := '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';  -- both permissions
  ca constant text := '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';  -- ADMIN role, no funding permission
  co constant text := '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';  -- ordinary signed-in user
  cn constant text := '{"role":"anon"}';
  pc uuid; pc2 uuid; pc3 uuid; pa uuid; pd uuid; pay uuid; l1 uuid; l2 uuid; lb uuid; r text; n int; summary text; fails int;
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
  -- records a payment as the manager and verifies it as the verifier: verified money for a project
  create function pg_temp.fund(p_project uuid, p_amount bigint) returns void language plpgsql as $f$
  declare v_pay text;
  begin
    v_pay := pg_temp.val_as('{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', 'authenticated',
      format('select public.staff_record_project_contribution(%L, ''Synthetic donor'', false, %s, ''bank'', null, current_date)::text', p_project, p_amount));
    perform pg_temp.run_as('{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', 'authenticated',
      format('select public.staff_decide_project_payment(%L, ''verified'', null)', v_pay));
  end $f$;

  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
  select ('00000000-0000-0000-0000-0000000000' || u)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u || '@example.invalid', now(),
         jsonb_build_object('full_name', 'Test User ' || u, 'phone', '+2557123456' || right(u, 2), 'gender', 'female', 'region', 'R', 'district', 'D', 'ward', 'W')
  from unnest(array['b1','b2','b3','b4','b5']) as u;
  update public.profiles set email_verified_at = now() where id in (select id from auth.users where email like 'b_@example.invalid');
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000b4', 'admin');
  insert into public.staff_permissions (user_id, permission) values
    ('00000000-0000-0000-0000-0000000000b1', 'funding.manage'),
    ('00000000-0000-0000-0000-0000000000b2', 'funding.verify'),
    ('00000000-0000-0000-0000-0000000000b3', 'funding.manage'), ('00000000-0000-0000-0000-0000000000b3', 'funding.verify');

  -- projects: pc completed (the main one), pc2 completed (own-record test), pc3 completed with no lines, pa ongoing, pd draft
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-use-completed', 'Imekamilika', 'Completed', 'M', 'S', 'M', 'D', 'completed', 'published', now(), true) returning id into pc;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-use-completed-2', 'Imekamilika 2', 'Completed 2', 'M', 'S', 'M', 'D', 'completed', 'published', now(), true) returning id into pc2;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-use-completed-3', 'Imekamilika 3', 'Completed 3', 'M', 'S', 'M', 'D', 'completed', 'published', now(), true) returning id into pc3;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, published_at, is_sample)
    values ('zz-use-ongoing', 'Inaendelea', 'Ongoing', 'M', 'S', 'M', 'D', 'ongoing', 'published', now(), true) returning id into pa;
  insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, status, publication_status, is_sample)
    values ('zz-use-draft', 'Rasimu', 'Draft', 'M', 'S', 'M', 'D', 'completed', 'draft', true) returning id into pd;
  perform pg_temp.fund(pc, 500000);
  perform pg_temp.fund(pc2, 400000);
  perform pg_temp.fund(pa, 100000);

  -- 1. structure
  perform pg_temp.ck('the two new project columns exist', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name in ('fund_use_published_at', 'fund_use_published_by')) = 2);
  perform pg_temp.ck('RLS is on for project_fund_uses', (select relrowsecurity from pg_class where relname = 'project_fund_uses'));
  perform pg_temp.ck('the public function returns no creator or donor columns', (select count(*) from information_schema.parameters p join information_schema.routines r on r.specific_name = p.specific_name
    where r.routine_schema = 'public' and r.routine_name = 'get_project_fund_uses' and p.parameter_mode = 'OUT' and (p.parameter_name ilike '%created%' or p.parameter_name ilike '%donor%')) = 0);

  -- 2. who may do what
  r := pg_temp.val_as(cn, 'anon', 'select count(*)::text from public.project_fund_uses');
  perform pg_temp.ck('anonymous cannot read the table', r like '42501%', r);
  r := pg_temp.val_as(co, 'authenticated', 'select count(*)::text from public.project_fund_uses');
  perform pg_temp.ck('an ordinary signed-in user reads zero rows (RLS)', r = '0', r);
  r := pg_temp.run_as(cn, 'anon', format('select public.staff_upsert_project_fund_use(null, %L, ''a'', ''a'', 1000, 0)', pc));
  perform pg_temp.ck('anonymous cannot call a staff function', r like '42501%', r);
  r := pg_temp.run_as(co, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''a'', ''a'', 1000, 0)', pc));
  perform pg_temp.ck('ordinary user cannot add a line', r like '42501%', r);
  r := pg_temp.run_as(ca, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''a'', ''a'', 1000, 0)', pc));
  perform pg_temp.ck('Admin ROLE without the permission cannot add a line', r like '42501%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''a'', ''a'', 1000, 0)', pc));
  perform pg_temp.ck('funding.verify alone cannot add a line', r like '42501%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('insert into public.project_fund_uses (project_id, description_sw, description_en, amount_tzs) values (%L, ''a'', ''a'', 1)', pc));
  perform pg_temp.ck('staff cannot insert lines directly (no grant)', r like '42501%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('update public.projects set fund_use_published_at = now() where id = %L', pc));
  perform pg_temp.ck('staff cannot write the publication column directly', r like '42501%', r);
  r := pg_temp.val_as(cm, 'authenticated', 'select count(*)::text from public.project_fund_uses');
  perform pg_temp.ck('a funding.manage holder can read the lines', r ~ '^[0-9]+$', r);

  -- 3. adding lines and the cap (verified money for pc is 500000)
  r := pg_temp.val_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''Mbegu'', ''Seeds'', 200000, 1)::text', pc));
  perform pg_temp.ck('manager adds a line within the verified total', r ~ '^[0-9a-f-]{36}$', r);
  l1 := r::uuid;
  r := pg_temp.val_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''Mafunzo'', ''Training'', 300000, 2)::text', pc));
  perform pg_temp.ck('a second line may bring the total to exactly the verified money', r ~ '^[0-9a-f-]{36}$', r);
  l2 := r::uuid;
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''Zaidi'', ''More'', 1, 3)', pc));
  perform pg_temp.ck('one shilling more than collected is refused', r like '22023%exceeds_collected%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(%L, %L, ''Mbegu'', ''Seeds'', 200001, 1)', l1, pc));
  perform pg_temp.ck('editing a line above the cap is refused', r like '22023%exceeds_collected%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(%L, %L, ''Mbegu bora'', ''Better seeds'', 150000, 1)', l1, pc));
  perform pg_temp.ck('editing a line within the cap works', r = 'ok', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''  '', ''x'', 10, 0)', pc));
  perform pg_temp.ck('a blank description is refused', r like '22023%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''x'', ''x'', 0, 0)', pc));
  perform pg_temp.ck('a zero amount is refused', r like '22023%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''x'', ''x'', 10, 0)', pd));
  perform pg_temp.ck('a draft project cannot have lines', r like '22023%project_not_found%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(%L, %L, ''x'', ''x'', 10, 0)', l1, pc2));
  perform pg_temp.ck('a line cannot be edited through another project', r like 'P0002%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''x'', ''x'', 200000, 0)', pc3));
  perform pg_temp.ck('a project with no verified money cannot have lines', r like '22023%exceeds_collected%', r);

  -- 4. nothing is public until it is published
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_fund_uses(%L)', pc));
  perform pg_temp.ck('unpublished lines are not public', r = '0', r);

  -- 5. publishing: a second person, a completed project, at least one line
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc));
  perform pg_temp.ck('funding.manage alone cannot publish', r like '42501%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc3));
  perform pg_temp.ck('a statement with no lines cannot be published', r like '22023%no_lines%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pa));
  perform pg_temp.ck('an ongoing project cannot publish a statement', r like '22023%project_not_completed%', r);
  -- own record: the person with BOTH permissions writes a line on pc2 and cannot then publish it
  r := pg_temp.val_as(cb, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''Usafiri'', ''Transport'', 100000, 1)::text', pc2));
  perform pg_temp.ck('a person with both permissions can write a line', r ~ '^[0-9a-f-]{36}$', r);
  lb := r::uuid;
  r := pg_temp.run_as(cb, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc2));
  perform pg_temp.ck('the author of a line cannot publish the statement', r like '42501%own_record%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc2));
  perform pg_temp.ck('a different person publishes it', r = 'ok', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc));
  perform pg_temp.ck('the verifier publishes the main statement', r = 'ok', r);

  -- 6. public view
  select count(*) into n from public.get_project_fund_uses(pc);
  perform pg_temp.ck('public sees the two published lines', n = 2, n::text);
  r := pg_temp.val_as(cn, 'anon', format('select sum(amount_tzs)::text from public.get_project_fund_uses(%L)', pc));
  perform pg_temp.ck('anonymous reads the published statement (450000 after the edit)', r = '450000', r);
  r := pg_temp.val_as(cn, 'anon', 'select count(distinct project_id)::text from public.get_project_fund_uses()');
  perform pg_temp.ck('the list form returns every published statement (two projects)', r = '2', r);
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_fund_uses(%L)', pa));
  perform pg_temp.ck('an unpublished project shows nothing', r = '0', r);
  r := pg_temp.val_as(cn, 'anon', 'select count(*)::text from public.project_fund_uses');
  perform pg_temp.ck('anonymous still cannot read the table', r like '42501%', r);

  -- 7. lock while public
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(%L, %L, ''x'', ''x'', 10, 1)', l1, pc));
  perform pg_temp.ck('a public statement cannot be edited', r like '55006%published_locked%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_upsert_project_fund_use(null, %L, ''x'', ''x'', 10, 1)', pc));
  perform pg_temp.ck('a public statement cannot get a new line', r like '55006%published_locked%', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_delete_project_fund_use(%L)', l1));
  perform pg_temp.ck('a public statement cannot lose a line', r like '55006%published_locked%', r);

  -- 8. unpublish, correct, republish
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_publish_project_fund_use(%L, false)', pc));
  perform pg_temp.ck('funding.manage alone cannot unpublish', r like '42501%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, false)', pc));
  perform pg_temp.ck('the verifier unpublishes', r = 'ok', r);
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_fund_uses(%L)', pc));
  perform pg_temp.ck('after unpublishing the statement is no longer public', r = '0', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_delete_project_fund_use(%L)', l2));
  perform pg_temp.ck('after unpublishing a line can be deleted', r = 'ok', r);
  r := pg_temp.run_as(cm, 'authenticated', format('select public.staff_delete_project_fund_use(%L)', l2));
  perform pg_temp.ck('deleting a missing line reports not found', r like 'P0002%', r);
  r := pg_temp.run_as(cv, 'authenticated', format('select public.staff_publish_project_fund_use(%L, true)', pc));
  perform pg_temp.ck('and the verifier can republish', r = 'ok', r);

  -- 9. a project that stops being completed or published hides the statement at once
  update public.projects set status = 'ongoing' where id = pc;
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_fund_uses(%L)', pc));
  perform pg_temp.ck('if the project is no longer completed the statement is hidden', r = '0', r);
  update public.projects set status = 'completed', publication_status = 'archived' where id = pc;
  r := pg_temp.val_as(cn, 'anon', format('select count(*)::text from public.get_project_fund_uses(%L)', pc));
  perform pg_temp.ck('if the project is no longer published the statement is hidden', r = '0', r);

  -- 10. audit and untouched data
  perform pg_temp.ck('adding, editing, deleting, publishing and unpublishing are audited', (select count(distinct action) from public.audit_log
    where action in ('project.fund_use_added', 'project.fund_use_edited', 'project.fund_use_deleted', 'project.fund_use_published', 'project.fund_use_unpublished')) = 5);
  begin delete from public.projects where id = pc2; r := 'deleted'; exception when others then r := sqlstate; end;
  perform pg_temp.ck('a project with lines cannot be deleted', r = '23503', r);

  select count(*) filter (where not passed), string_agg(case when passed then 'PASS ' else 'FAIL ' end || test || coalesce(' [' || detail || ']', ''), E'\n' order by seq)
    into fails, summary from tdsp_test_results;
  raise exception E'TDSP_TEST_RESULT: % failed of %\n%', fails, (select count(*) from tdsp_test_results), summary;
end
$tdsp_test$;
