-- 0018 indexes and hardening. APPLIED to DEV 5 Dec 2026 (history version 20261205105751). See docs/markdown-files/37.
-- Forward-only, additive, no data change, no drops. Safe to re-run (if not exists / revoke is idempotent).
-- Applied through the MCP apply_migration (it wraps the SQL in a transaction), so no begin/commit here.

-- 1. Cover foreign keys that have no index (finding F1). Tables are empty today; cheap now, costly later.
create index if not exists businesses_region on public.businesses (region_id);
create index if not exists businesses_district on public.businesses (district_id);
create index if not exists businesses_value_chain on public.businesses (value_chain_key);

create index if not exists buyer_requirements_region on public.buyer_requirements (region_id);
create index if not exists buyer_requirements_district on public.buyer_requirements (district_id);
create index if not exists buyer_requirements_value_chain on public.buyer_requirements (value_chain_key);

create index if not exists farmer_groups_region on public.farmer_groups (region_id);
create index if not exists farmer_groups_district on public.farmer_groups (district_id);
create index if not exists farmers_district on public.farmers (district_id);

create index if not exists market_listings_region on public.market_listings (region_id);
create index if not exists market_listings_district on public.market_listings (district_id);
create index if not exists market_listings_value_chain on public.market_listings (value_chain_key);

create index if not exists service_providers_category on public.service_providers (category_key);
create index if not exists service_providers_region on public.service_providers (region_id);
create index if not exists service_providers_district on public.service_providers (district_id);

create index if not exists service_requests_assigned_to on public.service_requests (assigned_to);
create index if not exists documents_category on public.documents (category_key);

-- Deliberately NOT indexed: category_entitlements.entitlement_key, service_type_routing.department_key,
-- staff_permissions.permission and granted_by. These parents are tiny, so a scan is free.

-- 2. Remove the default PUBLIC execute on a private trigger function (finding F2).
-- Anon already cannot reach schema "private"; this closes the one-grant-away gap.
-- It is a trigger function, so triggers keep firing (execute is checked at CREATE TRIGGER, not at fire time).
revoke execute on function private.route_service_request() from public, anon;

-- 3. Keep updated_at honest on two tables that have the column but no trigger (finding F4).
drop trigger if exists membership_settings_touch on public.membership_settings;
create trigger membership_settings_touch before update on public.membership_settings
  for each row execute function private.touch_updated_at();

drop trigger if exists service_type_routing_touch on public.service_type_routing;
create trigger service_type_routing_touch before update on public.service_type_routing
  for each row execute function private.touch_updated_at();

-- Not included: the RLS policy rewrite proposed earlier as F3. Re-checked: all 11 policies already use
-- (select auth.uid()); the first audit query missed that spelling. No change needed.
