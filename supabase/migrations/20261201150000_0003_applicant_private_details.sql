-- Files live in Supabase Storage (private bucket); this table keeps only the path, owner, type, size and time.
-- 0003_applicant_private_details: date of birth, identification (type and number) and passport-size photograph,
-- for TDSP administrative use only. No identification document photo or scan is collected.
-- APPLIED to the live project on 1 Dec 2026 (version 20261201124451) by Ecky's instruction, through the Supabase MCP; verified read-only (V1-V9). Behaviour tests and the Storage API tests have NOT been run. Depends on 0001_identity (private schema, has_role, log_audit, handle_new_user).
-- Independent of 0002_membership: the details are keyed by the applicant's auth user id and join to an
-- application later. Apply (by Ecky, in the Dashboard SQL Editor) only after review, then run
-- supabase/verification/0003_applicant_private_verify.sql.
--
-- Rules implemented (Ecky, 1 Dec 2026): these details are collected from the applicant, stored securely,
-- readable ONLY by a person holding the explicit permission 'applicant_private.view' (not by every
-- staff/admin), never public, never readable by other members, every administrative read is audited.
-- NOT decided here (D22, D23, D24): retention period, minimum age, final file limits, deletion on rejection.
-- No retention period is invented; the bucket limits below are PROPOSED defaults awaiting confirmation.

begin;

-- ============================================================================
-- 1. Explicit permissions (a role never implies a permission). Minimal now; extended by later migrations.
-- ============================================================================
create table public.staff_permissions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  permission  text not null check (permission in ('applicant_private.view')),
  granted_by  uuid references auth.users (id) on delete set null,
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz
);
create unique index staff_permissions_active on public.staff_permissions (user_id, permission) where revoked_at is null;
alter table public.staff_permissions enable row level security;
revoke all on public.staff_permissions from public, anon, authenticated;   -- no API access at all; managed by SQL Editor for now

create function private.has_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_permissions
    where user_id = (select auth.uid()) and permission = p_permission and revoked_at is null
  )
$$;
revoke all on function private.has_permission(text) from public, anon, authenticated;
grant execute on function private.has_permission(text) to authenticated;   -- used by storage policy

-- ============================================================================
-- 2. The details. RLS on, NO policies and NO grants: only the definer functions below can touch it.
-- ============================================================================
create table public.applicant_private_details (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  date_of_birth     date,
  id_type           text,
  id_number         text,
  photo_path        text,
  photo_uploaded_at timestamptz,
  photo_content_type text,   -- from the storage object's own metadata when the photo is registered
  photo_size_bytes  bigint,
  -- Set by submit_membership_application (0002) when the application is taken. After that the applicant can no longer
  -- change these details through the API (a correction goes through TDSP staff, decision D33).
  locked_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint dob_not_before_1900 check (date_of_birth is null or date_of_birth >= date '1900-01-01'),
  constraint id_type_known check (id_type is null or id_type in ('nida', 'voter_id', 'driving_licence')),
  constraint id_number_shape check (id_number is null or id_number ~ '^[A-Za-z0-9/ -]{5,30}$'),
  constraint id_pair check ((id_type is null) = (id_number is null)),
  constraint photo_path_shape check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png)$')
);
alter table public.applicant_private_details enable row level security;
revoke all on public.applicant_private_details from public, anon, authenticated;
create trigger applicant_private_details_touch before update on public.applicant_private_details
  for each row execute function private.touch_updated_at();

-- Parses a sign-up date safely: returns NULL for anything that is not a real date between 1900-01-01 and today.
create function private.parse_dob(p text)
returns date language plpgsql stable set search_path = '' as $$
declare d date;
begin
  if p is null or p !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  d := p::date;
  if d < date '1900-01-01' or d > current_date then return null; end if;
  return d;
exception when others then
  return null;
end $$;
revoke all on function private.parse_dob(text) from public, anon, authenticated;

-- Validates an identification number: 5 to 30 letters, digits, spaces, slashes or hyphens. Per-type formats are NOT
-- enforced because TDSP has not supplied them (D23); NULL when invalid.
create function private.clean_id_number(p text)
returns text language sql immutable set search_path = '' as $$
  select case when btrim(p) ~ '^[A-Za-z0-9/ -]{5,30}$' then btrim(p) end
