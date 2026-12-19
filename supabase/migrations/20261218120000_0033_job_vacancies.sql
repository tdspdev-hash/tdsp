-- 0033_job_vacancies (VERSION 3) -- PROPOSED, NOT APPLIED. Written for review only. Nothing here has been executed on DEV or PROD.
-- v3 changes (review of 18 Dec 2026): (1) editing a PUBLISHED vacancy now needs jobs.publish; staff with only jobs.edit cannot change live content;
-- (2) a published vacancy can be withdrawn to draft (jobs.close) so it can be corrected and then re-published (jobs.publish);
-- (3) closing-date rule applies only while a vacancy is draft or published; closed vacancies keep their historic date;
-- (4) an employer is deactivated only when it has no OPEN published vacancy, and editing an employer with a live vacancy needs jobs.publish;
-- (5) the staff list flags published-but-expired vacancies (is_expired); (6) permission matrix and dependency list added below.
--
-- PERMISSION MATRIX (all keys already exist in 0008b; administrators already hold them)
--   action                                   needs
--   see the module / list / history          any one of jobs.view, jobs.create, jobs.edit, jobs.publish, jobs.close
--   create employer, create vacancy (draft)  jobs.create
--   edit employer / draft / closed vacancy   jobs.edit
--   edit a PUBLISHED vacancy or an employer that has an open published vacancy      jobs.publish
--   deactivate / reactivate employer         jobs.edit
--   draft -> published, closed -> published  jobs.publish
--   published -> closed, published -> draft (withdraw), draft/closed -> archived     jobs.close
-- Change request: TDSP-CR-2026-002 (Ajira vacancies managed by staff). Phase 2 roadmap, not part of the TSh 350,000 Phase 1 scope.
-- Applicant tracking is EXCLUDED (it would store applicants' personal data; it needs its own change request). The Applications tab says so.
--
-- Depends on: 0001 (private.log_audit, private.touch_updated_at, audit_log, profiles), 0003 (private.has_permission),
--             0008b (permissions catalogue: jobs.view / jobs.create / jobs.edit / jobs.publish / jobs.close already exist; administrators already hold them).
-- Does NOT depend on 0034. Additive only: two new tables and eleven new functions. Nothing existing is changed, replaced or dropped.
-- No new permission keys: the five existing jobs.* keys cover viewing, creating, editing, publishing and closing, so publishing stays separate from editing.
--
-- Security model (same as funding and documents): RLS ON, NO policies, NO grants on either table. Only the functions below touch them,
-- and each one checks its own permission first. The public can read ONLY published, still-open vacancies, and only public-safe columns:
-- employer contact details, internal staff names and history are never returned publicly.
-- Every create, edit and status change is written to audit_log (append-only, 0001) and can be read back through staff_job_history().

-- ============================================================================
-- 1. job_employers: who is hiring. Staff-only table (the public sees only the name and description of the employer of a published vacancy).
-- ============================================================================
create table public.job_employers (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(btrim(name)) between 1 and 160),
  org_type         text not null default 'other' check (org_type in ('cooperative','company','ngo','government','farmer_group','training_institution','other')),
  description_sw   text check (char_length(description_sw) <= 1000),
  description_en   text check (char_length(description_en) <= 1000),
  region           text check (char_length(region) <= 80),
  location         text check (char_length(location) <= 200),
  contact_name     text check (char_length(contact_name) <= 120),    -- STAFF ONLY: never returned by any public function
  contact_email    text check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 200),   -- STAFF ONLY
  contact_phone    text check (contact_phone ~ '^\+?[0-9 ]{7,20}$'),                                                 -- STAFF ONLY
  website          text check (website ~ '^https://[^\s]+$' and char_length(website) <= 300),
  status           text not null default 'active' check (status in ('active', 'inactive')),
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.job_employers is 'Employers behind Ajira vacancies. Written only through staff functions. Contact columns are staff-only. An employer is deactivated, never deleted (history).';
create unique index job_employers_name_uq on public.job_employers (lower(btrim(name)));      -- no duplicate employers differing only by case or spaces
create index job_employers_status_idx on public.job_employers (status);
create trigger job_employers_touch before update on public.job_employers for each row execute function private.touch_updated_at();

