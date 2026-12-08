-- 0012_farmers_and_groups_counts -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205092815 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent). Verified by verification/0012_0016_verify.sql. Frozen: fix forward with a new file.
-- Depends on 0011 (ref_regions, ref_districts) and 0001 (private.touch_updated_at).
-- Phase 1 (03 section E): the admin overview shows COUNTS of farmers and groups and of regions/districts reached. This migration adds ONLY the two tables those
-- counts read. 0016 (admin_overview, report_period_summary) reads exactly: farmers.status, farmers.region_id, farmers.district_id, farmers.created_at and
-- farmer_groups.status.
-- NOT included, on purpose (a Farmers & Groups management module was not approved; it needs a written change request): no permission keys, no list/create/edit
-- functions, no value-chain tags, no group-membership links, no contact details, no village/ward, no link to member accounts, no gender breakdown.
-- Rows are loaded only by an approved data load (as for reference data). The tables have RLS on and NO policies and NO grants: nothing can read or write them
-- through the API. The counts are exposed only through 0016's aggregate functions, which are guarded by the dashboard.view permission.
-- NO personal data: a row carries only a location, a status and timestamps (no name, no contact). Decision 5 Dec 2026: only fields the counts require.
-- Real farmer data must not be loaded until TDSP owns the project and approves the load (see CLAUDE.md); is_sample marks synthetic rows.

begin;

create table public.farmer_groups (
  id          uuid primary key default gen_random_uuid(),
  region_id   smallint references public.ref_regions (id) on delete restrict,
  district_id integer  references public.ref_districts (id) on delete restrict,
  status      text not null default 'active' check (status in ('active','inactive')),
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index farmer_groups_status on public.farmer_groups (status);

create table public.farmers (
  id          uuid primary key default gen_random_uuid(),
  region_id   smallint references public.ref_regions (id) on delete restrict,
  district_id integer  references public.ref_districts (id) on delete restrict,
  status      text not null default 'active' check (status in ('active','inactive')),
  is_sample   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index farmers_location on public.farmers (region_id, district_id);
create index farmers_status on public.farmers (status);

alter table public.farmer_groups enable row level security;
alter table public.farmers       enable row level security;
revoke all on public.farmer_groups, public.farmers from public, anon, authenticated;
create trigger farmer_groups_touch before update on public.farmer_groups for each row execute function private.touch_updated_at();
create trigger farmers_touch       before update on public.farmers       for each row execute function private.touch_updated_at();

commit;
-- Rollback: drop tables public.farmers and public.farmer_groups (loses any loaded rows). No functions or permission keys were added.
