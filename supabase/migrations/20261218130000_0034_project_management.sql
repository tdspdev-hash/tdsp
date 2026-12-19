-- 0034_project_management (VERSION 3) -- PROPOSED, NOT APPLIED. Written for review only. Nothing here has been executed on DEV or PROD.
-- v3 changes (review of 18 Dec 2026): (1) the private bucket is GUARDED: if 'project-documents' already exists with different settings the migration aborts;
-- (2) storage upload is limited to <existing project id>/<uuid>.pdf|docx, reads follow can_see_projects(), and a document can only be registered for a file
-- that really exists in that bucket, in that project's folder, once; (3) completing or cancelling a follow-up requires a note; (4) status, stage, publication
-- and completion date are checked together (matrix below) and existing projects get a stage derived from their status; (5) funding is read through ONE helper that
-- repeats the exact rule of 0027 get_project_funding; (6) owner, team and assignees must be real staff who can use the projects module; (7) time-based CHECK
-- constraints were removed (current_date is not immutable) and moved into the functions; (8) permission matrix, security review and dependencies added below.
--
-- STATE MATRIX enforced by private.project_state_ok(status, stage):  planned -> proposal | review | approved;  ongoing -> approved | running;
--   completed -> closed;  cancelled -> closed.  Publication: draft -> published; published -> draft | archived; archived -> draft | published.
--   Publishing needs a title, summary and description in BOTH languages, and is refused for a cancelled project (archive it instead).
--   actual_end_date: required when completed, allowed when cancelled, empty otherwise, never in the future, never before the start date.
--
-- PERMISSION MATRIX (new keys in section 1; they grant nothing until an administrator grants them)
--   see projects, updates, milestones, follow-ups, team, documents, history      any one of projects.view, .manage, .assign, .publish
--   create project (always a draft), edit draft project, set stage, notes, record updates (draft), milestones, follow-ups (unassigned), add documents      projects.manage
--   change owner, set team, name an assignee on a follow-up                       projects.assign
--   publish/unpublish/archive a project, edit a PUBLISHED project's text, publish/unpublish a progress update   projects.publish
--   record, verify or change money                                                NOT possible here (funding.manage / funding.verify, 0027)
--   read project documents in Storage                                             can_see_projects();  upload: projects.manage
-- Change request: TDSP-CR-2026-003 (project and proposal follow-up for administrators). Phase 2 roadmap, not part of the TSh 350,000 Phase 1 scope.
--
-- Depends on: 0004 (projects, project_admin, project_documents), 0008b (permissions catalogue, staff_permissions), 0027 (funding tables:
-- verified money is READ from them, never copied), 0001 (private.log_audit, private.touch_updated_at). Independent of 0033 (job vacancies).
-- Additive only: three new columns on existing tables, five new tables, one storage bucket, new functions. Existing project data, funding data and RLS are untouched. Nothing is dropped or replaced; RLS of existing tables is untouched.
--
-- Security model (same as funding): every new table has RLS on, NO policies and NO grants. Only the functions below read or write them, and each
-- function checks its own permission. The public can read ONLY updates that staff explicitly published, on projects that are published.
-- Internal notes, owners, follow-ups, milestones' evidence and proposal documents are never returned by any public function.
-- Nothing is invented: percentages are COMPUTED from milestones marked done with an evidence note; funding figures come from verified payments.

begin;

-- ============================================================================
-- 1. Permissions (catalogue only; grants nothing: an administrator grants them to people through the audited admin function).
-- ============================================================================
insert into public.permissions (key, area, description) values
  ('projects.view',    'projects', 'See the project management overview, updates, milestones, follow-ups and proposal documents'),
  ('projects.manage',  'projects', 'Create and edit projects (as drafts), set the stage, record updates (as drafts), milestones, follow-ups and proposal documents'),
  ('projects.assign',  'projects', 'Change a project''s owner and team, and assign a follow-up action to a person'),
  ('projects.publish', 'projects', 'Publish or unpublish a project and its progress updates on the public Projects page')
on conflict (key) do nothing;

-- ============================================================================
-- 2. The stage of a project, separate from status (planned/ongoing/completed/cancelled) and from publication. Staff-only meaning; the public
--    page keeps using status. A new column has no client write grant (the existing column-level grants on projects do not list it).
-- ============================================================================
alter table public.projects
  add column stage text not null default 'proposal' check (stage in ('proposal', 'review', 'approved', 'running', 'closed')),
  add column actual_end_date date;
-- Existing projects get a stage that matches their status (planned -> proposal, ongoing -> running, completed or cancelled -> closed). Only the NEW column is written.
update public.projects set stage = case status when 'planned' then 'proposal' when 'ongoing' then 'running' else 'closed' end;
comment on column public.projects.stage is 'Management stage. Changes only through staff_set_project_management().';
comment on column public.projects.actual_end_date is 'The day the project really finished. Set through staff_save_project(); nullable so every existing row stays valid. Required by the function when status = completed.';
alter table public.projects add constraint projects_actual_end_check check (actual_end_date is null or ((start_date is null or actual_end_date >= start_date) and status in ('completed', 'cancelled')));

