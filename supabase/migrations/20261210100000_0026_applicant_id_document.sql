-- 0026_applicant_id_document: a scan or photograph of the applicant's identification document (NIDA, Voter ID or
-- Driving Licence), kept in a PRIVATE bucket. PREPARED, NOT APPLIED (needs Ecky's approval; DEV first, then PROD).
--
-- Why: the identification NUMBER alone proves nothing (anyone can type digits). Ecky decided on 10 Dec 2026 that
-- applicants may upload the document so TDSP staff can compare it with the number and the passport photograph.
-- This reverses the earlier "no document scan" rule (doc 18, Revision 4). Retention and who may view are still open
-- (D23, D24); no retention period is invented here.
--
-- Additive only: new columns, new functions, one new bucket and two policies. No existing function, table or policy is
-- changed or dropped, so the existing photo, details and application flows keep working exactly as before.
-- The application-submit function is NOT changed: the document is required by the form, not yet by the database
-- (so agent-assisted registrations and people already registered are not blocked).
-- Same controls as the photograph (0003): owner-only insert into their own folder, no client select/update/delete,
-- read only with the explicit permission 'applicant_private.view' and only for a REGISTERED file, every view audited.
-- Depends on 0003_applicant_private_details.

begin;

alter table public.applicant_private_details
  add column id_document_path         text,
  add column id_document_uploaded_at  timestamptz,
  add column id_document_content_type text,
  add column id_document_size_bytes   bigint,
  add constraint id_document_path_shape check (id_document_path is null or id_document_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$');

-- True when a storage object path is the document registered on an applicant's private record (used by the storage policy).
create function private.id_document_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applicant_private_details where id_document_path = p_name)
$$;
revoke all on function private.id_document_is_registered(text) from public, anon, authenticated;
grant execute on function private.id_document_is_registered(text) to authenticated;

-- Links an object the caller has already uploaded to their own folder. Allowed while the details are unlocked, and also
-- once after the application is taken if NO document is on file yet (so a failed upload can be completed); a document
-- that is already on file cannot be replaced through the API after the details are locked.
create function public.register_my_id_document(p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_meta jsonb; v_has_doc boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select coalesce(d.id_document_path is not null, false) into v_has_doc from public.applicant_private_details d where d.user_id = v_uid;
  if private.details_locked(v_uid) and coalesce(v_has_doc, false) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_path is null or p_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.(jpg|png|pdf)$') then
    raise exception 'invalid_id_document_path' using errcode = '22023';
  end if;
  select o.metadata into v_meta from storage.objects o where o.bucket_id = 'applicant-id-documents' and o.name = p_path and o.owner_id = v_uid::text;
  if not found then raise exception 'id_document_not_found' using errcode = '22023'; end if;
  -- Defence in depth: the bucket enforces the declared type and size; re-check the stored metadata. Contents are NOT inspected.
  if coalesce(v_meta ->> 'mimetype', '') not in ('image/jpeg', 'image/png', 'application/pdf') or coalesce((v_meta ->> 'size')::bigint, 0) not between 1 and 5242880 then
    raise exception 'invalid_id_document_file' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, id_document_path, id_document_uploaded_at, id_document_content_type, id_document_size_bytes)
  values (v_uid, p_path, now(), v_meta ->> 'mimetype', (v_meta ->> 'size')::bigint)
  on conflict (user_id) do update set id_document_path = excluded.id_document_path, id_document_uploaded_at = excluded.id_document_uploaded_at,
    id_document_content_type = excluded.id_document_content_type, id_document_size_bytes = excluded.id_document_size_bytes;
end $$;

-- Whether the caller has a document on file (never the path).
create function public.get_my_id_document_status()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select d.id_document_path is not null from public.applicant_private_details d where d.user_id = (select auth.uid())), false)
$$;

-- Administrative read of the document's storage path: requires the explicit permission, is audited, one applicant at a time.
create function public.admin_get_applicant_id_document(p_user_id uuid)
returns table (id_document_path text, id_document_content_type text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('applicant_private.view') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.log_audit('applicant_id_document.view', 'applicant', p_user_id, '{}'::jsonb);   -- no values in the log
  return query select d.id_document_path, d.id_document_content_type from public.applicant_private_details d where d.user_id = p_user_id;
end $$;

revoke all on function public.register_my_id_document(text), public.get_my_id_document_status(), public.admin_get_applicant_id_document(uuid) from public, anon, authenticated;
grant execute on function public.register_my_id_document(text), public.get_my_id_document_status(), public.admin_get_applicant_id_document(uuid) to authenticated;

-- Private bucket. PROPOSED limits (not yet confirmed by TDSP): 5 MB; JPEG, PNG or PDF. Keep in step with lib/membership/idDocument.ts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('applicant-id-documents', 'applicant-id-documents', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy applicant_id_documents_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'applicant-id-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy applicant_id_documents_select_permitted on storage.objects
  for select to authenticated
  using (bucket_id = 'applicant-id-documents'
         and (select private.has_permission('applicant_private.view'))
         and (select private.id_document_is_registered(name)));

commit;
