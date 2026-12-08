-- TDSP 0021_agents -- APPLIED to DEV 7 Dec 2026 (version 20261207205439). NOT applied to PROD. Change request: docs/markdown-files/22-change-requests.md (Wakala).
-- Adds agents (Wakala) who register people on their behalf, at most 50 each, and see only those people.
-- Agents are NOT in user_roles: private.is_staff_or_admin() is true for any row there.
-- Existing data is not changed. One check constraint is widened; three functions are split so the agent path
-- reuses the same rules (their behaviour for members is unchanged); one trigger is added.

insert into public.permissions (key, area, description) values
  ('agents.manage', 'agents', 'Appoint agents, suspend them and move the people they registered')
on conflict (key) do nothing;

create table public.agents (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  status       text not null default 'active' check (status in ('active', 'suspended', 'ended')),
  appointed_by uuid not null,
  appointed_at timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger agents_touch before update on public.agents for each row execute function private.touch_updated_at();

create table public.agent_assignments (
  id            uuid primary key default gen_random_uuid(),
  agent_id      uuid not null references public.agents (user_id) on delete restrict,
  client_id     uuid not null references auth.users (id) on delete cascade,
  consent_at    timestamptz not null,
  registered_at timestamptz not null default now(),
  ended_at      timestamptz,
  ended_by      uuid,
  end_reason    text check (end_reason is null or char_length(end_reason) <= 500),
  check (agent_id <> client_id)
);
create unique index agent_assignments_one_open on public.agent_assignments (client_id) where ended_at is null;
create index agent_assignments_agent on public.agent_assignments (agent_id, ended_at);
create index agent_assignments_client on public.agent_assignments (client_id);

-- No browser access to either table: only the functions below.
alter table public.agents enable row level security;
alter table public.agent_assignments enable row level security;
revoke all on public.agents, public.agent_assignments from public, anon, authenticated;

-- An agent-assisted application has its own source.
alter table public.membership_applications drop constraint membership_applications_auth_method_check;
alter table public.membership_applications add constraint membership_applications_auth_method_check
  check (auth_method in ('email', 'phone', 'agent_assisted'));

-- Whoever registered a person never decides that person's application.
create function private.block_agent_self_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.reviewed_by is not null and exists (
    select 1 from public.agent_assignments a where a.client_id = new.user_id and a.agent_id = new.reviewed_by
  ) then
    raise exception 'agent_cannot_review' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger membership_applications_agent_review before update on public.membership_applications
  for each row execute function private.block_agent_self_review();

---------------------------------------------------------------------------------------------------------------
-- Shared rules, split out of the existing member functions so members and agents cannot drift apart.

create function private.take_application(p_uid uuid, p_applicant_type text, p_applicant_type_other text, p_occupation text, p_is_adult boolean, p_source text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user auth.users%rowtype; v_profile public.profiles%rowtype; v_meta jsonb;
  v_dob date; v_min_age int; v_type text; v_other text; v_occ text;
  v_email text; v_method text; v_phone text; v_phone_ok boolean := false;
  v_id uuid; v_reference text;
begin
  select * into v_user from auth.users where id = p_uid;
  if not found then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into v_profile from public.profiles where id = p_uid;
  if not found
     or char_length(coalesce(v_profile.full_name, '')) < 3
     or v_profile.phone is null
     or v_profile.gender is null or v_profile.gender not in ('male', 'female')
     or v_profile.region is null or v_profile.district is null or v_profile.ward is null then
    raise exception 'profile_incomplete' using errcode = '22023';
  end if;
  v_meta := coalesce(v_user.raw_user_meta_data, '{}'::jsonb);
  v_type := coalesce(nullif(btrim(p_applicant_type), ''), v_meta ->> 'applicant_type');
  if v_type is null or v_type not in ('farmer', 'livestock_keeper', 'fisher', 'entrepreneur', 'group', 'company_institution', 'other') then
    raise exception 'invalid_applicant_type' using errcode = '22023';
  end if;
  if v_type = 'other' then
    v_other := left(nullif(btrim(coalesce(p_applicant_type_other, v_meta ->> 'applicant_type_other')), ''), 100);
    if v_other is null then raise exception 'applicant_type_other_required' using errcode = '22023'; end if;
  end if;
  v_occ := left(nullif(btrim(coalesce(p_occupation, v_profile.occupation)), ''), 200);
  if coalesce(p_is_adult, case when v_meta ->> 'adult' = 'true' then true end) is distinct from true then
    raise exception 'adult_required' using errcode = '22023';
  end if;
  select d.date_of_birth into v_dob from public.applicant_private_details d
  where d.user_id = p_uid and d.date_of_birth is not null and d.id_number is not null and d.photo_path is not null;
  if not found then raise exception 'private_details_incomplete' using errcode = '22023'; end if;
  select nullif(s.value, '')::int into v_min_age from public.membership_settings s where s.key = 'minimum_age_years';
  if v_min_age is null then raise exception 'minimum_age_not_configured' using errcode = '22023'; end if;
  if extract(year from age(current_date, v_dob))::int < v_min_age then raise exception 'under_minimum_age' using errcode = '22023'; end if;

  if p_source = 'agent_assisted' then
    v_method := 'agent_assisted'; v_email := lower(nullif(btrim(coalesce(v_user.email, '')), '')); v_phone := v_profile.phone;
  elsif v_profile.email_verified_at is not null and v_user.email is not null then
    v_method := 'email'; v_email := lower(btrim(v_user.email)); v_phone := v_profile.phone;
  else
    v_method := 'phone'; v_email := null; v_phone := '+' || ltrim(v_user.phone, '+'); v_phone_ok := true;
  end if;

  if exists (select 1 from public.memberships m where m.user_id = p_uid and m.status in ('active', 'suspended'))
     or exists (select 1 from public.membership_applications a where a.user_id = p_uid and a.status = 'submitted') then
    raise exception 'application_exists' using errcode = '23505';
  end if;
  v_reference := 'APP-' || to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.membership_applications (reference, user_id, full_name, gender, phone, phone_verified, email, auth_method,
    region, district, ward, village, occupation, applicant_type, applicant_type_other, is_adult)
  values (v_reference, p_uid, btrim(v_profile.full_name), v_profile.gender, v_phone, v_phone_ok, v_email, v_method,
    btrim(v_profile.region), btrim(v_profile.district), btrim(v_profile.ward), nullif(btrim(v_profile.village), ''), v_occ, v_type, v_other, true)
  returning id into v_id;
  update public.applicant_private_details set locked_at = now() where user_id = p_uid;
  perform private.log_audit('membership.submitted', 'membership_application', v_id, jsonb_build_object('source', v_method));
  return v_reference;
end $$;

create or replace function public.submit_membership_application(p_applicant_type text default null, p_applicant_type_other text default null, p_occupation text default null, p_is_adult boolean default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));
  if not exists (select 1 from public.profiles pr where pr.id = v_uid and pr.email_verified_at is not null)
     and not exists (select 1 from auth.users u where u.id = v_uid and u.phone_confirmed_at is not null) then
    raise exception 'identity_unverified' using errcode = '42501';
  end if;
  return private.take_application(v_uid, p_applicant_type, p_applicant_type_other, p_occupation, p_is_adult, null);
end $$;

create function private.member_access(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s record; ents jsonb := '[]'::jsonb;
begin
  select * into s from private.membership_state(p_uid);
  if not found then return jsonb_build_object('status', 'none'); end if;
  if s.status = 'active' then
    select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'access', k.access, 'usage_limit', k.usage_limit, 'limit_period', k.limit_period) order by k.key), '[]'::jsonb)
      into ents from (
        select 'member.profile'::text as key, 'unlimited'::text as access, null::integer as usage_limit, null::text as limit_period
        union all
        select * from (
          select distinct on (e.entitlement_key) e.entitlement_key, e.access, e.usage_limit, e.limit_period
          from public.category_entitlements e
          where e.approved and private.category_rank(e.category) <= private.category_rank(s.category)
            and (e.effective_from is null or e.effective_from <= current_date)
            and (e.effective_to is null or e.effective_to >= current_date)
          order by e.entitlement_key, private.category_rank(e.category) desc) best) k;
  end if;
  return jsonb_build_object('status', s.status, 'member_number', s.member_number, 'category', s.category,
    'valid_from', s.valid_from, 'valid_until', s.valid_until, 'approved_at', s.approved_at, 'applied_at', s.applied_at, 'entitlements', ents);
