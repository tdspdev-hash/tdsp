-- 0046 (TDSP-CR-2026-004): a group, NGO or institution also gives the document authorising the account manager.
-- Applied to DEV and PROD, 2 Jan 2027, on Ecky's approval. Apply BEFORE the form that sends authorisation_path is deployed.
-- Additive: one nullable column; the two functions that handle the files learn about it. No row is changed.
-- Staff read it through admin_get_organisation (which already returns every column) with the same audited permission.

begin;

alter table public.membership_organisations
  add column authorisation_path text check (authorisation_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|pdf)$');

create or replace function private.organisation_file_is_registered(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membership_organisations where certificate_path = p_name or authorisation_path = p_name)
      or exists (select 1 from public.organisation_representatives where photo_path = p_name or id_document_path = p_name)
$$;

-- Change only the lines that handle files in private.save_organisation; stop if any is not there.
do $$
declare
  r record; d text := pg_get_functiondef('private.save_organisation(uuid,jsonb,jsonb)'::regprocedure); n text;
begin
  for r in
    select * from (values
      ($q$select v_cert as x union all$q$, $q$select v_cert as x union all select nullif(p_org ->> 'authorisation_path', '') union all$q$),
      ($q$registered_on, certificate_path)$q$, $q$registered_on, certificate_path, authorisation_path)$q$),
      ($q$, v_cert);$q$, $q$, v_cert, nullif(p_org ->> 'authorisation_path', ''));$q$)
    ) t(old, new)
  loop
    n := replace(d, r.old, r.new);
    if n = d then raise exception '0046: expected line not found: %', r.old; end if;
    d := n;
  end loop;
  execute d;
end $$;

commit;