-- Document type for proposal and project files (the table already exists, 0004). Additive; existing rows become 'other'.
alter table public.project_documents
  add column doc_type text not null default 'other' check (doc_type in ('proposal', 'budget', 'report', 'agreement', 'other'));

-- ============================================================================
-- 3. Progress updates: dated, bilingual, append-only history. A published update cannot be edited or deleted; to correct one, unpublish it
--    and add a new update. internal_note is staff-only and never returned publicly.
-- ============================================================================
create table public.project_updates (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  update_date  date not null,                                          -- not in the future: checked in staff_save_project_update (current_date is not allowed in a CHECK)
  title_sw     text not null check (char_length(title_sw) between 1 and 200),
  title_en     text not null check (char_length(title_en) between 1 and 200),
  body_sw      text not null check (char_length(body_sw) between 1 and 3000),
  body_en      text not null check (char_length(body_en) between 1 and 3000),
  internal_note text check (char_length(internal_note) <= 2000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  published_by uuid,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (status <> 'published' or (published_at is not null and published_by is not null))
);
create index project_updates_project_idx on public.project_updates (project_id, update_date desc);
create trigger project_updates_touch before update on public.project_updates for each row execute function private.touch_updated_at();

-- ============================================================================
-- 4. Milestones. Marking one done REQUIRES a done date and an evidence note (what shows it is done). The completion percentage is computed from
--    these rows (done / total); it is never typed in.
-- ============================================================================
create table public.project_milestones (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  title_sw      text not null check (char_length(title_sw) between 1 and 200),
  title_en      text not null check (char_length(title_en) between 1 and 200),
  due_date      date,
  done_on       date,                                                  -- not in the future: checked in staff_complete_project_milestone
  evidence_note text check (char_length(evidence_note) <= 1000),
  created_by    uuid default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (done_on is null or nullif(btrim(evidence_note), '') is not null)
);
create index project_milestones_project_idx on public.project_milestones (project_id);
create trigger project_milestones_touch before update on public.project_milestones for each row execute function private.touch_updated_at();

-- ============================================================================
-- 4b. Project team: people (staff) working on a project, besides its single owner (project_admin.owner_id, 0004). Staff-only.
-- ============================================================================
create table public.project_team (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null,                       -- plain uuid, no FK, so history survives account removal (same as project_admin.owner_id)
  added_by   uuid default auth.uid(),
  added_at   timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_team_user_idx on public.project_team (user_id);
alter table public.project_team enable row level security;
revoke all on public.project_team from public, anon, authenticated;

-- ============================================================================
-- 5. Follow-up actions: what must happen, who is responsible (a plain uuid, so history survives account removal), priority, by when. "Overdue" is
--    DERIVED (pending or in progress, and past its due date); it is never stored. Staff-only; never public.
-- ============================================================================
create table public.project_followups (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  action      text not null check (char_length(action) between 1 and 300),
  description text check (char_length(description) <= 1000),
  assignee_id uuid,
  priority    text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status      text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date    date not null,
  done_on     date,                                                    -- set by the database to today when completed
  done_note   text check (char_length(done_note) <= 500),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((status = 'completed') = (done_on is not null)),     -- completed if and only if it has a completion date
  check (status not in ('completed', 'cancelled') or nullif(btrim(done_note), '') is not null)   -- finishing or cancelling needs a note
);
create index project_followups_open_idx on public.project_followups (due_date) where status in ('pending', 'in_progress');
create index project_followups_project_idx on public.project_followups (project_id);
create trigger project_followups_touch before update on public.project_followups for each row execute function private.touch_updated_at();

alter table public.project_updates    enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_followups  enable row level security;
revoke all on public.project_updates, public.project_milestones, public.project_followups from public, anon, authenticated;

-- ============================================================================
-- 6. Proposal documents: a PRIVATE bucket. The existing project_documents table (0004) holds the metadata. Only people with a projects
--    permission can read or add files; nothing is public in this release (visibility stays 'staff').
-- ============================================================================
-- Guarded creation: create it if missing; if it already exists, it must already be private with the same limit and types, otherwise ABORT (nothing changes).
do $$
declare b record;
begin
  select public as is_public, file_size_limit as size_limit, allowed_mime_types as mime_types into b from storage.buckets where id = 'project-documents';
  if not found then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('project-documents', 'project-documents', false, 10485760,
            array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
  elsif b.is_public is distinct from false
     or b.size_limit is distinct from 10485760
     or b.mime_types is null
     or (select array_agg(x order by x) from unnest(b.mime_types) x)
        is distinct from (select array_agg(x order by x) from unnest(array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']) x) then
    raise exception 'bucket project-documents already exists with a different configuration (public=%, size limit=%, types=%): migration aborted, nothing was changed',
      b.is_public, b.size_limit, b.mime_types;
  end if;
end $$;

-- Helpers used by the Storage policies below (moved here so they exist when the policies are created).
create function private.can_see_projects() returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_permission('projects.view') or private.has_permission('projects.manage') or private.has_permission('projects.assign') or private.has_permission('projects.publish')
$$;
revoke all on function private.can_see_projects() from public, anon, authenticated;
grant execute on function private.can_see_projects() to authenticated;      -- used by a Storage policy, which runs with the caller's rights (same pattern as private.has_permission, 0003)

create function private.project_exists(p_id text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id::text = p_id)
$$;
revoke all on function private.project_exists(text) from public, anon, authenticated;
grant execute on function private.project_exists(text) to authenticated;    -- used by the Storage upload policy

-- Allowed combinations of status and stage (see the matrix at the top).
create policy project_docs_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'project-documents' and (select private.can_see_projects()));
-- Upload: projects.manage, only as <existing project id>/<uuid>.pdf|docx. The folder must be a real project, so files cannot be parked anywhere else.
create policy project_docs_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'project-documents' and (select private.has_permission('projects.manage'))
              and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$'
              and (select private.project_exists((storage.foldername(name))[1])));
-- No update or delete policy: files are kept (history).

-- ============================================================================
-- 7. Functions. Each checks its own permission first; every change is audited (audit_log, append-only).
--    Who can do what:  view = read everything staff-side.   manage = create/edit projects as DRAFTS, stage, updates (drafts), milestones, follow-ups, documents.
--                      assign = change owner/team, assign a follow-up to a person.   publish = publish/unpublish projects and progress updates.
--    Funding verification stays with funding.manage / funding.verify (0027); NOTHING here can record, verify or change money.
-- ============================================================================
create function private.project_state_ok(p_status text, p_stage text) returns boolean language sql immutable set search_path = '' as $$
  select (p_status = 'planned' and p_stage in ('proposal', 'review', 'approved'))
      or (p_status = 'ongoing' and p_stage in ('approved', 'running'))
      or (p_status in ('completed', 'cancelled') and p_stage = 'closed')
$$;

-- VERIFIED money for one project: the exact rule of 0027 get_project_funding(): recorded (not cancelled) contributions, payments with verification_status = 'verified'
-- only (pending_verification, rejected and reversed are excluded), each payment counted once (a payment belongs to exactly one contribution).
create function private.project_verified_tzs(p_project uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(cp.amount_tzs), 0)::bigint
  from public.project_contributions c
  join public.project_contribution_payments cp on cp.contribution_id = c.id
  where c.project_id = p_project and c.status = 'recorded' and cp.verification_status = 'verified'
$$;
revoke all on function private.project_verified_tzs(uuid) from public, anon, authenticated;

-- A person may be owner, team member or assignee only if they are real staff who can USE the module: a staff, admin or super_admin role (user_roles, 0001/0008a)
-- AND either an administrator role or an active projects permission. A member, or staff without any projects permission, cannot be assigned work they cannot see.
create function private.is_project_staff(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = p_user and r.role in ('staff', 'admin', 'super_admin'))
     and (exists (select 1 from public.user_roles r where r.user_id = p_user and r.role in ('admin', 'super_admin'))
          or exists (select 1 from public.staff_permissions s where s.user_id = p_user and s.revoked_at is null
                     and s.permission in ('projects.view', 'projects.manage', 'projects.assign', 'projects.publish')))
$$;
revoke all on function private.is_project_staff(uuid) from public, anon, authenticated;

-- 7a. Overview: one row per project, everything an administrator needs at a glance. Funding figures come from private.project_verified_tzs (the 0027 rule), never copied.
--     "reference" is display only (PRJ-<year>-<number>); the format is a recommendation, not a decision, and is built at read time like the Member ID.
create function public.staff_project_management_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'reference', 'PRJ-' || to_char(p.created_at, 'YYYY') || '-' || lpad(p.project_number::text, 3, '0'),
      'title_sw', p.title_sw, 'title_en', p.title_en, 'summary_sw', p.summary_sw, 'summary_en', p.summary_en, 'category', p.category, 'location', p.location,
      'status', p.status, 'stage', p.stage, 'publication_status', p.publication_status, 'start_date', p.start_date, 'end_date', p.end_date, 'actual_end_date', p.actual_end_date,
      'owner_id', a.owner_id, 'owner_name', o.full_name, 'internal_note', a.internal_note, 'updated_at', p.updated_at,
      'team', coalesce((select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'name', tp.full_name) order by tp.full_name)
                        from public.project_team t left join public.profiles tp on tp.id = t.user_id where t.project_id = p.id), '[]'::jsonb),
      'latest_update', (select jsonb_build_object('date', u.update_date, 'title_sw', u.title_sw, 'title_en', u.title_en, 'status', u.status)
                        from public.project_updates u where u.project_id = p.id order by u.update_date desc, u.created_at desc limit 1),
      'next_followup', (select jsonb_build_object('id', f.id, 'action', f.action, 'due_date', f.due_date, 'priority', f.priority, 'status', f.status, 'assignee_name', fp.full_name)
                        from public.project_followups f left join public.profiles fp on fp.id = f.assignee_id
                        where f.project_id = p.id and f.status in ('pending', 'in_progress') order by f.due_date, f.created_at limit 1),
      'overdue_followups', (select count(*) from public.project_followups f where f.project_id = p.id and f.status in ('pending', 'in_progress') and f.due_date < current_date),
      'open_followups',    (select count(*) from public.project_followups f where f.project_id = p.id and f.status in ('pending', 'in_progress')),
      'milestones_total',  (select count(*) from public.project_milestones m where m.project_id = p.id),
      'milestones_done',   (select count(*) from public.project_milestones m where m.project_id = p.id and m.done_on is not null),
      'funding_target_tzs', p.funding_target_tzs, 'funding_deadline', p.funding_deadline, 'funding_state', p.funding_state,
      'funding_verified_tzs', private.project_verified_tzs(p.id)
    ) order by p.project_number)
    from public.projects p
    left join public.project_admin a on a.project_id = p.id
    left join public.profiles o on o.id = a.owner_id
  ), '[]'::jsonb);