end $$;

create or replace function public.get_my_member_access()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return private.member_access(auth.uid());
end $$;

create function private.create_service_request(p_uid uuid, p_service_type text, p_subject text, p_description text)
returns table (id uuid, reference text)
language plpgsql security definer set search_path = '' as $$
declare v_year integer := extract(year from now())::integer; v_n integer; v_id uuid; v_ref text; v_dept text; v_stat text;
begin
  if not exists (select 1 from private.membership_state(p_uid) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if p_service_type is null or p_service_type not in ('membership', 'project', 'financial_linkage', 'market', 'training', 'other') then
    raise exception 'invalid_service_type' using errcode = '22023';
  end if;
  if p_subject is null or char_length(btrim(p_subject)) not between 3 and 150 then raise exception 'invalid_subject' using errcode = '22023'; end if;
  if p_description is not null and char_length(p_description) > 2000 then raise exception 'invalid_description' using errcode = '22023'; end if;
  insert into private.service_request_counter as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1 returning c.last_value into v_n;
  v_ref := 'SRV/' || lpad(v_n::text, 4, '0') || '/' || v_year::text;
  insert into public.service_requests (reference, user_id, service_type, subject, description)
    values (v_ref, p_uid, p_service_type, btrim(p_subject), nullif(btrim(coalesce(p_description, '')), ''))
    returning public.service_requests.id, public.service_requests.department_key, public.service_requests.status into v_id, v_dept, v_stat;
  insert into public.service_request_events (request_id, from_status, to_status, department_key, note, changed_by)
    values (v_id, null, v_stat, v_dept, null, auth.uid());
  perform private.log_audit('service_request.submit', 'service_request', v_id, jsonb_build_object('type', p_service_type, 'for', p_uid));
  return query select v_id, v_ref;
end $$;

create or replace function public.submit_service_request(p_service_type text, p_subject text, p_description text default null)
returns table (id uuid, reference text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query select * from private.create_service_request(auth.uid(), p_service_type, p_subject, p_description);
end $$;

---------------------------------------------------------------------------------------------------------------
-- Agent rules.

create function private.agent_limit() returns integer language sql immutable set search_path = '' as $$ select 50 $$;

create function private.is_active_agent(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.agents a join public.profiles p on p.id = a.user_id
                 where a.user_id = p_user and a.status = 'active' and p.email_verified_at is not null)
$$;

create function private.agent_people(p_agent uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.agent_assignments where agent_id = p_agent and ended_at is null
$$;

-- The one ownership check. An unknown person and someone else's person give the same answer.
create function private.require_client(p_client uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_active_agent(auth.uid()) or not exists (
    select 1 from public.agent_assignments a where a.agent_id = auth.uid() and a.client_id = p_client and a.ended_at is null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create function public.get_my_agent_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_status text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select a.status into v_status from public.agents a where a.user_id = auth.uid();
  if v_status = 'active' and not private.is_active_agent(auth.uid()) then v_status := null; end if;
  return jsonb_build_object('status', coalesce(v_status, 'none'), 'people', private.agent_people(auth.uid()), 'limit', private.agent_limit());
end $$;

create function public.agent_list_clients()
returns table (client_id uuid, full_name text, phone text, registered_at timestamptz, application_reference text, application_status text, member_number text, member_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_active_agent(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select s.client_id, p.full_name, p.phone, s.registered_at, a.reference, a.status, m.member_number, m.status
    from public.agent_assignments s
    join public.profiles p on p.id = s.client_id
    left join lateral (select x.reference, x.status from public.membership_applications x where x.user_id = s.client_id order by x.created_at desc limit 1) a on true
    left join lateral (select x.member_number, x.status from private.membership_state(s.client_id) x) m on true
    where s.agent_id = auth.uid() and s.ended_at is null
    order by s.registered_at desc, s.client_id;
end $$;

create function public.agent_client_overview(p_client uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.require_client(p_client);
  select jsonb_build_object(
    'profile', (select jsonb_build_object('full_name', p.full_name, 'phone', p.phone, 'gender', p.gender, 'region', p.region, 'district', p.district,
                  'ward', p.ward, 'village', p.village, 'occupation', p.occupation, 'email', u.email)
                from public.profiles p join auth.users u on u.id = p.id where p.id = p_client),
    'access', private.member_access(p_client),
    'application', (select jsonb_build_object('reference', a.reference, 'status', a.status, 'review_note', a.review_note, 'created_at', a.created_at, 'reviewed_at', a.reviewed_at)
                    from public.membership_applications a where a.user_id = p_client order by a.created_at desc limit 1),
    -- Presence only. Identification numbers and photographs are never returned to an agent.
    'details', (select jsonb_build_object('date_of_birth', coalesce(d.date_of_birth is not null, false), 'identification', coalesce(d.id_number is not null, false), 'photo', coalesce(d.photo_path is not null, false))
                from (select 1) x left join public.applicant_private_details d on d.user_id = p_client),
    'notifications', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]'::jsonb) from (
                      select id, category, title, body, link, created_at, read_at from public.member_notifications where user_id = p_client order by created_at desc limit 50) n),
    'requests', (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) from (
                  select id, reference, service_type, subject, status, stage, created_at, updated_at, closed_at from public.service_requests where user_id = p_client order by created_at desc limit 100) q)
  ) into r;
  perform private.log_audit('agent.client_viewed', 'agent_client', p_client);
  return r;
end $$;

create function public.agent_owns_client(p_client uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_client(p_client);
  return true;
end $$;

create function public.agent_update_client_profile(p_client uuid, p_full_name text, p_gender text, p_region text, p_district text, p_ward text, p_village text, p_occupation text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_fixed boolean;
begin
  perform private.require_client(p_client);
  if char_length(btrim(coalesce(p_full_name, ''))) not between 3 and 200 or p_gender is null or p_gender not in ('male', 'female')
     or btrim(coalesce(p_region, '')) = '' or btrim(coalesce(p_district, '')) = '' or btrim(coalesce(p_ward, '')) = '' then
    raise exception 'invalid_profile' using errcode = '22023';
  end if;
  -- Name and gender are fixed once an application relies on them; the phone number is never changed here.
  v_fixed := exists (select 1 from public.membership_applications a where a.user_id = p_client and a.status in ('submitted', 'approved'));
  update public.profiles set
    full_name = case when v_fixed then full_name else btrim(p_full_name) end,
    gender = case when v_fixed then gender else p_gender end,
    region = left(btrim(p_region), 100), district = left(btrim(p_district), 100), ward = left(btrim(p_ward), 100),
    village = nullif(left(btrim(coalesce(p_village, '')), 100), ''), occupation = nullif(left(btrim(coalesce(p_occupation, '')), 200), '')
  where id = p_client;
  perform private.log_audit('agent.profile_updated', 'agent_client', p_client);
end $$;

create function public.agent_submit_application(p_client uuid, p_applicant_type text, p_applicant_type_other text, p_occupation text, p_is_adult boolean)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_client(p_client);
  perform pg_advisory_xact_lock(hashtextextended('membership:' || p_client::text, 0));
  return private.take_application(p_client, p_applicant_type, p_applicant_type_other, p_occupation, p_is_adult, 'agent_assisted');
end $$;

create function public.agent_submit_service_request(p_client uuid, p_service_type text, p_subject text, p_description text default null)
returns table (id uuid, reference text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_client(p_client);
  return query select * from private.create_service_request(p_client, p_service_type, p_subject, p_description);
end $$;

---------------------------------------------------------------------------------------------------------------
-- Server only (service role): creating a person needs the Auth admin API, which no browser may call.

create function public.agent_check_new_person(p_agent uuid, p_phone text, p_id_type text, p_id_number text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active_agent(p_agent) then return 'not_agent'; end if;
  if private.agent_people(p_agent) >= private.agent_limit() then return 'limit'; end if;
  if exists (select 1 from public.profiles where phone = p_phone) or exists (select 1 from auth.users where phone = ltrim(p_phone, '+')) then return 'phone_used'; end if;
  if p_id_number is not null and exists (select 1 from public.applicant_private_details where id_type = p_id_type and upper(id_number) = upper(btrim(p_id_number))) then return 'id_used'; end if;
  return 'ok';
end $$;

create function public.agent_link_client(p_agent uuid, p_client uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Per-agent lock: two simultaneous registrations cannot both take the 50th place.
  perform pg_advisory_xact_lock(hashtextextended('agent:' || p_agent::text, 0));
  if not private.is_active_agent(p_agent) then raise exception 'not_agent' using errcode = '42501'; end if;
  if private.agent_people(p_agent) >= private.agent_limit() then raise exception 'agent_limit' using errcode = '54000'; end if;
  -- Only an account created moments ago can be linked: an agent can never claim an existing person.
  if not exists (select 1 from auth.users u where u.id = p_client and u.created_at > now() - interval '10 minutes')
     or exists (select 1 from public.user_roles where user_id = p_client)
     or exists (select 1 from public.agent_assignments where client_id = p_client)
     or exists (select 1 from public.membership_applications where user_id = p_client) then
    raise exception 'not_new_person' using errcode = '42501';
  end if;
  insert into public.agent_assignments (agent_id, client_id, consent_at) values (p_agent, p_client, now());
  perform private.log_audit('agent.person_registered', 'agent_client', p_client, jsonb_build_object('agent', p_agent, 'source', 'agent_assisted'));
end $$;

create function public.agent_register_client_photo(p_agent uuid, p_client uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_meta jsonb;
begin
  if not private.is_active_agent(p_agent) or not exists (select 1 from public.agent_assignments where agent_id = p_agent and client_id = p_client and ended_at is null) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if private.details_locked(p_client) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_path is null or p_path !~ ('^' || p_client::text || '/[0-9a-f-]{36}\.(jpg|png)$') then raise exception 'invalid_photo_path' using errcode = '22023'; end if;
  select o.metadata into v_meta from storage.objects o where o.bucket_id = 'applicant-photos' and o.name = p_path;
  if not found then raise exception 'photo_not_found' using errcode = '22023'; end if;
  if coalesce(v_meta ->> 'mimetype', '') not in ('image/jpeg', 'image/png') or coalesce((v_meta ->> 'size')::bigint, 0) not between 1 and 5242880 then
    raise exception 'invalid_photo_file' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, photo_path, photo_uploaded_at, photo_content_type, photo_size_bytes)
  values (p_client, p_path, now(), v_meta ->> 'mimetype', (v_meta ->> 'size')::bigint)
  on conflict (user_id) do update set photo_path = excluded.photo_path, photo_uploaded_at = excluded.photo_uploaded_at,
    photo_content_type = excluded.photo_content_type, photo_size_bytes = excluded.photo_size_bytes;
  perform private.log_audit('agent.photo_added', 'agent_client', p_client, jsonb_build_object('agent', p_agent));
end $$;

---------------------------------------------------------------------------------------------------------------
-- Administration (permission agents.manage).

create function private.require_agent_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('agents.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create function public.admin_list_agents()
returns table (user_id uuid, full_name text, phone text, status text, appointed_at timestamptz, people integer, people_limit integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_agent_admin();
  return query
    select a.user_id, p.full_name, p.phone, a.status, a.appointed_at, private.agent_people(a.user_id), private.agent_limit()
    from public.agents a left join public.profiles p on p.id = a.user_id order by a.appointed_at desc;
end $$;

create function public.admin_list_agent_clients(p_agent uuid)
returns table (client_id uuid, full_name text, phone text, registered_at timestamptz, application_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_agent_admin();
  return query
    select s.client_id, p.full_name, p.phone, s.registered_at,
           (select x.status from public.membership_applications x where x.user_id = s.client_id order by x.created_at desc limit 1)
    from public.agent_assignments s join public.profiles p on p.id = s.client_id
    where s.agent_id = p_agent and s.ended_at is null order by s.registered_at desc;
end $$;

create function public.admin_appoint_agent(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  perform private.require_agent_admin();
  select u.id into v_user from auth.users u join public.profiles p on p.id = u.id
    where lower(u.email) = lower(btrim(p_email)) and p.email_verified_at is not null;
  if v_user is null then raise exception 'no_verified_account' using errcode = 'P0002'; end if;
  if v_user = auth.uid() then raise exception 'not_yourself' using errcode = '42501'; end if;
  insert into public.agents (user_id, appointed_by) values (v_user, auth.uid())
    on conflict (user_id) do update set status = 'active';
  perform private.log_audit('agent.appointed', 'agent', v_user);
  return v_user;
end $$;

create function public.admin_set_agent_status(p_agent uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_agent_admin();
  if p_status not in ('active', 'suspended', 'ended') or char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  update public.agents set status = p_status where user_id = p_agent;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.log_audit('agent.status_' || p_status, 'agent', p_agent, jsonb_build_object('reason', left(btrim(p_reason), 500)));
end $$;

-- p_new_agent null releases the person from agent care.
create function public.admin_reassign_client(p_client uuid, p_new_agent uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.agent_assignments%rowtype;
begin
  perform private.require_agent_admin();
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'invalid' using errcode = '22023'; end if;
  if p_new_agent is not null then
    perform pg_advisory_xact_lock(hashtextextended('agent:' || p_new_agent::text, 0));
    if not private.is_active_agent(p_new_agent) then raise exception 'not_agent' using errcode = '22023'; end if;
    if private.agent_people(p_new_agent) >= private.agent_limit() then raise exception 'agent_limit' using errcode = '54000'; end if;
  end if;
  select * into v_old from public.agent_assignments where client_id = p_client and ended_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_old.agent_id = p_new_agent then raise exception 'invalid' using errcode = '22023'; end if;
  update public.agent_assignments set ended_at = now(), ended_by = auth.uid(), end_reason = left(btrim(p_reason), 500) where id = v_old.id;
  if p_new_agent is not null then
    insert into public.agent_assignments (agent_id, client_id, consent_at) values (p_new_agent, p_client, v_old.consent_at);
  end if;
  perform private.log_audit('agent.person_moved', 'agent_client', p_client, jsonb_build_object('from', v_old.agent_id, 'to', p_new_agent, 'reason', left(btrim(p_reason), 500)));
end $$;

---------------------------------------------------------------------------------------------------------------
-- Grants: private helpers to nobody; server functions to service_role only; the rest to signed-in people
-- (each one checks the caller itself).

revoke all on function private.block_agent_self_review(), private.take_application(uuid, text, text, text, boolean, text),
  private.member_access(uuid), private.create_service_request(uuid, text, text, text), private.agent_limit(), private.is_active_agent(uuid),
  private.agent_people(uuid), private.require_client(uuid), private.require_agent_admin() from public, anon, authenticated;

revoke all on function public.agent_check_new_person(uuid, text, text, text), public.agent_link_client(uuid, uuid),
  public.agent_register_client_photo(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.agent_check_new_person(uuid, text, text, text), public.agent_link_client(uuid, uuid),
  public.agent_register_client_photo(uuid, uuid, text) to service_role;

revoke all on function public.get_my_agent_state(), public.agent_list_clients(), public.agent_client_overview(uuid), public.agent_owns_client(uuid),
  public.agent_update_client_profile(uuid, text, text, text, text, text, text, text), public.agent_submit_application(uuid, text, text, text, boolean),
  public.agent_submit_service_request(uuid, text, text, text), public.admin_list_agents(), public.admin_list_agent_clients(uuid),
  public.admin_appoint_agent(text), public.admin_set_agent_status(uuid, text, text), public.admin_reassign_client(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.get_my_agent_state(), public.agent_list_clients(), public.agent_client_overview(uuid), public.agent_owns_client(uuid),
  public.agent_update_client_profile(uuid, text, text, text, text, text, text, text), public.agent_submit_application(uuid, text, text, text, boolean),
  public.agent_submit_service_request(uuid, text, text, text), public.admin_list_agents(), public.admin_list_agent_clients(uuid),
  public.admin_appoint_agent(text), public.admin_set_agent_status(uuid, text, text), public.admin_reassign_client(uuid, uuid, text) to authenticated;
