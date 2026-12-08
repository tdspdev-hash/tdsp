-- 0015_public_documents -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205093017 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent). Verified by verification/0012_0016_verify.sql. Frozen: fix forward with a new file.
-- Depends on 0001 helpers and the existing documents.manage permission key.
-- Phase 1 (03 section I): basic public Document Centre: PUBLIC documents only, with document ID and version.
-- Open TDSP decisions (do not decide here): the document ID format (DB-17) and the category list (DB-18). Therefore: categories start EMPTY and
-- document_code is a nullable unique text that is filled once the format is approved; document_number is an internal, always-present identity.
-- Member-only or staff-only documents are NOT included (Phase 2 / change request). A check constraint keeps access_level = 'public'.
-- Storage: ONE PRIVATE bucket `documents`. The public reads a file through a short-lived signed URL, allowed only while the file belongs to the CURRENT
-- version of a PUBLISHED document. Unpublished or superseded files are not readable by the public even if the path is known. No public bucket.

begin;

-- Permission: reuses the EXISTING catalogue key documents.manage (no new key is added by this migration).

create table public.document_categories (
  key     text primary key check (key ~ '^[a-z][a-z_]{1,40}$'),
  name_sw text not null check (char_length(btrim(name_sw)) between 1 and 100),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 100),
  sort    smallint not null default 0,
  active  boolean not null default true
);

create table public.documents (
  id              uuid primary key default gen_random_uuid(),
  document_number bigint generated always as identity unique,
  document_code   text unique check (document_code is null or char_length(document_code) between 3 and 60),
  title_sw        text not null check (char_length(btrim(title_sw)) between 1 and 200),
  title_en        text not null check (char_length(btrim(title_en)) between 1 and 200),
  description_sw  text check (char_length(description_sw) <= 1000),
  description_en  text check (char_length(description_en) <= 1000),
  category_key    text references public.document_categories (key) on delete restrict,
  access_level    text not null default 'public' check (access_level = 'public'),
  status          text not null default 'draft' check (status in ('draft','published','archived')),
  created_by      uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index documents_listing on public.documents (status, category_key, created_at desc);

create table public.document_versions (
  id             uuid primary key default gen_random_uuid(),
  document_id    uuid not null references public.documents (id) on delete cascade,
  version_label  text not null check (char_length(btrim(version_label)) between 1 and 30),
  storage_path   text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|docx)$'),
  file_format    text not null check (file_format in ('pdf','docx')),
  size_bytes     bigint not null check (size_bytes between 1 and 10485760),
  effective_date date,
  is_current     boolean not null default false,
  uploaded_by    uuid,
  created_at     timestamptz not null default now(),
  unique (document_id, version_label)
);
create unique index document_versions_one_current on public.document_versions (document_id) where is_current;
create index document_versions_document on public.document_versions (document_id);

alter table public.document_categories enable row level security;
alter table public.documents           enable row level security;
alter table public.document_versions   enable row level security;
revoke all on public.document_categories, public.documents, public.document_versions from public, anon, authenticated;
grant select on public.document_categories to anon, authenticated;
create policy document_categories_select on public.document_categories for select to anon, authenticated using (active);
create trigger documents_touch before update on public.documents for each row execute function private.touch_updated_at();

-- Private bucket: 10 MB, PDF and DOCX only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
        array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

-- Public read: only a file that is the current version of a published document. The policy calls a definer helper because anon has no privilege
-- on the document tables (a policy subquery runs with the caller's own privileges). The helper returns only a yes/no for a given path.
create function public.is_published_document_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.document_versions v join public.documents d on d.id = v.document_id
                 where v.storage_path = p_name and v.is_current and d.status = 'published')
$$;
revoke all on function public.is_published_document_file(text) from public, anon, authenticated;
grant execute on function public.is_published_document_file(text) to anon, authenticated;
create policy documents_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'documents' and public.is_published_document_file(name));
-- Staff with documents.manage may read every file in the bucket, and add, replace or remove files.
create policy documents_staff_read   on storage.objects for select to authenticated using (bucket_id = 'documents' and (select private.has_permission('documents.manage')));
create policy documents_staff_insert on storage.objects for insert to authenticated with check (bucket_id = 'documents' and (select private.has_permission('documents.manage')));
create policy documents_staff_update on storage.objects for update to authenticated using (bucket_id = 'documents' and (select private.has_permission('documents.manage')));
create policy documents_staff_delete on storage.objects for delete to authenticated using (bucket_id = 'documents' and (select private.has_permission('documents.manage')));