end $$;

-- 7b. Create (p_id null) or edit a project's information. New projects are ALWAYS drafts and owned by their creator. Editing a PUBLISHED project's text needs projects.publish.
--     A project marked completed must carry its actual completion date.
create function public.staff_save_project(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_pub text; v_status text := p_data->>'status'; v_stage text := coalesce(nullif(p_data->>'stage', ''), 'proposal');
        v_actual date := nullif(p_data->>'actual_end_date', '')::date; v_start date := nullif(p_data->>'start_date', '')::date;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_status not in ('planned', 'ongoing', 'completed', 'cancelled') then raise exception 'bad_status' using errcode = '22023'; end if;
  if v_stage not in ('proposal', 'review', 'approved', 'running', 'closed') then raise exception 'bad_stage' using errcode = '22023'; end if;
  if not private.project_state_ok(v_status, v_stage) then raise exception 'stage_status_mismatch' using errcode = '22023'; end if;
  -- Completion date: required when completed, allowed when cancelled, empty otherwise; never in the future; never before the start date.
  if v_status = 'completed' and v_actual is null then raise exception 'actual_end_required' using errcode = '22023'; end if;
  if v_status in ('planned', 'ongoing') and v_actual is not null then raise exception 'actual_end_not_allowed' using errcode = '22023'; end if;
  if v_actual is not null and (v_actual > current_date or (v_start is not null and v_actual < v_start)) then raise exception 'bad_actual_end' using errcode = '22023'; end if;
  if p_id is null then
    if v_status in ('completed', 'cancelled') then raise exception 'new_project_cannot_be_finished' using errcode = '22023'; end if;   -- a project is finished by editing it later
    insert into public.projects (slug, title_sw, title_en, summary_sw, summary_en, description_sw, description_en, category, location, start_date, end_date, actual_end_date, status, stage, publication_status, is_sample)
      values (p_data->>'slug', btrim(p_data->>'title_sw'), btrim(p_data->>'title_en'), btrim(p_data->>'summary_sw'), btrim(p_data->>'summary_en'),
              coalesce(btrim(p_data->>'description_sw'), ''), coalesce(btrim(p_data->>'description_en'), ''), nullif(btrim(p_data->>'category'), ''),
              nullif(btrim(p_data->>'location'), ''), v_start, nullif(p_data->>'end_date', '')::date, null, v_status, v_stage, 'draft', false)
      returning id into v_id;
    insert into public.project_admin (project_id, owner_id) values (v_id, auth.uid()) on conflict do nothing;
    perform private.log_audit('project.created', 'project', v_id, jsonb_build_object('title', left(p_data->>'title_en', 160)));
  else
    select publication_status into v_pub from public.projects where id = p_id;
    if v_pub is null then raise exception 'project_not_found' using errcode = '22023'; end if;
    -- A published project's public text and state are changed only by someone allowed to publish.
    if v_pub = 'published' and not private.has_permission('projects.publish') then raise exception 'forbidden' using errcode = '42501'; end if;
    update public.projects set title_sw = btrim(p_data->>'title_sw'), title_en = btrim(p_data->>'title_en'), summary_sw = btrim(p_data->>'summary_sw'),
        summary_en = btrim(p_data->>'summary_en'), description_sw = coalesce(btrim(p_data->>'description_sw'), ''), description_en = coalesce(btrim(p_data->>'description_en'), ''),
        category = nullif(btrim(p_data->>'category'), ''), location = nullif(btrim(p_data->>'location'), ''), start_date = v_start,
        end_date = nullif(p_data->>'end_date', '')::date, actual_end_date = v_actual, status = v_status, stage = v_stage where id = p_id;
    v_id := p_id;
    perform private.log_audit('project.edited', 'project', v_id, jsonb_build_object('title', left(p_data->>'title_en', 160), 'status', v_status, 'stage', v_stage));
  end if;
  return v_id;
end $$;

-- 7c. Stage and internal note (projects.manage); owner (projects.assign, only when it actually changes).
create function public.staff_set_project_management(p_project uuid, p_stage text, p_owner uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old_owner uuid; v_status text; v_old_stage text; v_pub text;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  select status, stage, publication_status into v_status, v_old_stage, v_pub from public.projects where id = p_project;
  if v_status is null then raise exception 'project_not_found' using errcode = '22023'; end if;
  if p_stage not in ('proposal', 'review', 'approved', 'running', 'closed') then raise exception 'bad_stage' using errcode = '22023'; end if;
  if p_stage is distinct from v_old_stage and not private.project_state_ok(v_status, p_stage) then raise exception 'stage_status_mismatch' using errcode = '22023'; end if;
  select owner_id into v_old_owner from public.project_admin where project_id = p_project;
  if p_owner is distinct from v_old_owner then
    if not private.has_permission('projects.assign') then raise exception 'forbidden' using errcode = '42501'; end if;
    if p_owner is not null and not private.is_project_staff(p_owner) then raise exception 'owner_not_staff' using errcode = '22023'; end if;
  end if;
  update public.projects set stage = p_stage where id = p_project;
  insert into public.project_admin (project_id, owner_id, internal_note) values (p_project, p_owner, nullif(btrim(p_note), ''))
    on conflict (project_id) do update set owner_id = excluded.owner_id, internal_note = excluded.internal_note;
  perform private.log_audit('project.management_set', 'project', p_project, jsonb_build_object('stage', p_stage, 'previous_stage', v_old_stage, 'owner', p_owner, 'previous_owner', v_old_owner));
end $$;

-- 7c2. Team: replace the whole team with the given list (projects.assign). Everyone must be staff; the owner is not repeated here.
create function public.staff_set_project_team(p_project uuid, p_users uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.assign') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'project_not_found' using errcode = '22023'; end if;
  foreach v_user in array coalesce(p_users, '{}') loop
    if not private.is_project_staff(v_user) then raise exception 'member_not_staff' using errcode = '22023'; end if;
  end loop;
  delete from public.project_team where project_id = p_project and not (user_id = any (coalesce(p_users, '{}')));
  insert into public.project_team (project_id, user_id) select p_project, u from unnest(coalesce(p_users, '{}')) u on conflict do nothing;
  perform private.log_audit('project.team_set', 'project', p_project, jsonb_build_object('members', coalesce(p_users, '{}')));
end $$;

-- 7d. Publish or unpublish a PROJECT (draft / published / archived). projects.publish only.
create function public.staff_set_project_publication(p_project uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.projects%rowtype;
begin
  if auth.uid() is null or not private.has_permission('projects.publish') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('draft', 'published', 'archived') then raise exception 'bad_status' using errcode = '22023'; end if;
  select * into r from public.projects where id = p_project;
  if not found then raise exception 'project_not_found' using errcode = '22023'; end if;
  -- Allowed moves: draft -> published; published -> draft | archived; archived -> draft | published.
  if not ((r.publication_status = 'draft' and p_status = 'published') or (r.publication_status = 'published' and p_status in ('draft', 'archived'))
          or (r.publication_status = 'archived' and p_status in ('draft', 'published'))) then raise exception 'bad_transition' using errcode = '22023'; end if;
  if p_status = 'published' then
    if r.status = 'cancelled' then raise exception 'cancelled_cannot_publish' using errcode = '22023'; end if;
    if nullif(btrim(r.title_sw), '') is null or nullif(btrim(r.title_en), '') is null or nullif(btrim(r.summary_sw), '') is null or nullif(btrim(r.summary_en), '') is null
       or nullif(btrim(r.description_sw), '') is null or nullif(btrim(r.description_en), '') is null then raise exception 'incomplete_for_publication' using errcode = '22023'; end if;
  end if;
  update public.projects set publication_status = p_status, published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end where id = p_project;
  perform private.log_audit('project.publication_' || p_status, 'project', p_project, jsonb_build_object('from', r.publication_status));
end $$;

-- 7e. Progress updates: list (staff), save a draft, publish/unpublish. A published update is frozen (unpublish, then add a corrected one). Never deleted.
create function public.staff_list_project_updates(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(u) - 'created_by' || jsonb_build_object('created_by_name', p.full_name) order by u.update_date desc, u.created_at desc)
                   from public.project_updates u left join public.profiles p on p.id = u.created_by where u.project_id = p_project), '[]'::jsonb);
end $$;

create function public.staff_save_project_update(p_id uuid, p_project uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_status text; v_date date := nullif(p_data->>'update_date', '')::date;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_date is null or v_date > current_date then raise exception 'bad_date' using errcode = '22023'; end if;      -- an update describes something that already happened
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'project_not_found' using errcode = '22023'; end if;
  if p_id is null then
    insert into public.project_updates (project_id, update_date, title_sw, title_en, body_sw, body_en, internal_note)
      values (p_project, v_date, btrim(p_data->>'title_sw'), btrim(p_data->>'title_en'), btrim(p_data->>'body_sw'), btrim(p_data->>'body_en'), nullif(btrim(p_data->>'internal_note'), ''))
      returning id into v_id;
    perform private.log_audit('project_update.created', 'project', p_project, jsonb_build_object('update_id', v_id));
  else
    select status into v_status from public.project_updates where id = p_id and project_id = p_project;
    if v_status is null then raise exception 'update_not_found' using errcode = '22023'; end if;
    if v_status = 'published' then raise exception 'update_published' using errcode = '22023'; end if;
    update public.project_updates set update_date = v_date, title_sw = btrim(p_data->>'title_sw'), title_en = btrim(p_data->>'title_en'),
        body_sw = btrim(p_data->>'body_sw'), body_en = btrim(p_data->>'body_en'), internal_note = nullif(btrim(p_data->>'internal_note'), '') where id = p_id;
    v_id := p_id;
    perform private.log_audit('project_update.edited', 'project', p_project, jsonb_build_object('update_id', v_id));
  end if;
  return v_id;
end $$;

create function public.staff_set_project_update_published(p_id uuid, p_publish boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_project uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.publish') then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.project_updates set status = case when p_publish then 'published' else 'draft' end,
         published_at = case when p_publish then now() else null end, published_by = case when p_publish then auth.uid() else null end
   where id = p_id returning project_id into v_project;
  if v_project is null then raise exception 'update_not_found' using errcode = '22023'; end if;
  perform private.log_audit(case when p_publish then 'project_update.published' else 'project_update.unpublished' end, 'project', v_project, jsonb_build_object('update_id', p_id));
end $$;

-- 7f. Milestones: list, add, mark done (a done date AND an evidence note are required). Progress % is derived in the overview, never typed.
create function public.staff_list_project_milestones(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(m) - 'created_by' order by m.due_date nulls last, m.created_at) from public.project_milestones m where m.project_id = p_project), '[]'::jsonb);
end $$;

create function public.staff_add_project_milestone(p_project uuid, p_title_sw text, p_title_en text, p_due date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.project_milestones (project_id, title_sw, title_en, due_date) values (p_project, btrim(p_title_sw), btrim(p_title_en), p_due) returning id into v_id;
  perform private.log_audit('project_milestone.added', 'project', p_project, jsonb_build_object('milestone_id', v_id));
  return v_id;
end $$;

create function public.staff_complete_project_milestone(p_id uuid, p_done_on date, p_evidence text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_project uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_done_on is null or p_done_on > current_date then raise exception 'bad_date' using errcode = '22023'; end if;
  if nullif(btrim(p_evidence), '') is null then raise exception 'evidence_required' using errcode = '22023'; end if;
  update public.project_milestones set done_on = p_done_on, evidence_note = btrim(p_evidence) where id = p_id returning project_id into v_project;
  if v_project is null then raise exception 'milestone_not_found' using errcode = '22023'; end if;
  perform private.log_audit('project_milestone.completed', 'project', v_project, jsonb_build_object('milestone_id', p_id));
end $$;

-- 7g. Follow-up actions. List (open ones, and finished ones from the last 90 days, with an overdue flag). Add (projects.manage; naming an assignee also needs projects.assign).
--     Change status: pending / in_progress / completed / cancelled. Completing records today's date and a note.
create function public.staff_list_project_followups(p_project uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'project_id', f.project_id, 'project_title_sw', p.title_sw, 'project_title_en', p.title_en, 'action', f.action,
            'description', f.description, 'priority', f.priority, 'status', f.status, 'assignee_id', f.assignee_id, 'assignee_name', ap.full_name, 'due_date', f.due_date, 'done_on', f.done_on,
            'done_note', f.done_note, 'overdue', (f.status in ('pending', 'in_progress') and f.due_date < current_date))
          order by (f.status in ('completed', 'cancelled')), f.due_date, f.created_at)
          from public.project_followups f join public.projects p on p.id = f.project_id left join public.profiles ap on ap.id = f.assignee_id
          where (p_project is null or f.project_id = p_project) and (f.status in ('pending', 'in_progress') or coalesce(f.done_on, f.updated_at::date) > current_date - 90)), '[]'::jsonb);
end $$;

create function public.staff_add_project_followup(p_project uuid, p_action text, p_description text, p_assignee uuid, p_priority text, p_due date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_due is null or p_due < current_date then raise exception 'bad_date' using errcode = '22023'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'project_not_found' using errcode = '22023'; end if;
  if coalesce(p_priority, 'normal') not in ('low', 'normal', 'high', 'urgent') then raise exception 'bad_priority' using errcode = '22023'; end if;
  if p_assignee is not null then
    if not private.has_permission('projects.assign') then raise exception 'forbidden' using errcode = '42501'; end if;
    if not private.is_project_staff(p_assignee) then raise exception 'assignee_not_staff' using errcode = '22023'; end if;
  end if;
  insert into public.project_followups (project_id, action, description, assignee_id, priority, due_date)
    values (p_project, btrim(p_action), nullif(btrim(p_description), ''), p_assignee, coalesce(p_priority, 'normal'), p_due) returning id into v_id;
  perform private.log_audit('project_followup.added', 'project', p_project, jsonb_build_object('followup_id', v_id, 'assignee', p_assignee, 'due', p_due, 'priority', coalesce(p_priority, 'normal')));
  return v_id;
end $$;

create function public.staff_set_project_followup_status(p_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_project uuid; v_old text;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('pending', 'in_progress', 'completed', 'cancelled') then raise exception 'bad_status' using errcode = '22023'; end if;
  -- Finishing or cancelling must say how or why.
  if p_status in ('completed', 'cancelled') and nullif(btrim(p_note), '') is null then raise exception 'note_required' using errcode = '22023'; end if;
  select project_id, status into v_project, v_old from public.project_followups where id = p_id;
  if v_project is null then raise exception 'followup_not_found' using errcode = '22023'; end if;
  if v_old in ('completed', 'cancelled') then raise exception 'followup_finished' using errcode = '22023'; end if;       -- a finished action is history; add a new one instead
  update public.project_followups set status = p_status, done_on = case when p_status = 'completed' then current_date else null end,
         done_note = case when p_status in ('completed', 'cancelled') then btrim(p_note) else null end where id = p_id;
  perform private.log_audit('project_followup.' || p_status, 'project', v_project, jsonb_build_object('followup_id', p_id, 'from', v_old));
end $$;

-- 7h. Proposal and project documents: metadata in project_documents (0004), file in the private bucket under <project_id>/<file>. Staff-only; files are kept (no delete).
create function public.staff_list_project_documents(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title_sw', d.title_sw, 'title_en', d.title_en, 'doc_type', d.doc_type, 'storage_path', d.storage_path,
                   'visibility', d.visibility, 'uploaded_by_name', up.full_name, 'created_at', d.created_at) order by d.created_at desc)
                   from public.project_documents d left join public.profiles up on up.id = d.created_by where d.project_id = p_project and d.visibility = 'staff'), '[]'::jsonb);
