-- 0039 (TDSP-CR-2026-004): fix forward of 0038. Applied to DEV only, 26 Dec 2026. NOT applied to PROD.
create or replace function private.save_organisation(p_uid uuid, p_org jsonb, p_reps jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_rep jsonb; v_pos integer := 0; v_path text; v_cert text := nullif(p_org ->> 'certificate_path', '');
begin
  -- Approved: locked. Submitted: locked once saved, so details can still be added ONCE after the application is taken
  -- (sign-up submits it straight after the email code, as with the ID document in 0026).
  if exists (select 1 from public.membership_applications where user_id = p_uid and status = 'approved')
     or (exists (select 1 from public.membership_applications where user_id = p_uid and status = 'submitted')
         and exists (select 1 from public.membership_organisations where user_id = p_uid)) then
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
