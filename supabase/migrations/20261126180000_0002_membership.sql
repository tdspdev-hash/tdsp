-- TDSP 0002_membership -- REVISED 1 Dec 2026 (Phase A). APPLIED to the live project on 1 Dec 2026 (version 20261201124529) after 0003, by Ecky's instruction, through the Supabase MCP; verified read-only. minimum_age_years is NOT configured, so submission fails closed. Behaviour tests have NOT been run.
-- Scope: Phase 1 membership only: application, Application ID, admin decision, Member ID.
-- Depends on 0001_identity (profiles, user_roles, private.has_role, private.log_audit,
-- private.touch_updated_at) AND, since 1 Dec 2026, on 0003_applicant_private_details: the submit function
-- refuses an application until date of birth, identification and photograph are on file. APPLY ORDER:
-- 0001 (applied) -> 0003 -> 0002. 0004 (applied) is independent.
--
-- What changed from the 26 Nov draft (see docs/markdown-files/20-membership-phase-a-security-review.md):
--   * NO anonymous access. Submit requires a signed-in, VERIFIED identity; user_id is NOT NULL.
--   * The public status-check function is removed (applicants read their own row through RLS).
--   * The per-phone "open application" index is removed: it let anyone block a phone number and
--     its error revealed that a number had applied. One open application per USER instead.
--   * requested_category, the three "understands" declarations, consent and declaration_version
--     are not collected until TDSP approves prices and wording (add by a later migration).
--     requested_category stays as an optional, unused column so the dashboard code is unchanged.
--   * Personal details come from the caller's own profile and Auth record, not from the request.
--   * Applicants cannot read reviewed_by / approved_by (column-level grants).
--   * Phase B ready: auth_method ('email' | 'phone'), nullable email, phone_verified. Phone OTP
--     sign-in later needs NO schema change here; only the sign-up/sign-in code and the Auth settings.
--
-- Decisions used (TDSP answers relayed 26 Nov 2026): Member ID TDSP/0001/2026; applicants 18+;
-- admins approve. Collected in 0003 and required before submit: date of birth, ID number, passport photo. Deliberately absent: fees, payments,
-- binding terms, signatures, card.
--
-- Write model: NO client insert/update/delete. Every write goes through the two SECURITY DEFINER
-- functions below, and neither is callable without login.
--
-- Run as role `postgres` (Dashboard SQL Editor). One transaction.

begin;

-- ============================================================================
-- 1. Applications (restricted personal data)
-- ============================================================================
create table public.membership_applications (
  id                   uuid primary key default gen_random_uuid(),
  reference            text not null unique,
  user_id              uuid not null references auth.users (id) on delete restrict,
  full_name            text not null check (char_length(full_name) between 3 and 200),
  gender               text not null check (gender in ('male', 'female')),
  phone                text not null check (phone ~ '^\+255[0-9]{9}$'),
  phone_verified       boolean not null default false,   -- true only for a verified Auth phone (Phase B)
  email                text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  auth_method          text not null check (auth_method in ('email', 'phone')),
  region               text not null check (char_length(region)   between 1 and 100),
  district             text not null check (char_length(district) between 1 and 100),
  ward                 text not null check (char_length(ward)     between 1 and 100),
  village              text check (char_length(village) <= 100),
  occupation           text check (char_length(occupation) <= 200),
  applicant_type       text not null check (applicant_type in
                         ('farmer', 'livestock_keeper', 'fisher', 'entrepreneur',
                          'group', 'company_institution', 'other')),
  applicant_type_other text check (char_length(applicant_type_other) <= 100),
  requested_category   text check (requested_category in ('kawaida', 'hai', 'premium')),  -- reserved; not collected yet
  is_adult             boolean not null check (is_adult),
  status               text not null default 'submitted'
                         check (status in ('submitted', 'needs_correction', 'approved', 'rejected')),
  review_note          text check (char_length(review_note) <= 1000),   -- shown to the applicant
  reviewed_by          uuid,                                            -- NOT readable by applicants
  reviewed_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (applicant_type <> 'other' or applicant_type_other is not null),
  check (auth_method <> 'email' or email is not null),
  check (status = 'submitted' or reviewed_at is not null)
);
comment on table public.membership_applications is 'Membership applications. Restricted personal data. Written only by definer functions; always linked to a verified Auth user.';

