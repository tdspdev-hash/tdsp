-- 0011_reference_locations_and_routing -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205092657 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent).
-- Verified: verification/0011_verify.sql Part A 25/25; Part B behaviour test 65/65 (rolled back). Frozen: fix forward with a new file.
-- Depends on 0007 (service_requests, private.service_request_counter), 0008b (permissions, staff_permissions), 0001 (private.block_mutation/has_permission/log_audit).
-- REVISED 5 Dec 2026 after review: initial 'submitted' history event; assignee must hold services.manage; explicit clear flags; permission keys scoped.
-- Phase 1 (03 section D): service requests are "routed to the relevant TDSP department".
-- Adds: location reference tables, value-chain reference, departments and request-type routing, service request history and staff handling.
-- Inserts NO data except ONE permission catalogue key (reference.manage). Keys for later modules are added by their own migrations (0012, 0013, 0014, 0016). Regions/districts, value chains and departments are loaded only from TDSP-approved sources
-- (decisions D22, DB-04, DB-10). Nothing is invented here.

begin;

-- 1. Permission catalogue: only the key this migration's functions use (catalogue only; grants nothing).
insert into public.permissions (key, area, description) values
  ('reference.manage', 'reference', 'Maintain reference data (regions, value chains, departments) and service routing')
on conflict (key) do nothing;

-- 2. Reference tables. Readable by everyone (public, non-personal). Written only by the owner-approved data load or reference.manage functions.
create table public.ref_regions (
  id         smallint generated always as identity primary key,
  name       text not null unique check (char_length(btrim(name)) between 2 and 100),
  created_at timestamptz not null default now()
);
create table public.ref_districts (
  id         integer generated always as identity primary key,
  region_id  smallint not null references public.ref_regions (id) on delete restrict,
  name       text not null check (char_length(btrim(name)) between 2 and 100),
  created_at timestamptz not null default now(),
  unique (region_id, name)
);
create index ref_districts_region on public.ref_districts (region_id);

create table public.value_chains (
  key     text primary key check (key ~ '^[a-z][a-z_]{1,40}$'),
  name_sw text not null check (char_length(btrim(name_sw)) between 1 and 100),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 100),
  sort    smallint not null default 0,
  active  boolean not null default true
);

alter table public.ref_regions   enable row level security;
alter table public.ref_districts enable row level security;
alter table public.value_chains  enable row level security;
revoke all on public.ref_regions, public.ref_districts, public.value_chains from public, anon, authenticated;
grant select on public.ref_regions, public.ref_districts, public.value_chains to anon, authenticated;
create policy ref_regions_select   on public.ref_regions   for select to anon, authenticated using (true);
create policy ref_districts_select on public.ref_districts for select to anon, authenticated using (true);
create policy value_chains_select  on public.value_chains  for select to anon, authenticated using (active);