end $$;

create function public.staff_add_project_document(p_project uuid, p_title_sw text, p_title_en text, p_doc_type text, p_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('projects.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'project_not_found' using errcode = '22023'; end if;
  if coalesce(p_doc_type, 'other') not in ('proposal', 'budget', 'report', 'agreement', 'other') then raise exception 'bad_type' using errcode = '22023'; end if;
  -- The path must be this project's own folder plus a uuid file name, the file must REALLY exist in the private bucket, and it may be registered only once.
  if p_path is null or p_path !~ ('^' || p_project::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$') then raise exception 'bad_path' using errcode = '22023'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'project-documents' and name = p_path) then raise exception 'file_not_uploaded' using errcode = '22023'; end if;
  if exists (select 1 from public.project_documents where storage_path = p_path) then raise exception 'file_already_registered' using errcode = '22023'; end if;
  insert into public.project_documents (project_id, title_sw, title_en, doc_type, storage_path, visibility) values (p_project, btrim(p_title_sw), btrim(p_title_en), coalesce(p_doc_type, 'other'), p_path, 'staff') returning id into v_id;
  perform private.log_audit('project_document.added', 'project', p_project, jsonb_build_object('document_id', v_id, 'doc_type', coalesce(p_doc_type, 'other')));
  return v_id;
end $$;

-- 7i. History: the audit rows of ONE project (created, edited, owner and stage changes, updates, follow-ups, documents, publication), newest first.
--     audit_log itself stays admin-only; this exposes only this project's rows, to people who can see projects. Real records only.
create function public.staff_project_history(p_project uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', a.created_at, 'action', a.action, 'actor_name', p.full_name, 'details', a.details) order by a.created_at desc, a.id desc)
                   from public.audit_log a left join public.profiles p on p.id = a.actor_id
                   where a.entity_type = 'project' and a.entity_id = p_project), '[]'::jsonb);
end $$;

-- 7j. PUBLIC: only updates staff explicitly published, on projects that are published. No internal note, owner, team, follow-up or staff name.
create function public.get_published_project_updates(p_project uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'project_id', u.project_id, 'update_date', u.update_date,
           'title_sw', u.title_sw, 'title_en', u.title_en, 'body_sw', u.body_sw, 'body_en', u.body_en) order by u.update_date desc, u.published_at desc), '[]'::jsonb)
  from public.project_updates u join public.projects p on p.id = u.project_id
  where u.status = 'published' and p.publication_status = 'published' and (p_project is null or u.project_id = p_project)
