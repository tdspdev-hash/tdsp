-- 0031_staff_farmer_group_summary (applied to DEV and PROD on 15 Dec 2026). Purpose: the staff "Farmers & Groups" page can show counts by
-- region and district instead of four totals. farmers and farmer_groups hold only region, district, status and is_sample (no
-- names or contacts, by design) and have no read policy, so staff cannot read them. This adds ONE read-only function for people
-- who already hold dashboard.view (the permission admin_overview() uses for the same counts). It returns counts only.
-- Additive only: no table, column, policy or existing function is changed.

create function public.staff_farmer_group_summary()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('dashboard.view') then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((
    with u as (
      select 'f' as kind, region_id, district_id, status, is_sample from public.farmers
      union all
      select 'g', region_id, district_id, status, is_sample from public.farmer_groups
    ), j as (
      select region_id, district_id,
             count(*) filter (where kind = 'f' and status = 'active') as farmers_active, count(*) filter (where kind = 'f' and status = 'inactive') as farmers_inactive, count(*) filter (where kind = 'f' and is_sample) as farmers_sample,
             count(*) filter (where kind = 'g' and status = 'active') as groups_active, count(*) filter (where kind = 'g' and status = 'inactive') as groups_inactive, count(*) filter (where kind = 'g' and is_sample) as groups_sample
      from u group by region_id, district_id
    )
    select jsonb_agg(jsonb_build_object(
             'region_id', j.region_id, 'region', rr.name, 'district_id', j.district_id, 'district', rd.name,
             'farmers_active', j.farmers_active, 'farmers_inactive', j.farmers_inactive, 'farmers_sample', j.farmers_sample,
             'groups_active', j.groups_active, 'groups_inactive', j.groups_inactive, 'groups_sample', j.groups_sample)
           order by rr.name nulls last, rd.name nulls last)
    from j left join public.ref_regions rr on rr.id = j.region_id left join public.ref_districts rd on rd.id = j.district_id
  ), '[]'::jsonb);
end $$;

revoke all on function public.staff_farmer_group_summary() from public, anon;
grant execute on function public.staff_farmer_group_summary() to authenticated;
