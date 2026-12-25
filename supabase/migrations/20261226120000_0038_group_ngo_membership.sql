-- 0038_group_ngo_membership (TDSP-CR-2026-004). Applied to DEV only, 26 Dec 2026, on Ecky's approval. NOT applied to PROD.
--
-- A group or NGO is ONE membership: one account, one fee, one member number (the existing application and membership
-- rows of the registrant). This adds the organisation and 1 to 3 representatives written on it. Representatives get NO
-- account, login or member number.
-- Additive only: two tables, one private bucket, new functions. No existing table, function or policy changes.
-- Depends on 0001, 0002, 0003 (has_permission, clean_id_number) and 0021 (require_client).
-- Not enforced here: that a group/NGO application HAS representatives (the form requires it, as with the ID document in 0026).

begin;

create table public.membership_organisations (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  org_type            text not null check (org_type in ('group', 'ngo')),
  name                text not null check (char_length(btrim(name)) between 3 and 200),
  registration_number text check (char_length(registration_number) <= 60),
  registered_on       date check (registered_on >= date '1900-01-01'),
  certificate_path    text check (certificate_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$'),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.organisation_representatives (
  user_id    uuid not null references public.membership_organisations (user_id) on delete cascade,
  position   smallint not null check (position between 1 and 3),   -- with the primary key: never more than three
  full_name  text not null check (char_length(btrim(full_name)) between 3 and 200),
  role_title text not null check (char_length(btrim(role_title)) between 2 and 60),
  phone      text not null check (phone ~ '^\+255[0-9]{9}$'),
  id_type    text check (id_type in ('nida', 'voter_id', 'driving_licence')),
  id_number  text check (id_number ~ '^[A-Za-z0-9/ -]{5,30}$'),
  photo_path text check (photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png)$'),
  primary key (user_id, position),
  check ((id_type is null) = (id_number is null))
);

-- Restricted personal data: RLS on, no policies, no grants. Only the functions below reach it.
alter table public.membership_organisations     enable row level security;
alter table public.organisation_representatives enable row level security;
revoke all on public.membership_organisations, public.organisation_representatives from public, anon, authenticated;
create trigger membership_organisations_touch before update on public.membership_organisations
  for each row execute function private.touch_updated_at();

-- Replaces the organisation and its representatives in one step. Locked while an application is submitted or approved;
-- open again when staff send it back for correction.
create function private.save_organisation(p_uid uuid, p_org jsonb, p_reps jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_rep jsonb; v_pos integer := 0; v_path text; v_cert text := nullif(p_org ->> 'certificate_path', '');
begin
  if exists (select 1 from public.membership_applications where user_id = p_uid and status in ('submitted', 'approved')) then
    raise exception 'details_locked' using errcode = '22023';
  end if;
  if jsonb_typeof(p_reps) is distinct from 'array' or jsonb_array_length(p_reps) not between 1 and 3 then
    raise exception 'representatives_count' using errcode = '22023';
  end if;
  -- A file must be in this account's own folder and really exist.
  for v_path in select x from (select v_cert as x union all select nullif(r ->> 'photo_path', '') from jsonb_array_elements(p_reps) r) f
                where x is not null loop
    if split_part(v_path, '/', 1) <> p_uid::text
       or not exists (select 1 from storage.objects where bucket_id = 'organisation-documents' and name = v_path) then
      raise exception 'file_not_found' using errcode = '22023';
    end if;
  end loop;

  delete from public.membership_organisations where user_id = p_uid;   -- cascades to representatives
  insert into public.membership_organisations (user_id, org_type, name, registration_number, registered_on, certificate_path)
  values (p_uid, p_org ->> 'org_type', btrim(p_org ->> 'name'), nullif(btrim(p_org ->> 'registration_number'), ''),
          nullif(p_org ->> 'registered_on', '')::date, v_cert);
  for v_rep in select * from jsonb_array_elements(p_reps) loop
    v_pos := v_pos + 1;
    insert into public.organisation_representatives (user_id, position, full_name, role_title, phone, id_type, id_number, photo_path)
    values (p_uid, v_pos, btrim(v_rep ->> 'full_name'), btrim(v_rep ->> 'role_title'), v_rep ->> 'phone',
            nullif(v_rep ->> 'id_type', ''), nullif(btrim(v_rep ->> 'id_number'), ''), nullif(v_rep ->> 'photo_path', ''));
  end loop;
  perform private.log_audit('organisation.save', 'applicant', p_uid, jsonb_build_object('representatives', v_pos));
end $$;
revoke all on function private.save_organisation(uuid, jsonb, jsonb) from public, anon, authenticated;

create function public.save_my_organisation(p_org jsonb, p_reps jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  perform private.save_organisation(auth.uid(), p_org, p_reps);
end $$;

create function public.agent_save_client_organisation(p_client uuid, p_org jsonb, p_reps jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_client(p_client);
  perform private.save_organisation(p_client, p_org, p_reps);
end $$;

-- The owner sees names, roles and phones; identification numbers and file paths are not returned.
create function public.get_my_organisation()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('org_type', o.org_type, 'name', o.name, 'registration_number', o.registration_number,
    'registered_on', o.registered_on,
    'representatives', (select coalesce(jsonb_agg(jsonb_build_object('full_name', r.full_name, 'role_title', r.role_title,
                          'phone', r.phone) order by r.position), '[]'::jsonb)
                        from public.organisation_representatives r where r.user_id = o.user_id))
  from public.membership_organisations o where o.user_id = (select auth.uid())
$$;

-- Staff with the explicit permission only; every read is audited.
create function public.admin_get_organisation(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('applicant_private.view') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.log_audit('organisation.view', 'applicant', p_user_id, '{}'::jsonb);
  return (select to_jsonb(o) || jsonb_build_object('representatives',
            (select coalesce(jsonb_agg(to_jsonb(r) order by r.position), '[]'::jsonb)
             from public.organisation_representatives r where r.user_id = o.user_id))
          from public.membership_organisations o where o.user_id = p_user_id);
end $$;

revoke all on function public.save_my_organisation(jsonb, jsonb), public.agent_save_client_organisation(uuid, jsonb, jsonb),
  public.get_my_organisation(), public.admin_get_organisation(uuid) from public, anon, authenticated;
grant execute on function public.save_my_organisation(jsonb, jsonb), public.agent_save_client_organisation(uuid, jsonb, jsonb),
  public.get_my_organisation(), public.admin_get_organisation(uuid) to authenticated;

create function private.organisation_file_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membership_organisations where certificate_path = p_name)
      or exists (select 1 from public.organisation_representatives where photo_path = p_name)
$$;
revoke all on function private.organisation_file_is_registered(text) from public, anon, authenticated;
grant execute on function private.organisation_file_is_registered(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('organisation-documents', 'organisation-documents', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy organisation_documents_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'organisation-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy organisation_documents_select_permitted on storage.objects
  for select to authenticated
  using (bucket_id = 'organisation-documents'
         and (select private.has_permission('applicant_private.view'))
         and (select private.organisation_file_is_registered(name)));

commit;

-- Rollback (loses organisation data):
--   drop policy organisation_documents_insert_own on storage.objects; drop policy organisation_documents_select_permitted on storage.objects;
--   drop function public.save_my_organisation(jsonb,jsonb), public.agent_save_client_organisation(uuid,jsonb,jsonb),
--     public.get_my_organisation(), public.admin_get_organisation(uuid), private.save_organisation(uuid,jsonb,jsonb),
--     private.organisation_file_is_registered(text);
--   drop table public.organisation_representatives, public.membership_organisations;   -- empty the bucket by hand
