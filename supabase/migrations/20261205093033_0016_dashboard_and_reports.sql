-- 0016_dashboard_and_reports -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205093033 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent). Verified by verification/0012_0016_verify.sql. Frozen: fix forward with a new file.
-- Depends on 0011-0015 (it reads their tables), 0007, 0002/0005, 0008b.
-- Phase 1 (03 sections E and H): admin overview COUNTS (members, groups, farmers, service requests, regions/districts) and monthly/quarterly/annual
-- reports. Everything here is read-only aggregates or permission-gated lists. Aggregates contain no personal data.
-- Google Sheets export is NOT a database feature: it needs a Google service account that is not available, and the Sheets-vs-Supabase decision is
-- still pending. These functions are the data source the export would call.

begin;

-- Permission catalogue additions for this module (moved here from 0011, 5 Dec 2026). Catalogue only; grants nothing.
insert into public.permissions (key, area, description) values
  ('dashboard.view', 'dashboard', 'View the administration overview counts'),
  ('reports.export', 'reports', 'Generate period reports')
on conflict (key) do nothing;

-- Overview counts for the administration dashboard. Needs dashboard.view.
create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('dashboard.view') then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'members_by_status',    (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from public.memberships group by status) x),
    'members_by_category',  (select coalesce(jsonb_object_agg(coalesce(category, 'unassigned'), c), '{}') from (select category, count(*) c from public.memberships where status = 'active' group by category) x),
    'applications_by_status', (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from public.membership_applications group by status) x),
    'requests_by_status',   (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from public.service_requests group by status) x),
    'requests_by_type',     (select coalesce(jsonb_object_agg(service_type, c), '{}') from (select service_type, count(*) c from public.service_requests group by service_type) x),
    'farmers',              (select count(*) from public.farmers where status = 'active'),
    'groups',               (select count(*) from public.farmer_groups where status = 'active'),
    'regions_with_farmers', (select count(distinct region_id) from public.farmers where region_id is not null),
    'districts_with_farmers', (select count(distinct district_id) from public.farmers where district_id is not null),
    'providers_by_verification', (select coalesce(jsonb_object_agg(verification_status, c), '{}') from (select verification_status, count(*) c from public.service_providers group by verification_status) x),
    'listings_by_status',   (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from public.market_listings group by status) x),
    'requirements_by_status', (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from public.buyer_requirements group by status) x),
    'matches',              (select count(*) from public.market_matches),
    'documents_published',  (select count(*) from public.documents where status = 'published')
  );
end $$;

-- Work queue for staff: each tile is returned only if the caller holds that tile's permission.
create function public.staff_work_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not private.is_staff_or_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if private.has_permission('admission.record') then
    r := r || jsonb_build_object('applications_waiting', (select jsonb_build_object('count', count(*), 'oldest', min(created_at)) from public.membership_applications where status = 'submitted'));
  end if;
  if private.has_permission('services.manage') then
    r := r || jsonb_build_object('requests_open', (select jsonb_build_object('count', count(*), 'oldest', min(created_at)) from public.service_requests where status in ('submitted','in_review','in_progress')));
  end if;
  if private.has_permission('marketplace.manage') then
    r := r || jsonb_build_object('listings_waiting', (select jsonb_build_object('count', count(*), 'oldest', min(created_at)) from public.market_listings where status = 'submitted'));
  end if;
  if private.has_permission('providers.manage') then
    r := r || jsonb_build_object('providers_unverified', (select count(*) from public.service_providers where verification_status = 'unverified'));
  end if;
  return r;
end $$;

-- Application review list (no private details). Needs admission.record, the same permission that records the decision.
create function public.staff_list_applications(p_status text default null, p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, reference text, full_name text, applicant_type text, requested_category text, region text, district text, status text,
               created_at timestamptz, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('admission.record') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select a.id, a.reference, a.full_name, a.applicant_type, a.requested_category, a.region, a.district, a.status, a.created_at, a.reviewed_at
    from public.membership_applications a where p_status is null or a.status = p_status
    order by a.created_at desc, a.id limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- Member directory. Needs members.view. Basic fields only (no date of birth, identification or photo).
create function public.admin_list_members(p_category text default null, p_status text default null, p_limit integer default 50, p_offset integer default 0)
returns table (membership_id uuid, user_id uuid, member_number text, full_name text, category text, status text, region text, district text, valid_until date)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('members.view') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select m.id, m.user_id, m.member_number, p.full_name, m.category, m.status, p.region, p.district, m.valid_until
    from public.memberships m left join public.profiles p on p.id = m.user_id
    where (p_category is null or m.category = p_category) and (p_status is null or m.status = p_status)
    order by m.member_number limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- Period report (monthly, quarterly, annual: the caller chooses the dates). Aggregates only. Needs reports.export. Range limited to 366 days.
create function public.report_period_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('reports.export') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'invalid_range' using errcode = '22023'; end if;
  perform private.log_audit('report.generated', 'report', null, jsonb_build_object('from', p_from, 'to', p_to));
  return jsonb_build_object(
    'from', p_from, 'to', p_to,
    'applications_received', (select count(*) from public.membership_applications where created_at::date between p_from and p_to),
    'applications_approved', (select count(*) from public.membership_applications where status = 'approved' and reviewed_at::date between p_from and p_to),
    'applications_rejected', (select count(*) from public.membership_applications where status = 'rejected' and reviewed_at::date between p_from and p_to),
    'members_approved_by_category', (select coalesce(jsonb_object_agg(coalesce(category, 'unassigned'), c), '{}') from (select category, count(*) c from public.memberships where approved_at::date between p_from and p_to group by category) x),
    'requests_received_by_type', (select coalesce(jsonb_object_agg(service_type, c), '{}') from (select service_type, count(*) c from public.service_requests where created_at::date between p_from and p_to group by service_type) x),
    'requests_closed', (select count(*) from public.service_requests where closed_at::date between p_from and p_to),
    'listings_submitted', (select count(*) from public.market_listings where created_at::date between p_from and p_to),
    'requirements_submitted', (select count(*) from public.buyer_requirements where created_at::date between p_from and p_to),
    'matches_made', (select count(*) from public.market_matches where created_at::date between p_from and p_to),
    'farmers_registered', (select count(*) from public.farmers where created_at::date between p_from and p_to)
  );
end $$;

revoke all on function public.admin_overview(), public.staff_work_queue(), public.staff_list_applications(text, integer, integer),
  public.admin_list_members(text, text, integer, integer), public.report_period_summary(date, date) from public, anon, authenticated;
grant execute on function public.admin_overview(), public.staff_work_queue(), public.staff_list_applications(text, integer, integer),
  public.admin_list_members(text, text, integer, integer), public.report_period_summary(date, date) to authenticated;

commit;
-- Rollback (also delete the permission keys this file added: dashboard.view, reports.export): drop the five functions.