-- ============================================================================
-- 2. job_vacancies: one row per vacancy. employer_id is a REAL relationship (on delete restrict: an employer with vacancies cannot be removed).
-- ============================================================================
create table public.job_vacancies (
  id               uuid primary key default gen_random_uuid(),
  employer_id      uuid not null references public.job_employers (id) on delete restrict,
  category         text not null check (category in ('agribusiness','livestock','fisheries','processing','sales','admin','ict','engineering','education','community')),   -- matches lib/jobs/config.ts
  job_type         text not null check (job_type in ('fulltime','parttime','contract','temporary','internship','volunteer')),
  level            text not null check (level in ('entry','junior','mid','senior')),
  region           text not null check (char_length(region) between 1 and 80),
  district         text check (char_length(district) <= 100),
  title_sw         text not null check (char_length(title_sw) between 1 and 160),
  title_en         text not null check (char_length(title_en) between 1 and 160),
  summary_sw       text not null check (char_length(summary_sw) between 1 and 400),
  summary_en       text not null check (char_length(summary_en) between 1 and 400),
  description_sw   text check (char_length(description_sw) <= 5000),     -- full job description
  description_en   text check (char_length(description_en) <= 5000),
  duties_sw        text check (char_length(duties_sw) <= 3000),          -- responsibilities, one per line
  duties_en        text check (char_length(duties_en) <= 3000),
  requirements_sw  text check (char_length(requirements_sw) <= 3000),    -- qualifications, one per line
  requirements_en  text check (char_length(requirements_en) <= 3000),
  skills           text check (char_length(skills) <= 500),              -- comma-separated, language-neutral
  languages        text check (char_length(languages) <= 200),           -- languages required, free text
  openings         integer not null default 1 check (openings between 1 and 999),
  salary           text check (char_length(salary) <= 120),              -- disclosed text or null; never guessed
  instructions_sw  text check (char_length(instructions_sw) <= 1500),    -- how to apply
  instructions_en  text check (char_length(instructions_en) <= 1500),
  apply_url        text check (apply_url ~ '^https://[^\s]+$' and char_length(apply_url) <= 500),   -- verified external link only
  closes_on        date not null,
  status           text not null default 'draft' check (status in ('draft','published','closed','archived')),
  published_at     timestamptz,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
comment on table public.job_vacancies is 'Ajira vacancies. Written only through staff functions. Public reads only published, open rows through get_published_vacancies().';
create index job_vacancies_status_idx   on public.job_vacancies (status, closes_on);
create index job_vacancies_employer_idx on public.job_vacancies (employer_id);
create index job_vacancies_created_idx  on public.job_vacancies (created_at desc);
create trigger job_vacancies_touch before update on public.job_vacancies for each row execute function private.touch_updated_at();

alter table public.job_employers enable row level security;
alter table public.job_vacancies enable row level security;
revoke all on public.job_employers, public.job_vacancies from public, anon, authenticated;     -- no policies: closed to the API on purpose

-- Shared guard: any jobs permission lets a person SEE the module (a person who can edit must also be able to read).
create function private.can_see_jobs() returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_permission('jobs.view') or private.has_permission('jobs.create') or private.has_permission('jobs.edit')
      or private.has_permission('jobs.publish') or private.has_permission('jobs.close')
$$;
revoke all on function private.can_see_jobs() from public, anon, authenticated;

-- ============================================================================
-- 3. Employer functions. Create = jobs.create, edit and (de)activate = jobs.edit. An employer with an OPEN published vacancy cannot be deactivated,
--    and editing it needs jobs.publish (its name and description are public). Employer contact data is returned to staff only.
-- ============================================================================
create function public.staff_list_job_employers()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_jobs() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) - 'created_by' || jsonb_build_object(
      'vacancies_total', (select count(*) from public.job_vacancies v where v.employer_id = e.id),
      'vacancies_published', (select count(*) from public.job_vacancies v where v.employer_id = e.id and v.status = 'published')) order by lower(e.name))
    from public.job_employers e), '[]'::jsonb);
