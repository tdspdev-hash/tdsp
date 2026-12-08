-- 0013_service_providers -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205092834 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent). Verified by verification/0012_0016_verify.sql. Frozen: fix forward with a new file.
-- Depends on 0011 (ref_regions, ref_districts, providers.manage), 0001 helpers.
-- Phase 1 (03 section F): service provider directory with categories, contact information and verification status.
-- Open TDSP decisions (do not decide here): the approved provider categories (DB-15) and whether providers consent to publishing contacts (DB-16).
-- Therefore: the category list starts EMPTY, and contact details are returned publicly ONLY when contact_public is true (recorded consent).
-- No names, ratings, prices or counts are invented. Verification is set only by a permission holder and is audited.

begin;

-- Permission catalogue additions for this module (moved here from 0011, 5 Dec 2026). Catalogue only; grants nothing.
insert into public.permissions (key, area, description) values
  ('providers.manage', 'providers', 'Manage the service provider directory and verification')
on conflict (key) do nothing;

create table public.provider_categories (
  key     text primary key check (key ~ '^[a-z][a-z_]{1,40}$'),
  name_sw text not null check (char_length(btrim(name_sw)) between 1 and 100),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 100),
  sort    smallint not null default 0,
  active  boolean not null default true
);

create table public.service_providers (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (char_length(btrim(name)) between 2 and 200),
  category_key        text not null references public.provider_categories (key) on delete restrict,
  description_sw      text check (char_length(description_sw) <= 1000),
  description_en      text check (char_length(description_en) <= 1000),
  region_id           smallint references public.ref_regions (id) on delete restrict,
  district_id         integer  references public.ref_districts (id) on delete restrict,
  contact_phone       text check (contact_phone ~ '^\+255[0-9]{9}$'),
  contact_email       text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  contact_public      boolean not null default false,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','suspended')),
  verified_by         uuid,
  verified_at         timestamptz,
  publication_status  text not null default 'draft' check (publication_status in ('draft','published','archived')),
  is_sample           boolean not null default false,
  created_by          uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check ((verification_status = 'verified') = (verified_at is not null))
);
create index service_providers_listing on public.service_providers (publication_status, category_key, region_id);
create index service_providers_verification on public.service_providers (verification_status) where verification_status <> 'verified';

alter table public.provider_categories enable row level security;
alter table public.service_providers   enable row level security;
revoke all on public.provider_categories, public.service_providers from public, anon, authenticated;
grant select on public.provider_categories to anon, authenticated;
create policy provider_categories_select on public.provider_categories for select to anon, authenticated using (active);
create trigger service_providers_touch before update on public.service_providers for each row execute function private.touch_updated_at();

-- PUBLIC directory: published providers only. Contact columns are null unless contact_public is true. No staff notes are ever returned.
create function public.get_published_providers(p_category text default null, p_region smallint default null, p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, name text, category_key text, description_sw text, description_en text, region_id smallint, district_id integer,
               contact_phone text, contact_email text, verification_status text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.category_key, p.description_sw, p.description_en, p.region_id, p.district_id,
         case when p.contact_public then p.contact_phone end, case when p.contact_public then p.contact_email end, p.verification_status
  from public.service_providers p
  where p.publication_status = 'published' and p.verification_status <> 'suspended'
    and (p_category is null or p.category_key = p_category) and (p_region is null or p.region_id = p_region)
  order by p.name, p.id
  limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

create function public.staff_list_providers(p_verification text default null, p_limit integer default 50, p_offset integer default 0)
returns setof public.service_providers
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('providers.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.service_providers p where p_verification is null or p.verification_status = p_verification
    order by p.created_at desc, p.id limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

create function public.staff_upsert_provider(p_id uuid, p_name text, p_category text, p_desc_sw text, p_desc_en text, p_region smallint, p_district integer,
                                             p_phone text, p_email text, p_contact_public boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('providers.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.service_providers (name, category_key, description_sw, description_en, region_id, district_id, contact_phone, contact_email, contact_public, created_by)
      values (btrim(p_name), p_category, nullif(btrim(p_desc_sw), ''), nullif(btrim(p_desc_en), ''), p_region, p_district, p_phone, p_email, coalesce(p_contact_public, false), auth.uid())
      returning id into v_id;
  else
    update public.service_providers set name = btrim(p_name), category_key = p_category, description_sw = nullif(btrim(p_desc_sw), ''), description_en = nullif(btrim(p_desc_en), ''),
           region_id = p_region, district_id = p_district, contact_phone = p_phone, contact_email = p_email, contact_public = coalesce(p_contact_public, false)
     where id = p_id returning id into v_id;
    if v_id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  perform private.log_audit(case when p_id is null then 'provider.create' else 'provider.update' end, 'service_provider', v_id, '{}'::jsonb);
  return v_id;
end $$;

-- Verification and publication are explicit, separate, audited decisions. A suspended provider is never published.
create function public.staff_set_provider_status(p_id uuid, p_verification text, p_publication text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('providers.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_verification not in ('unverified','verified','suspended') or p_publication not in ('draft','published','archived') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if p_verification = 'suspended' and p_publication = 'published' then raise exception 'suspended_cannot_publish' using errcode = '22023'; end if;
  update public.service_providers set verification_status = p_verification, publication_status = p_publication,
         verified_by = case when p_verification = 'verified' then coalesce(verified_by, auth.uid()) else null end,
         verified_at = case when p_verification = 'verified' then coalesce(verified_at, now()) else null end
   where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.log_audit('provider.status', 'service_provider', p_id, jsonb_build_object('verification', p_verification, 'publication', p_publication, 'note', left(btrim(p_note), 300)));
end $$;

revoke all on function public.get_published_providers(text, smallint, integer, integer), public.staff_list_providers(text, integer, integer),
  public.staff_upsert_provider(uuid, text, text, text, text, smallint, integer, text, text, boolean),
  public.staff_set_provider_status(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.get_published_providers(text, smallint, integer, integer) to anon, authenticated;
grant execute on function public.staff_list_providers(text, integer, integer), public.staff_upsert_provider(uuid, text, text, text, text, smallint, integer, text, text, boolean),
  public.staff_set_provider_status(uuid, text, text, text) to authenticated;

commit;
-- Rollback (also delete the permission keys this file added: providers.manage): drop the four functions, then tables service_providers and provider_categories.
