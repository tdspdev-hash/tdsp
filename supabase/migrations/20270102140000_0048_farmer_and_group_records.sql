-- 0048: administrators record farmers and groups by name, and list them under a district.
-- Applied to DEV and PROD, 2 Jan 2027, on Ecky's approval. Additive: six nullable columns and two admin-only functions. Existing rows are not changed.
-- Supersedes 0012's "counts only, no names or contacts" (Ecky, 2 Jan 2027). The tables keep RLS with no policies and no
-- grants, so names and phones are reachable only through these functions. Counts stay as before for dashboard.view.

begin;

alter table public.farmers
  add column full_name text check (char_length(btrim(full_name)) between 3 and 200),
  add column phone     text check (phone ~ '^\+255[0-9]{9}$'),
  add column gender    text check (gender in ('male', 'female'));
alter table public.farmer_groups
  add column name         text check (char_length(btrim(name)) between 3 and 200),
  add column contact_name text check (char_length(btrim(contact_name)) between 3 and 200),
  add column phone        text check (phone ~ '^\+255[0-9]{9}$');

-- p_kind: 'farmer' or 'group'. p_data: name, phone, gender (farmer), contact_name (group), region_id, district_id.
create function public.admin_add_farmer_record(p_kind text, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_region smallint := (p_data ->> 'region_id')::smallint; v_district integer := (p_data ->> 'district_id')::integer;
        v_name text := btrim(p_data ->> 'name'); v_phone text := p_data ->> 'phone';
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_name is null or v_phone is null then raise exception 'required' using errcode = '22023'; end if;
  if not exists (select 1 from public.ref_districts where id = v_district and region_id = v_region) then raise exception 'bad_district' using errcode = '22023'; end if;
  if p_kind = 'farmer' then
    if p_data ->> 'gender' is null then raise exception 'required' using errcode = '22023'; end if;
    if exists (select 1 from public.farmers where phone = v_phone and lower(full_name) = lower(v_name)) then raise exception 'already_recorded' using errcode = '23505'; end if;
    insert into public.farmers (region_id, district_id, full_name, phone, gender)
    values (v_region, v_district, v_name, v_phone, p_data ->> 'gender') returning id into v_id;
  elsif p_kind = 'group' then
    if nullif(btrim(p_data ->> 'contact_name'), '') is null then raise exception 'required' using errcode = '22023'; end if;
    if exists (select 1 from public.farmer_groups where district_id = v_district and lower(name) = lower(v_name)) then raise exception 'already_recorded' using errcode = '23505'; end if;
    insert into public.farmer_groups (region_id, district_id, name, contact_name, phone)
    values (v_region, v_district, v_name, btrim(p_data ->> 'contact_name'), v_phone) returning id into v_id;
  else
    raise exception 'bad_kind' using errcode = '22023';
  end if;
  perform private.log_audit('farmers.record_added', p_kind, v_id, '{}'::jsonb);
  return v_id;
end $$;

-- The farmers and groups of one district (null ids = records without a location).
create function public.admin_list_district_farmers(p_region smallint, p_district integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.kind, x.name nulls last, x.created_at)
    from (
      select 'farmer' as kind, id, full_name as name, null::text as contact_name, phone, gender, status, is_sample, created_at
        from public.farmers where region_id is not distinct from p_region and district_id is not distinct from p_district
      union all
      select 'group', id, name, contact_name, phone, null, status, is_sample, created_at
        from public.farmer_groups where region_id is not distinct from p_region and district_id is not distinct from p_district
    ) x
  ), '[]'::jsonb);
end $$;

revoke all on function public.admin_add_farmer_record(text, jsonb), public.admin_list_district_farmers(smallint, integer) from public, anon;
grant execute on function public.admin_add_farmer_record(text, jsonb), public.admin_list_district_farmers(smallint, integer) to authenticated;

commit;

-- Rollback (loses the names and phones): drop the two functions, then drop the six columns.
