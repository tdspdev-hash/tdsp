-- 0017 Entrepreneurship module (Ujasiriamali na Maendeleo ya Biashara). APPLIED to DEV (tdsp-dev) 5 Dec 2026 as history version 20261205101509 (begin/commit not sent: the MCP tool wraps the migration in a transaction).
-- Roadmap/recommendation module requested by Ecky on 5 Dec 2026; NOT in the Phase 1 scope of document 03 (needs a change request before it counts toward TSh 350,000).
--
-- Adds: one table (businesses), one permission key (businesses.review), six functions.
-- Does NOT touch any existing table, policy or function. No document uploads, no fees, no new reference classifications:
--   business_type / business_structure / business_stage are GENERIC neutral options (not official TDSP classifications); industry is free text;
--   region, district and value chain link to the existing (currently empty) reference tables, so nothing is hard-coded.
-- Security pattern = 0013/0014: RLS on, no table grants, all access through SECURITY DEFINER functions with search_path = ''.
--   Members: active members only (any category: Kawaida, Hai, Premium), own rows only, cannot set verification fields, never see verification_notes.
--   Staff: private.has_permission('businesses.review'). Every state change is written with private.log_audit.
-- Verification status is separate from registration_type (formal / informal / other). Nothing is ever auto-verified.

begin;

insert into public.permissions (key, area, description) values
  ('businesses.review', 'businesses', 'Review and verify member business profiles')
on conflict (key) do nothing;

