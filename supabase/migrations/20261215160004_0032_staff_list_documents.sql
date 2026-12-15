-- 0032_staff_list_documents (applied to DEV and PROD on 15 Dec 2026). Purpose: the staff Documents page must list drafts and archived documents.
-- Today the page reads get_published_documents(), so a document uploaded as a draft never appears and cannot be published
-- later. documents and document_versions have no read policy. This adds ONE read-only function for people who already hold
-- documents.manage (the permission every staff document function and the storage rules use). It returns the same fields as
-- the public list plus status and who created it.
-- Additive only: no table, column, policy or existing function is changed.

create function public.staff_list_documents()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('documents.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', d.id, 'document_code', d.document_code, 'title_sw', d.title_sw, 'title_en', d.title_en,
             'description_sw', d.description_sw, 'description_en', d.description_en, 'category_key', d.category_key, 'status', d.status,
             'version_label', v.version_label, 'file_format', v.file_format, 'size_bytes', v.size_bytes, 'storage_path', v.storage_path,
             'created_at', d.created_at, 'updated_at', d.updated_at, 'created_by_name', p.full_name) order by d.created_at desc, d.id)
    from (select * from public.documents order by created_at desc limit 500) d
    left join public.document_versions v on v.document_id = d.id and v.is_current
    left join public.profiles p on p.id = d.created_by
  ), '[]'::jsonb);
end $$;

revoke all on function public.staff_list_documents() from public, anon;
grant execute on function public.staff_list_documents() to authenticated;