$$;

-- 7k. Count of due or overdue follow-ups for the staff work queue (shown only to people who can see projects).
create function public.staff_project_followups_due()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_see_projects() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select count(*)::integer from public.project_followups where status in ('pending', 'in_progress') and due_date <= current_date);
end $$;

-- Grants: staff functions for signed-in users only (each checks its own permission); the public list is the one exception.
revoke all on function public.staff_project_management_overview(), public.staff_save_project(uuid, jsonb), public.staff_set_project_management(uuid, text, uuid, text),
  public.staff_set_project_team(uuid, uuid[]), public.staff_set_project_publication(uuid, text), public.staff_list_project_updates(uuid), public.staff_save_project_update(uuid, uuid, jsonb),
  public.staff_set_project_update_published(uuid, boolean), public.staff_list_project_milestones(uuid), public.staff_add_project_milestone(uuid, text, text, date),
  public.staff_complete_project_milestone(uuid, date, text), public.staff_list_project_followups(uuid), public.staff_add_project_followup(uuid, text, text, uuid, text, date),
  public.staff_set_project_followup_status(uuid, text, text), public.staff_list_project_documents(uuid), public.staff_add_project_document(uuid, text, text, text, text),
  public.staff_project_history(uuid), public.staff_project_followups_due(), public.get_published_project_updates(uuid) from public, anon;