create table public.businesses (
  id                    uuid primary key default gen_random_uuid(),
  owner_user_id         uuid not null references auth.users (id) on delete restrict,
  business_name         text not null check (char_length(btrim(business_name)) between 2 and 200),
  business_description  text check (char_length(business_description) <= 1000),
  business_type         text check (business_type in ('production','processing','trading','services','mixed','other')),
  business_structure    text check (business_structure in ('sole_proprietor','partnership','company','cooperative','group','other')),
  business_stage        text check (business_stage in ('idea','startup','growing','established')),
  industry              text check (char_length(btrim(industry)) between 2 and 120),
  year_established      smallint check (year_established between 1900 and 2100),
  registration_type     text not null check (registration_type in ('formal','informal','other')),
  registration_authority text check (char_length(registration_authority) <= 200),
  registration_number   text check (char_length(registration_number) <= 80),
  registration_date     date,
  registration_note     text check (char_length(registration_note) <= 500),
  region_id             smallint references public.ref_regions (id) on delete restrict,
  district_id           integer  references public.ref_districts (id) on delete restrict,
  village_ward          text check (char_length(village_ward) <= 120),
  physical_address      text check (char_length(physical_address) <= 300),
  phone                 text check (phone ~ '^\+255[0-9]{9}$'),
  email                 text check (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  website               text check (website is null or (char_length(website) <= 200 and website ~* '^https?://[^\s]+$')),
  main_products         text check (char_length(main_products) <= 1000),
  target_customers      text check (char_length(target_customers) <= 500),
  number_of_employees   integer check (number_of_employees between 0 and 100000),
  value_chain_key       text references public.value_chains (key) on delete restrict,
  challenges            text check (char_length(challenges) <= 1000),
  verification_status   text not null default 'draft' check (verification_status in ('draft','submitted','under_review','verified','rejected','requires_changes')),
  member_feedback       text check (char_length(member_feedback) <= 1000),   -- shown to the owner
  verification_notes    text check (char_length(verification_notes) <= 1000), -- staff only: never returned by a member function
  submitted_at          timestamptz,
  reviewed_by           uuid,
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  deleted_at            timestamptz,
  check (verification_status <> 'verified' or (reviewed_by is not null and reviewed_at is not null)),
  check (verification_status = 'draft' or submitted_at is not null)
);
create index businesses_owner on public.businesses (owner_user_id, created_at desc) where deleted_at is null;
create index businesses_review_queue on public.businesses (verification_status, submitted_at) where verification_status in ('submitted','under_review');

alter table public.businesses enable row level security;
revoke all on public.businesses from public, anon, authenticated;  -- no policies and no grants: every access goes through the functions below
create trigger businesses_touch before update on public.businesses for each row execute function private.touch_updated_at();

-- Member: own businesses (one, or all). verification_notes and reviewer identity are NOT returned.
create function public.get_my_businesses(p_id uuid default null)
returns table (id uuid, business_name text, business_description text, business_type text, business_structure text, business_stage text, industry text,
               year_established smallint, registration_type text, registration_authority text, registration_number text, registration_date date, registration_note text,
               region_id smallint, district_id integer, village_ward text, physical_address text, phone text, email text, website text,
               main_products text, target_customers text, number_of_employees integer, value_chain_key text, challenges text,
               verification_status text, member_feedback text, submitted_at timestamptz, reviewed_at timestamptz, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    select b.id, b.business_name, b.business_description, b.business_type, b.business_structure, b.business_stage, b.industry,
           b.year_established, b.registration_type, b.registration_authority, b.registration_number, b.registration_date, b.registration_note,
           b.region_id, b.district_id, b.village_ward, b.physical_address, b.phone, b.email, b.website,
           b.main_products, b.target_customers, b.number_of_employees, b.value_chain_key, b.challenges,
           b.verification_status, b.member_feedback, b.submitted_at, b.reviewed_at, b.created_at, b.updated_at
      from public.businesses b
     where b.owner_user_id = auth.uid() and b.deleted_at is null and (p_id is null or b.id = p_id)
     order by b.updated_at desc, b.id
     limit 200;
end $$;

-- Member: create (p_id null) or edit a business. Only the whitelisted keys of p_data are read, so verification fields cannot be supplied.
-- Edit rules: draft, requires_changes and rejected stay as they are; a verified business that is edited returns to 'submitted' (needs re-review);
-- submitted and under_review businesses are locked while staff review them.
create function public.save_my_business(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_status text; v_region smallint; v_district integer; v_dreg smallint;
  v_name text := nullif(btrim(p_data->>'business_name'), '');
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'invalid_data' using errcode = '22023'; end if;
  if v_name is null then raise exception 'business_name_required' using errcode = '22023'; end if;
  v_region := nullif(p_data->>'region_id', '')::smallint;
  v_district := nullif(p_data->>'district_id', '')::integer;
  if v_district is not null then
    select d.region_id into v_dreg from public.ref_districts d where d.id = v_district;
    if not found or (v_region is not null and v_dreg <> v_region) then raise exception 'district_region_mismatch' using errcode = '22023'; end if;
  end if;

  if p_id is null then
    insert into public.businesses (owner_user_id, business_name, business_description, business_type, business_structure, business_stage, industry, year_established,
        registration_type, registration_authority, registration_number, registration_date, registration_note, region_id, district_id, village_ward, physical_address,
        phone, email, website, main_products, target_customers, number_of_employees, value_chain_key, challenges)
      values (auth.uid(), v_name, nullif(btrim(p_data->>'business_description'), ''), nullif(p_data->>'business_type', ''), nullif(p_data->>'business_structure', ''),
        nullif(p_data->>'business_stage', ''), nullif(btrim(p_data->>'industry'), ''), nullif(p_data->>'year_established', '')::smallint,
        coalesce(nullif(p_data->>'registration_type', ''), 'informal'), nullif(btrim(p_data->>'registration_authority'), ''), nullif(btrim(p_data->>'registration_number'), ''),
        nullif(p_data->>'registration_date', '')::date, nullif(btrim(p_data->>'registration_note'), ''), v_region, v_district, nullif(btrim(p_data->>'village_ward'), ''),
        nullif(btrim(p_data->>'physical_address'), ''), nullif(p_data->>'phone', ''), nullif(btrim(p_data->>'email'), ''), nullif(btrim(p_data->>'website'), ''),
        nullif(btrim(p_data->>'main_products'), ''), nullif(btrim(p_data->>'target_customers'), ''), nullif(p_data->>'number_of_employees', '')::integer,
        nullif(p_data->>'value_chain_key', ''), nullif(btrim(p_data->>'challenges'), ''))
      returning id into v_id;
    perform private.log_audit('business.create', 'business', v_id, '{}'::jsonb);
    return v_id;
  end if;

  select b.verification_status into v_status from public.businesses b where b.id = p_id and b.owner_user_id = auth.uid() and b.deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_status in ('submitted','under_review') then raise exception 'locked_under_review' using errcode = '55006'; end if;

  update public.businesses set
      business_name = v_name, business_description = nullif(btrim(p_data->>'business_description'), ''), business_type = nullif(p_data->>'business_type', ''),
      business_structure = nullif(p_data->>'business_structure', ''), business_stage = nullif(p_data->>'business_stage', ''), industry = nullif(btrim(p_data->>'industry'), ''),
      year_established = nullif(p_data->>'year_established', '')::smallint, registration_type = coalesce(nullif(p_data->>'registration_type', ''), 'informal'),
      registration_authority = nullif(btrim(p_data->>'registration_authority'), ''), registration_number = nullif(btrim(p_data->>'registration_number'), ''),
      registration_date = nullif(p_data->>'registration_date', '')::date, registration_note = nullif(btrim(p_data->>'registration_note'), ''),
      region_id = v_region, district_id = v_district, village_ward = nullif(btrim(p_data->>'village_ward'), ''), physical_address = nullif(btrim(p_data->>'physical_address'), ''),
      phone = nullif(p_data->>'phone', ''), email = nullif(btrim(p_data->>'email'), ''), website = nullif(btrim(p_data->>'website'), ''),
      main_products = nullif(btrim(p_data->>'main_products'), ''), target_customers = nullif(btrim(p_data->>'target_customers'), ''),
      number_of_employees = nullif(p_data->>'number_of_employees', '')::integer, value_chain_key = nullif(p_data->>'value_chain_key', ''), challenges = nullif(btrim(p_data->>'challenges'), ''),
      verification_status = case when v_status = 'verified' then 'submitted' else verification_status end,
      submitted_at = case when v_status = 'verified' then now() else submitted_at end,
      reviewed_by = case when v_status = 'verified' then null else reviewed_by end,
      reviewed_at = case when v_status = 'verified' then null else reviewed_at end
    where id = p_id;
  perform private.log_audit('business.update', 'business', p_id, jsonb_build_object('reverified', v_status = 'verified'));
  return p_id;
end $$;

-- Member: send the profile for TDSP review. Needs a complete profile; formal registration also needs authority and number. Informal activities need no certificate.
create function public.submit_my_business(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.businesses;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  select * into b from public.businesses x where x.id = p_id and x.owner_user_id = auth.uid() and x.deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if b.verification_status not in ('draft','requires_changes','rejected') then raise exception 'not_submittable' using errcode = '55006'; end if;
  if b.business_type is null or b.business_structure is null or b.business_stage is null or b.industry is null or b.main_products is null or b.physical_address is null
     or (b.registration_type = 'formal' and (b.registration_authority is null or b.registration_number is null)) then
    raise exception 'incomplete' using errcode = '22023';
  end if;
  update public.businesses set verification_status = 'submitted', submitted_at = now() where id = p_id;
  perform private.log_audit('business.submit', 'business', p_id, '{}'::jsonb);
end $$;

-- Staff: review queue.
create function public.staff_list_businesses(p_status text default null, p_limit integer default 50, p_offset integer default 0)
returns setof public.businesses
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('businesses.review') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.businesses b where b.deleted_at is null and b.verification_status <> 'draft' and (p_status is null or b.verification_status = p_status)
    order by b.submitted_at desc nulls last, b.id limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- Staff: decide. under_review (pick up), verified, rejected, requires_changes. Feedback to the member is mandatory for rejected and requires_changes.
create function public.staff_review_business(p_id uuid, p_decision text, p_feedback text default null, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if auth.uid() is null or not private.has_permission('businesses.review') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('under_review','verified','rejected','requires_changes') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_decision in ('rejected','requires_changes') and nullif(btrim(p_feedback), '') is null then raise exception 'feedback_required' using errcode = '22023'; end if;
  select b.verification_status into v_status from public.businesses b where b.id = p_id and b.deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_status not in ('submitted','under_review') then raise exception 'not_reviewable' using errcode = '55006'; end if;
  update public.businesses set verification_status = p_decision,
      member_feedback = case when p_decision = 'under_review' then member_feedback when p_decision = 'verified' then null else left(btrim(p_feedback), 1000) end,
      verification_notes = coalesce(left(nullif(btrim(p_notes), ''), 1000), verification_notes),
      reviewed_by = case when p_decision = 'under_review' then reviewed_by else auth.uid() end,
      reviewed_at = case when p_decision = 'under_review' then reviewed_at else now() end
    where id = p_id;
  perform private.log_audit('business.review', 'business', p_id, jsonb_build_object('decision', p_decision));
end $$;

revoke all on function public.get_my_businesses(uuid), public.save_my_business(uuid, jsonb), public.submit_my_business(uuid),
  public.staff_list_businesses(text, integer, integer), public.staff_review_business(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.get_my_businesses(uuid), public.save_my_business(uuid, jsonb), public.submit_my_business(uuid),
  public.staff_list_businesses(text, integer, integer), public.staff_review_business(uuid, text, text, text) to authenticated;

commit;