-- PUBLIC list: published documents with their current version. The page asks Storage for a signed URL with storage_path.
create function public.get_published_documents(p_category text default null, p_query text default null, p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, document_number bigint, document_code text, title_sw text, title_en text, description_sw text, description_en text,
               category_key text, version_label text, file_format text, size_bytes bigint, effective_date date, storage_path text)
language sql stable security definer set search_path = '' as $$
  select d.id, d.document_number, d.document_code, d.title_sw, d.title_en, d.description_sw, d.description_en, d.category_key,
         v.version_label, v.file_format, v.size_bytes, v.effective_date, v.storage_path
  from public.documents d join public.document_versions v on v.document_id = d.id and v.is_current
  where d.status = 'published'
    and (p_category is null or d.category_key = p_category)
    and (p_query is null or d.title_sw ilike '%' || replace(replace(p_query, '%', ''), '_', '') || '%' or d.title_en ilike '%' || replace(replace(p_query, '%', ''), '_', '') || '%')
  order by d.created_at desc, d.id
  limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

create function public.staff_upsert_document(p_id uuid, p_title_sw text, p_title_en text, p_desc_sw text, p_desc_en text, p_category text, p_code text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('documents.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.documents (title_sw, title_en, description_sw, description_en, category_key, document_code, created_by)
      values (btrim(p_title_sw), btrim(p_title_en), nullif(btrim(p_desc_sw), ''), nullif(btrim(p_desc_en), ''), p_category, nullif(btrim(p_code), ''), auth.uid()) returning id into v_id;
  else
    update public.documents set title_sw = btrim(p_title_sw), title_en = btrim(p_title_en), description_sw = nullif(btrim(p_desc_sw), ''), description_en = nullif(btrim(p_desc_en), ''),
           category_key = p_category, document_code = nullif(btrim(p_code), '') where id = p_id returning id into v_id;
    if v_id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  perform private.log_audit(case when p_id is null then 'document.create' else 'document.update' end, 'document', v_id, '{}'::jsonb);
  return v_id;
end $$;

-- Register an uploaded file as a new CURRENT version (previous current version is demoted in the same transaction).
create function public.staff_add_document_version(p_document uuid, p_version_id uuid, p_version_label text, p_file_format text, p_size bigint, p_effective date default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  if auth.uid() is null or not private.has_permission('documents.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.documents where id = p_document) then raise exception 'not_found' using errcode = 'P0002'; end if;
  v_path := p_document::text || '/' || p_version_id::text || '.' || p_file_format;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'documents' and o.name = v_path) then raise exception 'file_not_uploaded' using errcode = '22023'; end if;
  update public.document_versions set is_current = false where document_id = p_document and is_current;
  insert into public.document_versions (id, document_id, version_label, storage_path, file_format, size_bytes, effective_date, is_current, uploaded_by)
    values (p_version_id, p_document, btrim(p_version_label), v_path, p_file_format, p_size, p_effective, true, auth.uid());
  perform private.log_audit('document.version', 'document', p_document, jsonb_build_object('version', p_version_label));
  return p_version_id;
end $$;

create function public.staff_set_document_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('documents.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('draft','published','archived') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if p_status = 'published' and not exists (select 1 from public.document_versions where document_id = p_id and is_current) then raise exception 'no_current_version' using errcode = '22023'; end if;
  update public.documents set status = p_status where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.log_audit('document.status', 'document', p_id, jsonb_build_object('status', p_status));
end $$;

revoke all on function public.get_published_documents(text, text, integer, integer), public.staff_upsert_document(uuid, text, text, text, text, text, text),
  public.staff_add_document_version(uuid, uuid, text, text, bigint, date), public.staff_set_document_status(uuid, text) from public, anon, authenticated;
grant execute on function public.get_published_documents(text, text, integer, integer) to anon, authenticated;
grant execute on function public.staff_upsert_document(uuid, text, text, text, text, text, text), public.staff_add_document_version(uuid, uuid, text, text, bigint, date),
  public.staff_set_document_status(uuid, text) to authenticated;

commit;
-- Rollback: drop the five functions (incl. is_published_document_file) and five storage policies (documents_*), delete the bucket's objects and the bucket, drop tables document_versions, documents, document_categories,
-- no permission key was added.