-- One open (submitted) application per user; also closes the double-submit race.
create unique index membership_applications_open_user on public.membership_applications (user_id)
  where status = 'submitted';
create index membership_applications_status_idx on public.membership_applications (status, created_at desc);
create index membership_applications_user_idx on public.membership_applications (user_id);

create trigger membership_applications_touch before update on public.membership_applications
  for each row execute function private.touch_updated_at();

-- ============================================================================
-- 2. Memberships: an active row is what makes someone a Member
-- ============================================================================
create table public.memberships (
  id             uuid primary key default gen_random_uuid(),
  member_number  text not null unique check (member_number ~ '^TDSP/[0-9]{4,}/[0-9]{4}$'),
  application_id uuid not null unique references public.membership_applications (id) on delete restrict,
  user_id        uuid not null references auth.users (id) on delete restrict,
  status         text not null default 'active' check (status in ('active', 'suspended', 'ended')),
  approved_by    uuid not null,                                  -- NOT readable by members
  approved_at    timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index memberships_one_active_per_user on public.memberships (user_id)
  where status in ('active', 'suspended');

create trigger memberships_touch before update on public.memberships
  for each row execute function private.touch_updated_at();

-- ============================================================================
-- 3. Member number counter. One continuous sequence; the year is a label.
--    OPEN: whether numbering restarts each year, and the first number if paper
--    members already hold numbers (set last_value before the first approval).
-- ============================================================================
create table private.member_number_counter (
  only_row   boolean primary key default true check (only_row),
  last_value integer not null default 0 check (last_value >= 0)
);
insert into private.member_number_counter default values;
revoke all on private.member_number_counter from public, anon, authenticated;

-- ============================================================================
-- 4. Grants and RLS: owner reads own rows, admin reads all. Staff read nothing yet.
--    Column-level SELECT keeps reviewer / approver account IDs away from applicants.
--    Callers must list columns (select *) will be refused. Admin screens will use a
--    definer function later.
-- ============================================================================
-- Membership rules that TDSP decides (no value is invented here). Empty until approved. After TDSP approves the minimum
-- age (D22), Ecky enters it once in the SQL Editor, for example:
--   insert into public.membership_settings (key, value) values ('minimum_age_years', '<the approved number>');
-- No API access at all: only the definer functions read it.
create table public.membership_settings (
  key        text primary key check (key in ('minimum_age_years')),
  value      text not null check (value ~ '^[0-9]{1,2}$'),
  updated_at timestamptz not null default now()
);
alter table public.membership_settings enable row level security;
revoke all on public.membership_settings from public, anon, authenticated;

alter table public.membership_applications enable row level security;
alter table public.memberships             enable row level security;
revoke all on public.membership_applications, public.memberships from public, anon, authenticated;
grant select (id, reference, user_id, full_name, gender, phone, phone_verified, email, auth_method,
              region, district, ward, village, occupation, applicant_type, applicant_type_other,
              requested_category, is_adult, status, review_note, reviewed_at, created_at, updated_at)
  on public.membership_applications to authenticated;
grant select (id, member_number, application_id, user_id, status, approved_at, updated_at)
  on public.memberships to authenticated;

create policy membership_applications_select_own on public.membership_applications
  for select to authenticated using (user_id = (select auth.uid()));
create policy membership_applications_select_admin on public.membership_applications
  for select to authenticated using ((select private.has_role('admin')));
create policy memberships_select_own on public.memberships
  for select to authenticated using (user_id = (select auth.uid()));
create policy memberships_select_admin on public.memberships
  for select to authenticated using ((select private.has_role('admin')));

-- ============================================================================
-- 5. Submit (signed in only). Returns the Application ID.
--    Identity: the caller must have a CONFIRMED email (Phase A) or a CONFIRMED phone (Phase B).
--    Name, phone and location come from the caller's own profile; the email from Auth; the
--    applicant type and age confirmation from the optional arguments, else from the sign-up data.
--    Raises (callers must not show raw messages):
--      not_authenticated, identity_unverified, profile_incomplete, invalid_applicant_type,
--      applicant_type_other_required, adult_required, private_details_incomplete,
--      minimum_age_not_configured, under_minimum_age, application_exists
-- ============================================================================
create function public.submit_membership_application(
  p_applicant_type       text default null,
  p_applicant_type_other text default null,
  p_occupation           text default null,
  p_is_adult             boolean default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid       uuid := auth.uid();
  v_dob       date;
  v_min_age   int;
  v_user      auth.users%rowtype;
  v_profile   public.profiles%rowtype;
  v_meta      jsonb;
  v_type      text;
  v_other     text;
  v_occ       text;
  v_adult     boolean;
  v_email     text;
  v_method    text;
  v_phone     text;
  v_phone_ok  boolean := false;
  v_id        uuid;
  v_reference text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Serialise this user's submit and review.
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));

  select * into v_user from auth.users where id = v_uid;
  if not found then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_user.email_confirmed_at is null and v_user.phone_confirmed_at is null then
    raise exception 'identity_unverified' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found
     or char_length(coalesce(v_profile.full_name, '')) < 3
     or v_profile.phone is null
     or v_profile.gender is null or v_profile.gender not in ('male', 'female')
     or v_profile.region is null or v_profile.district is null or v_profile.ward is null then
    raise exception 'profile_incomplete' using errcode = '22023';
  end if;

  v_meta := coalesce(v_user.raw_user_meta_data, '{}'::jsonb);   -- the applicant's own sign-up answers

  v_type := coalesce(nullif(btrim(p_applicant_type), ''), v_meta ->> 'applicant_type');
  if v_type is null or v_type not in ('farmer', 'livestock_keeper', 'fisher', 'entrepreneur',
                                      'group', 'company_institution', 'other') then
    raise exception 'invalid_applicant_type' using errcode = '22023';
  end if;
  if v_type = 'other' then
    v_other := left(nullif(btrim(coalesce(p_applicant_type_other, v_meta ->> 'applicant_type_other')), ''), 100);
    if v_other is null then
      raise exception 'applicant_type_other_required' using errcode = '22023';
    end if;
  end if;

  v_occ := left(nullif(btrim(coalesce(p_occupation, v_profile.occupation)), ''), 200);

  v_adult := coalesce(p_is_adult, case when v_meta ->> 'adult' = 'true' then true end);
  if v_adult is distinct from true then
    raise exception 'adult_required' using errcode = '22023';
  end if;

  -- The approved private details (date of birth, identification, photograph) must be on file BEFORE an
  -- application can be submitted. Enforced here, in the database, not only in the form.
  -- Requires migration 0003_applicant_private_details (apply 0003 BEFORE this migration).
  select d.date_of_birth into v_dob from public.applicant_private_details d
  where d.user_id = v_uid and d.date_of_birth is not null and d.id_number is not null and d.photo_path is not null;
  if not found then
    raise exception 'private_details_incomplete' using errcode = '22023';
  end if;

  -- Minimum age, enforced from the STORED date of birth (never from the applicant's checkbox). The age is a TDSP
  -- decision (D22) and is deliberately NOT hardcoded: it lives in public.membership_settings. Until TDSP approves
  -- it and Ecky enters it, submission FAILS CLOSED (minimum_age_not_configured).
  select nullif(s.value, '')::int into v_min_age from public.membership_settings s where s.key = 'minimum_age_years';
  if v_min_age is null then
    raise exception 'minimum_age_not_configured' using errcode = '22023';
  end if;
  if extract(year from age(current_date, v_dob))::int < v_min_age then
    raise exception 'under_minimum_age' using errcode = '22023';
  end if;

  if v_user.email_confirmed_at is not null and v_user.email is not null then
    v_method := 'email';
    v_email  := lower(btrim(v_user.email));
    v_phone  := v_profile.phone;                      -- contact number, not verified
  else
    v_method := 'phone';                              -- Phase B: verified phone, no email
    v_email  := null;
    v_phone  := '+' || ltrim(v_user.phone, '+');
    v_phone_ok := true;
  end if;

  if exists (
    select 1 from public.memberships m where m.user_id = v_uid and m.status in ('active', 'suspended')
  ) or exists (
    select 1 from public.membership_applications a where a.user_id = v_uid and a.status = 'submitted'
  ) then
    raise exception 'application_exists' using errcode = '23505';
  end if;

  v_reference := 'APP-' || to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY') || '-'
                 || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.membership_applications (
    reference, user_id, full_name, gender, phone, phone_verified, email, auth_method,
    region, district, ward, village, occupation, applicant_type, applicant_type_other, is_adult
  ) values (
    v_reference, v_uid, btrim(v_profile.full_name), v_profile.gender, v_phone, v_phone_ok, v_email, v_method,
    btrim(v_profile.region), btrim(v_profile.district), btrim(v_profile.ward),
    nullif(btrim(v_profile.village), ''), v_occ, v_type, v_other, true
  ) returning id into v_id;

  -- From now on the applicant cannot change the details this application relied on (a correction goes through staff, D33).
  update public.applicant_private_details set locked_at = now() where user_id = v_uid;

  perform private.log_audit('membership.submitted', 'membership_application', v_id);
  return v_reference;
end $$;

-- ============================================================================
-- 6. Decision (admin only). Only 'submitted' applications can be decided.
--    Approval creates the membership and the Member ID in the same transaction.
--    An admin can never decide their own application.
-- ============================================================================
create function public.review_membership_application(p_id uuid, p_decision text, p_note text default null)
returns text   -- Member ID on approval, otherwise null
language plpgsql security definer set search_path = '' as $$
declare
  v_app    public.membership_applications%rowtype;
  v_next   integer;
  v_number text;
  v_note   text := nullif(btrim(p_note), '');
  v_owner  uuid;
begin
  if not coalesce(private.has_role('admin'), false) then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'needs_correction', 'rejected') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision <> 'approved' and v_note is null then
    raise exception 'note_required' using errcode = '22023';
  end if;

  -- Lock order matches submit: the applicant's lock first, then the row.
  select user_id into v_owner from public.membership_applications where id = p_id;
  if v_owner is null then
    raise exception 'not_reviewable' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_owner::text, 0));
  select * into v_app from public.membership_applications where id = p_id for update;
  if not found or v_app.status <> 'submitted' then
    raise exception 'not_reviewable' using errcode = '22023';
  end if;
  if v_app.user_id = auth.uid() then
    raise exception 'own_application' using errcode = '42501';
  end if;

  if p_decision = 'approved' and exists (
    select 1 from public.memberships m
    where m.user_id = v_app.user_id and m.status in ('active', 'suspended')
  ) then
    raise exception 'already_member' using errcode = '23505';
  end if;

  update public.membership_applications
     set status = p_decision, review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;

  if p_decision = 'approved' then
    update private.member_number_counter set last_value = last_value + 1
     where only_row returning last_value into v_next;
    v_number := 'TDSP/'
      || case when v_next < 10000 then lpad(v_next::text, 4, '0') else v_next::text end
      || '/' || to_char(now() at time zone 'Africa/Dar_es_Salaam', 'YYYY');
    insert into public.memberships (member_number, application_id, user_id, approved_by)
    values (v_number, p_id, v_app.user_id, auth.uid());
  end if;

  perform private.log_audit('membership.' || p_decision, 'membership_application', p_id,
                            jsonb_build_object('member_number', v_number));
  return v_number;
end $$;

-- ============================================================================
-- 7. Function grants: close first, then open only what is needed. NOTHING for anon.
-- ============================================================================
revoke all on function public.submit_membership_application(text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.review_membership_application(uuid, text, text) from public, anon, authenticated;

grant execute on function public.submit_membership_application(text, text, text, boolean) to authenticated;
grant execute on function public.review_membership_application(uuid, text, text) to authenticated;

commit;
