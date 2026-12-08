-- 0019 email verification by code, owned by TDSP. APPLIED to DEV 5 Dec 2026 (history version 20261205112949). See docs/markdown-files/38.
-- Applied through the MCP apply_migration (wraps in a transaction): no begin/commit here.
-- Forward-only. Additive except three role helpers and one membership function, which are replaced in place.
--
-- Trust model: codes are generated and emailed by the Next.js SERVER (SMTP credentials never reach the browser). The server
-- stores only an HMAC of the code, using the service-role connection. Every function below is executable ONLY by service_role.
-- If a signed-in browser could call them, a person could store a hash of their own choosing and "verify" an email they never received.

-- 1. Verification state on the profile. No column grant is given to authenticated, so a member cannot set it.
alter table public.profiles add column if not exists email_verified_at timestamptz;
comment on column public.profiles.email_verified_at is 'When the person proved control of their email with a code (0019). Written only by consume_email_code.';

-- Accounts Supabase already confirmed (before email confirmation was switched off) count as verified. Run once, now.
update public.profiles p set email_verified_at = u.email_confirmed_at
from auth.users u
where u.id = p.id and u.email_confirmed_at is not null and p.email_verified_at is null;

-- 2. Codes. RLS on, no policies, no grants: reachable only through the functions below.
create table if not exists public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('signup','recovery')),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts >= 0),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.email_verifications enable row level security;
revoke all on table public.email_verifications from anon, authenticated;
create index if not exists email_verifications_user on public.email_verifications (user_id, purpose, created_at desc);

-- 3. Functions (definer, empty search_path, service_role only).
create or replace function public.issue_email_code(p_user uuid, p_purpose text, p_hash text, p_ttl_seconds integer default 600)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_purpose not in ('signup','recovery') or p_hash !~ '^[0-9a-f]{64}$' or p_ttl_seconds not between 60 and 3600 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- One code a minute, five an hour, per person and purpose.
  if exists (select 1 from public.email_verifications where user_id = p_user and purpose = p_purpose and created_at > now() - interval '60 seconds')
     or (select count(*) from public.email_verifications where user_id = p_user and purpose = p_purpose and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  update public.email_verifications set consumed_at = now() where user_id = p_user and purpose = p_purpose and consumed_at is null;
  insert into public.email_verifications (user_id, purpose, code_hash, expires_at)
  values (p_user, p_purpose, p_hash, now() + make_interval(secs => p_ttl_seconds));
end $$;

create or replace function public.consume_email_code(p_user uuid, p_purpose text, p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.email_verifications%rowtype;
begin
  if p_purpose not in ('signup','recovery') or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid' using errcode = '22023';
  end if;
  select * into r from public.email_verifications
    where user_id = p_user and purpose = p_purpose and consumed_at is null
    order by created_at desc limit 1 for update;
  if not found then return 'invalid'; end if;
  if r.expires_at < now() then return 'expired'; end if;
  if r.attempts >= 5 then return 'locked'; end if;
  if r.code_hash <> p_hash then
    update public.email_verifications set attempts = attempts + 1 where id = r.id;
    return 'invalid';
  end if;
  update public.email_verifications set consumed_at = now() where id = r.id;
  if p_purpose = 'signup' then
    update public.profiles set email_verified_at = coalesce(email_verified_at, now()) where id = p_user;
    perform private.log_audit('email.verified', 'profiles', p_user);
  else
    perform private.log_audit('email.recovery_code_accepted', 'profiles', p_user);
  end if;
  return 'ok';
end $$;

create or replace function public.find_user_id_by_email(p_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(btrim(p_email)) limit 1
$$;

revoke all on function public.issue_email_code(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.consume_email_code(uuid, text, text) from public, anon, authenticated;
revoke all on function public.find_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.issue_email_code(uuid, text, text, integer) to service_role;
grant execute on function public.consume_email_code(uuid, text, text) to service_role;
grant execute on function public.find_user_id_by_email(text) to service_role;

-- 4. Staff and admin power needs a verified email. Supabase no longer blocks an unconfirmed sign-in, so the database does.
create or replace function private.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and (r.role = p_role or (p_role = 'admin' and r.role = 'super_admin'))
      and exists (select 1 from public.profiles p where p.id = r.user_id and p.email_verified_at is not null)
  )
$$;

create or replace function private.is_staff_or_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid())
      and exists (select 1 from public.profiles p where p.id = r.user_id and p.email_verified_at is not null)
  )
$$;

create or replace function private.has_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_permissions s
    where s.user_id = (select auth.uid()) and s.permission = p_permission and s.revoked_at is null
      and exists (select 1 from public.profiles p where p.id = s.user_id and p.email_verified_at is not null)
  )
$$;

-- 5. A membership application needs a verified email (or a confirmed phone, as before). Only the two identity lines change.
create or replace function public.submit_membership_application(p_applicant_type text default null, p_applicant_type_other text default null, p_occupation text default null, p_is_adult boolean default null)
returns text language plpgsql security definer set search_path = '' as $$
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

  perform pg_advisory_xact_lock(hashtextextended('membership:' || v_uid::text, 0));

  select * into v_user from auth.users where id = v_uid;
  if not found then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles pr where pr.id = v_uid and pr.email_verified_at is not null) and v_user.phone_confirmed_at is null then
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

  v_meta := coalesce(v_user.raw_user_meta_data, '{}'::jsonb);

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

  select d.date_of_birth into v_dob from public.applicant_private_details d
  where d.user_id = v_uid and d.date_of_birth is not null and d.id_number is not null and d.photo_path is not null;
  if not found then
    raise exception 'private_details_incomplete' using errcode = '22023';
  end if;

  select nullif(s.value, '')::int into v_min_age from public.membership_settings s where s.key = 'minimum_age_years';
  if v_min_age is null then
    raise exception 'minimum_age_not_configured' using errcode = '22023';
  end if;
  if extract(year from age(current_date, v_dob))::int < v_min_age then
    raise exception 'under_minimum_age' using errcode = '22023';
  end if;

  if v_profile.email_verified_at is not null and v_user.email is not null then
    v_method := 'email';
    v_email  := lower(btrim(v_user.email));
    v_phone  := v_profile.phone;
  else
    v_method := 'phone';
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

  update public.applicant_private_details set locked_at = now() where user_id = v_uid;

  perform private.log_audit('membership.submitted', 'membership_application', v_id);
  return v_reference;
end $$;