end $$;

create function public.staff_save_job_employer(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null and not private.has_permission('jobs.create') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is not null and not private.has_permission('jobs.edit') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.job_employers (name, org_type, description_sw, description_en, region, location, contact_name, contact_email, contact_phone, website, created_by)
      values (btrim(p_data->>'name'), coalesce(nullif(p_data->>'org_type', ''), 'other'), nullif(btrim(p_data->>'description_sw'), ''), nullif(btrim(p_data->>'description_en'), ''),
              nullif(btrim(p_data->>'region'), ''), nullif(btrim(p_data->>'location'), ''), nullif(btrim(p_data->>'contact_name'), ''), nullif(btrim(p_data->>'contact_email'), ''),
              nullif(btrim(p_data->>'contact_phone'), ''), nullif(btrim(p_data->>'website'), ''), auth.uid())
      returning id into v_id;
    perform private.log_audit('job_employer.created', 'job_employer', v_id, jsonb_build_object('name', left(p_data->>'name', 160)));
  else
    -- An employer's name and description are shown on its live vacancies, so changing them is a publishing act.
    if exists (select 1 from public.job_vacancies where employer_id = p_id and status = 'published' and closes_on >= current_date) and not private.has_permission('jobs.publish') then
      raise exception 'employer_live_edit_needs_publish' using errcode = '42501'; end if;
    update public.job_employers set name = btrim(p_data->>'name'), org_type = coalesce(nullif(p_data->>'org_type', ''), 'other'),
        description_sw = nullif(btrim(p_data->>'description_sw'), ''), description_en = nullif(btrim(p_data->>'description_en'), ''),
        region = nullif(btrim(p_data->>'region'), ''), location = nullif(btrim(p_data->>'location'), ''), contact_name = nullif(btrim(p_data->>'contact_name'), ''),
        contact_email = nullif(btrim(p_data->>'contact_email'), ''), contact_phone = nullif(btrim(p_data->>'contact_phone'), ''), website = nullif(btrim(p_data->>'website'), '')
      where id = p_id;
    if not found then raise exception 'employer_not_found' using errcode = '22023'; end if;
    v_id := p_id;
    perform private.log_audit('job_employer.edited', 'job_employer', v_id, jsonb_build_object('name', left(p_data->>'name', 160)));
  end if;
  return v_id;
end $$;

create function public.staff_set_job_employer_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('jobs.edit') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('active', 'inactive') then raise exception 'bad_status' using errcode = '22023'; end if;
  if p_status = 'inactive' and exists (select 1 from public.job_vacancies where employer_id = p_id and status = 'published' and closes_on >= current_date) then
    raise exception 'employer_has_published_vacancies' using errcode = '22023'; end if;
  update public.job_employers set status = p_status where id = p_id;
  if not found then raise exception 'employer_not_found' using errcode = '22023'; end if;
  perform private.log_audit('job_employer.' || p_status, 'job_employer', p_id, '{}'::jsonb);
end $$;

-- ============================================================================
-- 4. Vacancy functions
-- ============================================================================
-- Public read: published and not past the closing date, of an ACTIVE employer. Public-safe columns only; the employer's contact data is never included.
create function public.get_published_vacancies()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', v.id, 'category', v.category, 'job_type', v.job_type, 'level', v.level, 'region', v.region, 'district', v.district,
      'title_sw', v.title_sw, 'title_en', v.title_en, 'employer_name', e.name, 'employer_info_sw', e.description_sw, 'employer_info_en', e.description_en,
      'summary_sw', v.summary_sw, 'summary_en', v.summary_en, 'description_sw', v.description_sw, 'description_en', v.description_en,
      'duties_sw', v.duties_sw, 'duties_en', v.duties_en, 'requirements_sw', v.requirements_sw, 'requirements_en', v.requirements_en,
      'skills', v.skills, 'languages', v.languages, 'openings', v.openings, 'salary', v.salary, 'instructions_sw', v.instructions_sw, 'instructions_en', v.instructions_en,
      'apply_url', v.apply_url, 'closes_on', v.closes_on, 'published_at', v.published_at) order by v.published_at desc, v.id), '[]'::jsonb)
  from (select * from public.job_vacancies where status = 'published' and closes_on >= current_date order by published_at desc limit 500) v
  join public.job_employers e on e.id = v.employer_id and e.status = 'active'