-- 3. Departments and routing (staff only; no policies, no grants: definer functions only). Empty until TDSP supplies its department list.
create table public.departments (
  key        text primary key check (key ~ '^[a-z][a-z_]{1,40}$'),
  name_sw    text not null check (char_length(btrim(name_sw)) between 1 and 100),
  name_en    text not null check (char_length(btrim(name_en)) between 1 and 100),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.service_type_routing (
  service_type   text primary key check (service_type in ('membership','project','financial_linkage','market','training','other')),
  department_key text references public.departments (key) on delete set null,
  updated_by     uuid,
  updated_at     timestamptz not null default now()
);
alter table public.departments          enable row level security;
alter table public.service_type_routing enable row level security;
revoke all on public.departments, public.service_type_routing from public, anon, authenticated;

-- 4. Service requests: routing and handling columns, indexes, append-only history.
alter table public.service_requests
  add column department_key text references public.departments (key) on delete set null,
  add column assigned_to    uuid references auth.users (id) on delete set null;
create index service_requests_status_created on public.service_requests (status, created_at);
create index service_requests_department on public.service_requests (department_key, status) where department_key is not null;

create function private.route_service_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select r.department_key into new.department_key from public.service_type_routing r where r.service_type = new.service_type;
  return new;
end $$;
create trigger service_requests_route before insert on public.service_requests
  for each row execute function private.route_service_request();

-- History is append-only and survives account removal (no FK, same pattern as audit_log).
create table public.service_request_events (
  id             bigint generated always as identity primary key,
  request_id     uuid not null,
  from_status    text,
  to_status      text not null,
  department_key text,
  note           text check (note is null or char_length(note) <= 500),
  changed_by     uuid,
  created_at     timestamptz not null default now()
);
create index service_request_events_request on public.service_request_events (request_id, created_at);
alter table public.service_request_events enable row level security;
revoke all on public.service_request_events from public, anon, authenticated;
create trigger service_request_events_append_only before update or delete on public.service_request_events
  for each row execute function private.block_mutation();

-- Members read the history of their OWN request.
create function public.get_my_service_request_events(p_id uuid)
returns table (to_status text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select e.to_status, e.note, e.created_at from public.service_request_events e
    where e.request_id = p_id and exists (select 1 from public.service_requests r where r.id = p_id and r.user_id = auth.uid())
    order by e.created_at, e.id;
end $$;

-- Staff: queue. Needs services.manage. Returns the requester's name only (contact details come from the member directory).
create function public.staff_list_service_requests(p_status text default null, p_department text default null, p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, reference text, service_type text, subject text, status text, stage text, department_key text, assigned_to uuid,
               requester_id uuid, requester_name text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('services.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.id, r.reference, r.service_type, r.subject, r.status, r.stage, r.department_key, r.assigned_to,
           r.user_id, p.full_name, r.created_at, r.updated_at
    from public.service_requests r left join public.profiles p on p.id = r.user_id
    where (p_status is null or r.status = p_status) and (p_department is null or r.department_key = p_department)
    order by r.created_at desc, r.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- Staff: change status, stage, department, assignee. Records a history event and an audit entry. Needs services.manage.
-- Argument meaning (no ambiguous NULL):
--   p_stage:       NULL keeps the stage; an empty/blank string clears it; otherwise sets it.
--   p_department:  NULL keeps the department; a key sets it; to clear it pass p_clear_department = true (with p_department NULL).
--   p_assigned_to: NULL keeps the assignee; a user id sets it; to clear it pass p_clear_assignee = true (with p_assigned_to NULL).
--   Passing a value together with its clear flag is refused ('conflicting_arguments').
-- An assignee must hold the services.manage permission now, checked exactly as private.has_permission does (an unrevoked staff_permissions row).
create function public.staff_update_service_request(p_id uuid, p_status text, p_stage text default null, p_department text default null,
                                                    p_assigned_to uuid default null, p_note text default null,
                                                    p_clear_department boolean default false, p_clear_assignee boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old  text;
  v_dept text;
begin
  if auth.uid() is null or not private.has_permission('services.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('submitted','in_review','in_progress','completed','rejected') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if (coalesce(p_clear_department, false) and p_department is not null) or (coalesce(p_clear_assignee, false) and p_assigned_to is not null) then
    raise exception 'conflicting_arguments' using errcode = '22023';
  end if;
  if p_department is not null and not exists (select 1 from public.departments d where d.key = p_department and d.active) then raise exception 'unknown_department' using errcode = '22023'; end if;
  if p_assigned_to is not null and not exists (
       select 1 from public.staff_permissions sp where sp.user_id = p_assigned_to and sp.permission = 'services.manage' and sp.revoked_at is null) then
    raise exception 'assignee_cannot_manage_requests' using errcode = '22023';
  end if;
  select r.status into v_old from public.service_requests r where r.id = p_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  update public.service_requests set
         status         = p_status,
         stage          = case when p_stage is null then stage else nullif(left(btrim(p_stage), 120), '') end,
         department_key = case when coalesce(p_clear_department, false) then null else coalesce(p_department, department_key) end,
         assigned_to    = case when coalesce(p_clear_assignee, false)   then null else coalesce(p_assigned_to, assigned_to) end,
         closed_at      = case when p_status in ('completed','rejected') then coalesce(closed_at, now()) else null end
   where id = p_id
   returning department_key into v_dept;
  insert into public.service_request_events (request_id, from_status, to_status, department_key, note, changed_by)
    values (p_id, v_old, p_status, v_dept, nullif(left(btrim(p_note), 500), ''), auth.uid());
  perform private.log_audit('service_request.update', 'service_request', p_id,
    jsonb_build_object('from', v_old, 'to', p_status, 'department_cleared', coalesce(p_clear_department, false), 'assignee_cleared', coalesce(p_clear_assignee, false),
                       'assignee_set', p_assigned_to is not null));
end $$;

-- Staff: map a request type to a department (reference.manage or services.manage).
create function public.staff_set_service_routing(p_service_type text, p_department text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_permission('reference.manage') or private.has_permission('services.manage')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_service_type not in ('membership','project','financial_linkage','market','training','other') then raise exception 'invalid_service_type' using errcode = '22023'; end if;
  if p_department is not null and not exists (select 1 from public.departments d where d.key = p_department and d.active) then raise exception 'unknown_department' using errcode = '22023'; end if;
  insert into public.service_type_routing (service_type, department_key, updated_by) values (p_service_type, p_department, auth.uid())
    on conflict (service_type) do update set department_key = excluded.department_key, updated_by = excluded.updated_by, updated_at = now();
  perform private.log_audit('service_routing.set', 'service_type_routing', null, jsonb_build_object('type', p_service_type, 'department', p_department));
end $$;

-- Staff: maintain the department list (reference.manage).
create function public.staff_upsert_department(p_key text, p_name_sw text, p_name_en text, p_active boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('reference.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.departments (key, name_sw, name_en, active) values (p_key, btrim(p_name_sw), btrim(p_name_en), coalesce(p_active, true))
    on conflict (key) do update set name_sw = excluded.name_sw, name_en = excluded.name_en, active = excluded.active;
  perform private.log_audit('department.upsert', 'department', null, jsonb_build_object('key', p_key));
end $$;

-- D-7 (5 Dec 2026): replace the applied 0007 submit function WITHOUT the 10-per-24-hours limit (same signature, return type and grants), and record the
-- initial 'submitted' history event. The request insert and the event insert run inside this one function call, i.e. one transaction: both or neither.
create or replace function public.submit_service_request(p_service_type text, p_subject text, p_description text default null)
returns table (id uuid, reference text)
language plpgsql security definer set search_path = '' as $$
declare
  v_year integer := extract(year from now())::integer;
  v_n    integer;
  v_id   uuid;
  v_ref  text;
  v_dept text;
  v_stat text;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if p_service_type is null or p_service_type not in ('membership', 'project', 'financial_linkage', 'market', 'training', 'other') then
    raise exception 'invalid_service_type' using errcode = '22023';
  end if;
  if p_subject is null or char_length(btrim(p_subject)) not between 3 and 150 then
    raise exception 'invalid_subject' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 2000 then
    raise exception 'invalid_description' using errcode = '22023';
  end if;
  insert into private.service_request_counter as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1
    returning c.last_value into v_n;
  v_ref := 'SRV/' || lpad(v_n::text, 4, '0') || '/' || v_year::text;
  insert into public.service_requests (reference, user_id, service_type, subject, description)
    values (v_ref, auth.uid(), p_service_type, btrim(p_subject), nullif(btrim(coalesce(p_description, '')), ''))
    returning public.service_requests.id, public.service_requests.department_key, public.service_requests.status into v_id, v_dept, v_stat;
  insert into public.service_request_events (request_id, from_status, to_status, department_key, note, changed_by)
    values (v_id, null, v_stat, v_dept, null, auth.uid());
  perform private.log_audit('service_request.submit', 'service_request', v_id, jsonb_build_object('type', p_service_type));
  return query select v_id, v_ref;
end $$;

revoke all on function public.get_my_service_request_events(uuid), public.staff_list_service_requests(text, text, integer, integer),
  public.staff_update_service_request(uuid, text, text, text, uuid, text, boolean, boolean), public.staff_set_service_routing(text, text),
  public.staff_upsert_department(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.get_my_service_request_events(uuid), public.staff_list_service_requests(text, text, integer, integer),
  public.staff_update_service_request(uuid, text, text, text, uuid, text, boolean, boolean), public.staff_set_service_routing(text, text),
  public.staff_upsert_department(text, text, text, boolean) to authenticated;

commit;
-- Rollback: see supabase/verification/0011_rollback.sql (restores the 0007 submit_service_request, drops everything added here, deletes the history).