grant execute on function public.staff_project_management_overview(), public.staff_save_project(uuid, jsonb), public.staff_set_project_management(uuid, text, uuid, text),
  public.staff_set_project_team(uuid, uuid[]), public.staff_set_project_publication(uuid, text), public.staff_list_project_updates(uuid), public.staff_save_project_update(uuid, uuid, jsonb),
  public.staff_set_project_update_published(uuid, boolean), public.staff_list_project_milestones(uuid), public.staff_add_project_milestone(uuid, text, text, date),
  public.staff_complete_project_milestone(uuid, date, text), public.staff_list_project_followups(uuid), public.staff_add_project_followup(uuid, text, text, uuid, text, date),
  public.staff_set_project_followup_status(uuid, text, text), public.staff_list_project_documents(uuid), public.staff_add_project_document(uuid, text, text, text, text),
  public.staff_project_history(uuid), public.staff_project_followups_due() to authenticated;
grant execute on function public.get_published_project_updates(uuid) to anon, authenticated;

commit;

-- Dependencies (verified against supabase/migrations on 18 Dec 2026): 0001 private.log_audit, private.touch_updated_at, public.audit_log, public.profiles(id, full_name), public.user_roles(user_id, role),
--   public.app_role = staff | admin | super_admin (0008a); 0003 private.has_permission(text), public.staff_permissions(user_id, permission, revoked_at); 0004 public.projects, project_admin(project_id, owner_id, internal_note),
--   project_documents(id, project_id, title_sw, title_en, storage_path, visibility, created_by, created_at); 0008b public.permissions(key, area, description) and the foreign key from staff_permissions.permission;
--   0027 public.project_contributions(project_id, status), public.project_contribution_payments(contribution_id, amount_tzs, verification_status), projects.funding_* columns. NOT used: 0009 (member entitlements), 0033.
-- Backward compatibility: every change is additive. Existing projects get stage 'proposal' and actual_end_date NULL; existing project_documents rows get doc_type 'other'.
-- The existing public Projects page and the Funding module read the same columns as before and are not affected. The new columns have no client write grant.
-- Rollback (loses updates, milestones, follow-ups, team; the bucket is emptied by hand): drop the functions above and private.can_see_projects(), private.is_project_staff(uuid);
--   drop table project_followups, project_milestones, project_updates, project_team; alter table public.project_documents drop column doc_type;
--   alter table public.projects drop constraint projects_actual_end_check, drop column actual_end_date, drop column stage;
--   drop policy project_docs_staff_read, project_docs_staff_insert on storage.objects;
--   delete from public.permissions where key in ('projects.view', 'projects.manage', 'projects.assign', 'projects.publish') (only after revoking them from staff).