$$;

-- Staff list: every vacancy, every status, with the employer's name and the creator's name.
create function public.staff_list_job_vacancies()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_jobs() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(v) - 'created_by' || jsonb_build_object('employer_name', e.name, 'employer_status', e.status, 'created_by_name', p.full_name, 'is_expired', (v.status = 'published' and v.closes_on < current_date))
                   order by v.created_at desc, v.id)
    from (select * from public.job_vacancies order by created_at desc limit 500) v
    join public.job_employers e on e.id = v.employer_id
    left join public.profiles p on p.id = v.created_by), '[]'::jsonb);
end $$;

-- Create (p_id null, jobs.create) or edit (jobs.edit). New vacancies start as draft. An archived vacancy cannot be edited.
-- The employer must exist and be active. Status changes are made only by staff_set_job_vacancy_status().
create function public.staff_save_job_vacancy(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_old text; v_employer uuid := nullif(p_data->>'employer_id', '')::uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null and not private.has_permission('jobs.create') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is not null and not private.has_permission('jobs.edit') then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_employer is null or not exists (select 1 from public.job_employers where id = v_employer and status = 'active') then raise exception 'employer_invalid' using errcode = '22023'; end if;
  if nullif(p_data->>'closes_on', '') is null then raise exception 'bad_closing_date' using errcode = '22023'; end if;
  if p_id is null then
    if (p_data->>'closes_on')::date < current_date then raise exception 'bad_closing_date' using errcode = '22023'; end if;
    insert into public.job_vacancies (employer_id, category, job_type, level, region, district, title_sw, title_en, summary_sw, summary_en, description_sw, description_en,
        duties_sw, duties_en, requirements_sw, requirements_en, skills, languages, openings, salary, instructions_sw, instructions_en, apply_url, closes_on, created_by)
      values (v_employer, p_data->>'category', p_data->>'job_type', p_data->>'level', btrim(p_data->>'region'), nullif(btrim(p_data->>'district'), ''),
        btrim(p_data->>'title_sw'), btrim(p_data->>'title_en'), btrim(p_data->>'summary_sw'), btrim(p_data->>'summary_en'),
        nullif(btrim(p_data->>'description_sw'), ''), nullif(btrim(p_data->>'description_en'), ''), nullif(btrim(p_data->>'duties_sw'), ''), nullif(btrim(p_data->>'duties_en'), ''),
        nullif(btrim(p_data->>'requirements_sw'), ''), nullif(btrim(p_data->>'requirements_en'), ''), nullif(btrim(p_data->>'skills'), ''), nullif(btrim(p_data->>'languages'), ''),
        coalesce((p_data->>'openings')::int, 1), nullif(btrim(p_data->>'salary'), ''), nullif(btrim(p_data->>'instructions_sw'), ''), nullif(btrim(p_data->>'instructions_en'), ''),
        nullif(btrim(p_data->>'apply_url'), ''), (p_data->>'closes_on')::date, auth.uid())
      returning id into v_id;
    perform private.log_audit('job_vacancy.created', 'job_vacancy', v_id, jsonb_build_object('title', left(p_data->>'title_en', 160), 'employer_id', v_employer));
  else
    select status into v_old from public.job_vacancies where id = p_id;
    if v_old is null then raise exception 'vacancy_not_found' using errcode = '22023'; end if;
    if v_old = 'archived' then raise exception 'vacancy_archived' using errcode = '22023'; end if;
    -- Live content is changed only by someone allowed to publish. Others withdraw it to draft first (jobs.close), edit, and ask a publisher to re-publish.
    if v_old = 'published' and not private.has_permission('jobs.publish') then raise exception 'published_edit_needs_publish' using errcode = '42501'; end if;
    if v_old in ('draft', 'published') and (p_data->>'closes_on')::date < current_date then raise exception 'bad_closing_date' using errcode = '22023'; end if;
    update public.job_vacancies set employer_id = v_employer, category = p_data->>'category', job_type = p_data->>'job_type', level = p_data->>'level',
        region = btrim(p_data->>'region'), district = nullif(btrim(p_data->>'district'), ''), title_sw = btrim(p_data->>'title_sw'), title_en = btrim(p_data->>'title_en'),
        summary_sw = btrim(p_data->>'summary_sw'), summary_en = btrim(p_data->>'summary_en'),
        description_sw = nullif(btrim(p_data->>'description_sw'), ''), description_en = nullif(btrim(p_data->>'description_en'), ''),
        duties_sw = nullif(btrim(p_data->>'duties_sw'), ''), duties_en = nullif(btrim(p_data->>'duties_en'), ''),
        requirements_sw = nullif(btrim(p_data->>'requirements_sw'), ''), requirements_en = nullif(btrim(p_data->>'requirements_en'), ''),
        skills = nullif(btrim(p_data->>'skills'), ''), languages = nullif(btrim(p_data->>'languages'), ''), openings = coalesce((p_data->>'openings')::int, 1),
        salary = nullif(btrim(p_data->>'salary'), ''), instructions_sw = nullif(btrim(p_data->>'instructions_sw'), ''), instructions_en = nullif(btrim(p_data->>'instructions_en'), ''),
        apply_url = nullif(btrim(p_data->>'apply_url'), ''), closes_on = (p_data->>'closes_on')::date
      where id = p_id;
    v_id := p_id;
    perform private.log_audit(case when v_old = 'published' then 'job_vacancy.edited_while_published' else 'job_vacancy.edited' end, 'job_vacancy', v_id,
      jsonb_build_object('title', left(p_data->>'title_en', 160), 'status', v_old));
  end if;
  return v_id;
end $$;

-- Status moves (any other move is refused with bad_transition) and the permission each needs:
--   draft -> published (jobs.publish)       closed -> published, reopen (jobs.publish; closing date must be today or later; employer must be active)
--   published -> closed (jobs.close)        published -> draft, withdraw for correction (jobs.close)
--   draft or closed -> archived (jobs.close)    a published vacancy cannot be archived directly (close or withdraw it first)    archived is final
create function public.staff_set_job_vacancy_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text; v_closes date; v_employer uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('draft', 'published', 'closed', 'archived') then raise exception 'bad_status' using errcode = '22023'; end if;
  select status, closes_on, employer_id into v_old, v_closes, v_employer from public.job_vacancies where id = p_id;
  if v_old is null then raise exception 'vacancy_not_found' using errcode = '22023'; end if;
  if p_status = 'published' then
    if not private.has_permission('jobs.publish') then raise exception 'forbidden' using errcode = '42501'; end if;
    if v_old not in ('draft', 'closed') then raise exception 'bad_transition' using errcode = '22023'; end if;
    if v_closes < current_date then raise exception 'bad_closing_date' using errcode = '22023'; end if;
    if not exists (select 1 from public.job_employers where id = v_employer and status = 'active') then raise exception 'employer_invalid' using errcode = '22023'; end if;
    update public.job_vacancies set status = 'published', published_at = now() where id = p_id;
  elsif p_status = 'closed' then
    if not private.has_permission('jobs.close') then raise exception 'forbidden' using errcode = '42501'; end if;
    if v_old <> 'published' then raise exception 'bad_transition' using errcode = '22023'; end if;
    update public.job_vacancies set status = 'closed' where id = p_id;
  elsif p_status = 'draft' then
    if not private.has_permission('jobs.close') then raise exception 'forbidden' using errcode = '42501'; end if;
    if v_old <> 'published' then raise exception 'bad_transition' using errcode = '22023'; end if;
    update public.job_vacancies set status = 'draft', published_at = null where id = p_id;
  else
    if not private.has_permission('jobs.close') then raise exception 'forbidden' using errcode = '42501'; end if;
    if v_old not in ('draft', 'closed') then raise exception 'bad_transition' using errcode = '22023'; end if;
    update public.job_vacancies set status = 'archived' where id = p_id;
  end if;
  perform private.log_audit('job_vacancy.' || p_status, 'job_vacancy', p_id, jsonb_build_object('from', v_old));
end $$;

-- Vacancy or employer history: the audit rows for ONE record, newest first. audit_log itself stays admin-only; this function exposes only
-- the rows of the job entities, and only to people who can see the module. Actor names come from profiles.
create function public.staff_job_history(p_entity_type text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_jobs() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_entity_type not in ('job_vacancy', 'job_employer') then raise exception 'bad_entity' using errcode = '22023'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'actor_name', p.full_name, 'details', a.details) order by a.created_at desc, a.id desc)
                   from public.audit_log a left join public.profiles p on p.id = a.actor_id
                   where a.entity_type = p_entity_type and a.entity_id = p_id), '[]'::jsonb);