$$;
revoke all on function private.clean_id_number(text) from public, anon, authenticated;

-- True once the applicant's details are locked (their application has been submitted).
create function private.details_locked(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applicant_private_details where user_id = p_user and locked_at is not null)
$$;
revoke all on function private.details_locked(uuid) from public, anon, authenticated;

-- True when a storage object path is the photograph registered on an applicant's private record. Used by the
-- storage policy so that even a permitted person can only read registered photographs, not stray uploads.
-- (A definer function, because the policy runs as the caller, who has no table privileges.)
create function private.photo_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applicant_private_details where photo_path = p_name)
$$;
revoke all on function private.photo_is_registered(text) from public, anon, authenticated;
grant execute on function private.photo_is_registered(text) to authenticated;   -- needed by the storage policy

-- ============================================================================
-- 3. Sign-up trigger: same as 0001, plus a stored date of birth taken from the applicant's own sign-up
--    answers (validated; an invalid or missing value is ignored and can never fail sign-up). Sign-up has no session
--    yet, so these values travel in the sign-up metadata over TLS; the trigger copies them into the private table and
--    then REMOVES them from auth.users metadata so they do not remain in the token or the auth record.
-- ============================================================================
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_dob date := private.parse_dob(m ->> 'date_of_birth');
  v_id_type text := case when m ->> 'id_type' in ('nida', 'voter_id', 'driving_licence') then m ->> 'id_type' end;
  v_id_number text := private.clean_id_number(m ->> 'id_number');
begin
  insert into public.profiles (
    id, full_name, phone, gender, region, district, ward, village,
    occupation, participation_areas, consent_accepted_at
  ) values (
    new.id,
    left(coalesce(nullif(btrim(m ->> 'full_name'), ''), 'Member'), 200),
    case when m ->> 'phone' ~ '^\+255[0-9]{9}$' then m ->> 'phone' end,
    case when m ->> 'gender' in ('male', 'female', 'none') then m ->> 'gender' end,
    nullif(left(btrim(m ->> 'region'), 100), ''),
    nullif(left(btrim(m ->> 'district'), 100), ''),
    nullif(left(btrim(m ->> 'ward'), 100), ''),
    nullif(left(btrim(m ->> 'village'), 100), ''),
    nullif(left(btrim(m ->> 'occupation'), 200), ''),
    case when jsonb_typeof(m -> 'areas') = 'array'
         then coalesce(array(select left(x, 50) from jsonb_array_elements_text(m -> 'areas') as x limit 8), '{}')
         else '{}'::text[] end,
    case when m ->> 'consent' = 'true' then now() end
  );
  if v_id_type is null or v_id_number is null then v_id_type := null; v_id_number := null; end if;   -- keep the pair together
  -- The private part is wrapped so that it can NEVER fail sign-up. If it fails, nothing is stored and the values stay in
  -- the metadata, which verification query V9 and behaviour tests G1/G2 are there to catch (they must be run).
  begin
    if v_dob is not null or v_id_type is not null then
      insert into public.applicant_private_details (user_id, date_of_birth, id_type, id_number) values (new.id, v_dob, v_id_type, v_id_number);
    end if;
    -- Never leave these in the auth record or the access token.
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'date_of_birth' - 'id_type' - 'id_number' where id = new.id;
  exception when others then
    null;
  end;
  return new;
end $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

-- ============================================================================
-- 4. Applicant functions (authenticated only; each acts on the caller's own row, never on a supplied user id).
-- ============================================================================
create function public.set_my_date_of_birth(p_dob date)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if private.details_locked(v_uid) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_dob is null or p_dob < date '1900-01-01' or p_dob > current_date then
    raise exception 'invalid_date_of_birth' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, date_of_birth) values (v_uid, p_dob)
  on conflict (user_id) do update set date_of_birth = excluded.date_of_birth;
end $$;

-- Sets the caller's identification (type and number together). Both are required.
create function public.set_my_identification(p_type text, p_number text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_num text := private.clean_id_number(p_number);
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if private.details_locked(v_uid) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_type is null or p_type not in ('nida', 'voter_id', 'driving_licence') or v_num is null then
    raise exception 'invalid_identification' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, id_type, id_number) values (v_uid, p_type, v_num)
  on conflict (user_id) do update set id_type = excluded.id_type, id_number = excluded.id_number;
