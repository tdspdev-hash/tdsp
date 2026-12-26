-- 0042 (TDSP-CR-2026-004): each representative of a group, NGO or institution also gives a copy of the ID document.
-- Additive: one nullable column; the two functions that handle the files learn about it. No row is changed.
-- Staff read it through admin_get_organisation (which already returns every column) with the same audited permission.

alter table public.organisation_representatives
  add column id_document_path text check (id_document_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$');

create or replace function private.organisation_file_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membership_organisations where certificate_path = p_name)
      or exists (select 1 from public.organisation_representatives where photo_path = p_name or id_document_path = p_name)
$$;

-- Change only the lines that handle files in private.save_organisation; stop if any is not there.
do $$
declare
  r record; d text := pg_get_functiondef('private.save_organisation(uuid,jsonb,jsonb)'::regprocedure); n text;
begin
  for r in
    select * from (values
      ($q$select nullif(r ->> 'photo_path', '') from jsonb_array_elements(p_reps) r)$q$,
       $q$select nullif(r ->> 'photo_path', '') from jsonb_array_elements(p_reps) r union all select nullif(r ->> 'id_document_path', '') from jsonb_array_elements(p_reps) r)$q$),
      ($q$id_type, id_number, photo_path)$q$, $q$id_type, id_number, photo_path, id_document_path)$q$),
      ($q$nullif(v_rep ->> 'photo_path', ''));$q$, $q$nullif(v_rep ->> 'photo_path', ''), nullif(v_rep ->> 'id_document_path', ''));$q$)
    ) t(old, new)
  loop
    n := replace(d, r.old, r.new);
    if n = d then raise exception '0042: expected line not found: %', r.old; end if;
    d := n;
  end loop;
  execute d;
end $$;