end $$;

-- Grants: signed-in users may call the staff functions (each checks its own permission); only the public list is open to anon.
revoke all on function public.get_published_vacancies(), public.staff_list_job_vacancies(), public.staff_save_job_vacancy(uuid, jsonb), public.staff_set_job_vacancy_status(uuid, text),
  public.staff_list_job_employers(), public.staff_save_job_employer(uuid, jsonb), public.staff_set_job_employer_status(uuid, text), public.staff_job_history(text, uuid) from public, anon;
grant execute on function public.staff_list_job_vacancies(), public.staff_save_job_vacancy(uuid, jsonb), public.staff_set_job_vacancy_status(uuid, text),
  public.staff_list_job_employers(), public.staff_save_job_employer(uuid, jsonb), public.staff_set_job_employer_status(uuid, text), public.staff_job_history(text, uuid) to authenticated;
grant execute on function public.get_published_vacancies() to anon, authenticated;

-- Backward compatibility: nothing existing changes. The app's public pages call get_published_vacancies(); until this is applied they show "unavailable".
-- Dependencies (verified against supabase/migrations on 18 Dec 2026): 0001 private.log_audit(text,text,uuid,jsonb), private.touch_updated_at(), public.audit_log(id, actor_id, action, entity_type, entity_id, details, created_at), public.profiles(id, full_name);
--   0003 private.has_permission(text), public.staff_permissions; 0008b public.permissions rows jobs.view/create/edit/publish/close. NOT used: 0009 (member entitlements), 0034, any membership or funding table.
-- Rollback (loses all employers and vacancies, so only before anything real is entered):
--   drop function public.staff_job_history(text, uuid), public.staff_set_job_employer_status(uuid, text), public.staff_save_job_employer(uuid, jsonb), public.staff_list_job_employers(),
--     public.staff_set_job_vacancy_status(uuid, text), public.staff_save_job_vacancy(uuid, jsonb), public.staff_list_job_vacancies(), public.get_published_vacancies(), private.can_see_jobs();
--   drop table public.job_vacancies; drop table public.job_employers;