end $$;

-- Links an object the caller has already uploaded to the private bucket. The object must exist, sit in the
-- caller's own folder, and have been uploaded by the caller; a client cannot point at someone else's file.
create function public.register_my_photo(p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_meta jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if private.details_locked(v_uid) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_path is null or p_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.(jpg|png)$') then
    raise exception 'invalid_photo_path' using errcode = '22023';
  end if;
  select o.metadata into v_meta from storage.objects o where o.bucket_id = 'applicant-photos' and o.name = p_path and o.owner_id = v_uid::text;
  if not found then
    raise exception 'photo_not_found' using errcode = '22023';
  end if;
  -- Defence in depth: the bucket already enforces declared type and size; re-check the stored object's metadata and
  -- keep it with the record (path, type, size, time). PROPOSED limits (see lib/membership/photo.ts). This does NOT
  -- inspect the file's contents.
  if coalesce(v_meta ->> 'mimetype', '') not in ('image/jpeg', 'image/png') or coalesce((v_meta ->> 'size')::bigint, 0) not between 1 and 5242880 then
    raise exception 'invalid_photo_file' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, photo_path, photo_uploaded_at, photo_content_type, photo_size_bytes)
  values (v_uid, p_path, now(), v_meta ->> 'mimetype', (v_meta ->> 'size')::bigint)
  on conflict (user_id) do update set photo_path = excluded.photo_path, photo_uploaded_at = excluded.photo_uploaded_at,
    photo_content_type = excluded.photo_content_type, photo_size_bytes = excluded.photo_size_bytes;
end $$;

-- Tells the applicant only whether each item is on file (never the values), so the page can ask for what is missing.
create function public.get_my_private_status()
returns table (has_date_of_birth boolean, has_identification boolean, has_photo boolean)
language sql stable security definer set search_path = '' as $$
  select coalesce(d.date_of_birth is not null, false), coalesce(d.id_number is not null, false), coalesce(d.photo_path is not null, false)
  from (select 1) s left join public.applicant_private_details d on d.user_id = (select auth.uid())
$$;

-- ============================================================================
-- 5. Administrative read: requires the explicit permission, is audited, returns one applicant at a time.
-- ============================================================================
create function public.admin_get_applicant_private(p_user_id uuid)
returns table (date_of_birth date, id_type text, id_number text, photo_path text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('applicant_private.view') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.log_audit('applicant_private.view', 'applicant', p_user_id, '{}'::jsonb);   -- no values in the log
  return query select d.date_of_birth, d.id_type, d.id_number, d.photo_path from public.applicant_private_details d where d.user_id = p_user_id;
end $$;

revoke all on function public.set_my_date_of_birth(date), public.set_my_identification(text, text), public.register_my_photo(text),
  public.get_my_private_status(), public.admin_get_applicant_private(uuid) from public, anon, authenticated;
grant execute on function public.set_my_date_of_birth(date), public.set_my_identification(text, text), public.register_my_photo(text),
  public.get_my_private_status(), public.admin_get_applicant_private(uuid) to authenticated;

-- ============================================================================
-- 6. Private storage bucket and policies.
--    PROPOSED limits (not yet confirmed by TDSP/Ecky): 5 MB, JPEG or PNG. Change them here and in
--    lib/membership/photo.ts together.
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('applicant-photos', 'applicant-photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- An applicant may add a file ONLY inside their own folder. No select, update or delete for applicants.
create policy applicant_photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'applicant-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Only a holder of the explicit permission can read (and so create signed links for) a photograph, and only one that
-- is REGISTERED on an applicant's private record (a stray or replaced upload is unreadable through the API).
create policy applicant_photos_select_permitted on storage.objects
  for select to authenticated
  using (bucket_id = 'applicant-photos'
         and (select private.has_permission('applicant_private.view'))
         and (select private.photo_is_registered(name)));

commit;

-- After applying, grant the permission to a named person (never every admin), in the SQL Editor:
--   insert into public.staff_permissions (user_id, permission) values ('<auth user uuid>', 'applicant_private.view');
-- Do NOT commit real ids.
