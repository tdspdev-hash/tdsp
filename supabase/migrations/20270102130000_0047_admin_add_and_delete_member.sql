-- 0047: an administrator can register a person as a pending applicant, and delete a person entirely.
-- Applied to DEV and PROD, 2 Jan 2027, on Ecky's approval. Additive: four functions. No table, policy or existing row changes when it is applied.
-- Delete includes verified payment records (Ecky's decision, 2 Jan 2027). It cannot be undone.
-- Every function checks the administrator role itself.

begin;

-- The same checks an agent gets, without the agent's limit.
create function public.admin_check_new_person(p_phone text, p_id_type text, p_id_number text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where phone = p_phone) or exists (select 1 from auth.users where phone = ltrim(p_phone, '+')) then return 'phone_used'; end if;
  if p_id_number is not null and exists (select 1 from public.applicant_private_details where id_type = p_id_type and upper(id_number) = upper(btrim(p_id_number))) then return 'id_used'; end if;
  return 'ok';
end $$;

create function public.admin_register_applicant_photo(p_user uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_meta jsonb;
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if private.details_locked(p_user) then raise exception 'details_locked' using errcode = '22023'; end if;
  if p_path is null or p_path !~ ('^' || p_user::text || '/[0-9a-f-]{36}\.(jpg|png)$') then raise exception 'invalid_photo_path' using errcode = '22023'; end if;
  select o.metadata into v_meta from storage.objects o where o.bucket_id = 'applicant-photos' and o.name = p_path;
  if not found then raise exception 'photo_not_found' using errcode = '22023'; end if;
  if coalesce(v_meta ->> 'mimetype', '') not in ('image/jpeg', 'image/png') or coalesce((v_meta ->> 'size')::bigint, 0) not between 1 and 5242880 then
    raise exception 'invalid_photo_file' using errcode = '22023';
  end if;
  insert into public.applicant_private_details (user_id, photo_path, photo_uploaded_at, photo_content_type, photo_size_bytes)
  values (p_user, p_path, now(), v_meta ->> 'mimetype', (v_meta ->> 'size')::bigint)
  on conflict (user_id) do update set photo_path = excluded.photo_path, photo_uploaded_at = excluded.photo_uploaded_at,
    photo_content_type = excluded.photo_content_type, photo_size_bytes = excluded.photo_size_bytes;
  perform private.log_audit('admin.photo_added', 'applicant', p_user, '{}'::jsonb);
end $$;

-- A pending application, reviewed and paid for like any other.
create function public.admin_submit_application(p_user uuid, p_applicant_type text, p_applicant_type_other text, p_occupation text, p_is_adult boolean)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('membership:' || p_user::text, 0));
  return private.take_application(p_user, p_applicant_type, p_applicant_type_other, p_occupation, p_is_adult, 'agent_assisted');
end $$;

-- p_id is an application id or a membership id, as listed on the Membership page. Returns the deleted account's id so
-- the server can remove that account's files. Staff accounts and your own account are refused. One transaction: if an
-- append-only history refers to the person (for example service request events), nothing is deleted.
create function public.admin_delete_person(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  select user_id into v_user from public.membership_applications where id = p_id;
  if v_user is null then select user_id into v_user from public.memberships where id = p_id; end if;
  if v_user is null then raise exception 'person_not_found' using errcode = '22023'; end if;
  if v_user = auth.uid() then raise exception 'own_account' using errcode = '22023'; end if;
  if exists (select 1 from public.user_roles where user_id = v_user) then raise exception 'staff_account' using errcode = '22023'; end if;
  delete from public.memberships where user_id = v_user;
  delete from public.membership_applications where user_id = v_user;   -- cascades to membership_payments
  delete from public.businesses where owner_user_id = v_user;
  delete from auth.users where id = v_user;                            -- cascades to the rest
  perform private.log_audit('admin.person_deleted', 'applicant', v_user, '{}'::jsonb);
  return v_user;
end $$;

revoke all on function public.admin_check_new_person(text, text, text), public.admin_register_applicant_photo(uuid, text),
  public.admin_submit_application(uuid, text, text, text, boolean), public.admin_delete_person(uuid) from public, anon;
grant execute on function public.admin_check_new_person(text, text, text), public.admin_register_applicant_photo(uuid, text),
  public.admin_submit_application(uuid, text, text, text, boolean), public.admin_delete_person(uuid) to authenticated;

commit;

-- Rollback: drop the four functions.
