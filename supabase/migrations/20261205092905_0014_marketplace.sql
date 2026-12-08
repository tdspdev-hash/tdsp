-- 0014_marketplace -- APPLIED to DEV (qpeqnnfnmoancrotoliv) on 5 Dec 2026 as history version 20261205092905 via MCP apply_migration (the tool wraps it in its own transaction, so begin/commit below were not sent). Verified by verification/0012_0016_verify.sql. Frozen: fix forward with a new file.
-- Depends on 0005/0006 (private.membership_state), 0011 (ref_regions, ref_districts, value_chains); adds its own marketplace.manage key, 0001 helpers.
-- Phase 1 (03 section G): farmers list available produce, buyers list requirements, TDSP performs the matching/connection.
-- DECIDED defaults (D-5, 5 Dec 2026, to be confirmed by TDSP under DB-14): only signed-in ACTIVE members may list or post; listings and requirements are NOT public:
-- visible to active members (approved listings and open requirements, without the owner's identity or contact) and to authorised staff. No price, transaction, payment, rating or guarantee exists anywhere in this design: TDSP only connects.

begin;

-- Permission catalogue additions for this module (moved here from 0011, 5 Dec 2026). Catalogue only; grants nothing.
insert into public.permissions (key, area, description) values
  ('marketplace.manage', 'marketplace', 'Review listings and requirements and record matches')
on conflict (key) do nothing;

create table public.market_listings (
  id              uuid primary key default gen_random_uuid(),
  lister_id       uuid not null references auth.users (id) on delete cascade,
  produce         text not null check (char_length(btrim(produce)) between 2 and 100),
  value_chain_key text references public.value_chains (key) on delete set null,
  quantity_note   text check (char_length(quantity_note) <= 200),
  region_id       smallint references public.ref_regions (id) on delete restrict,
  district_id     integer  references public.ref_districts (id) on delete restrict,
  available_from  date,
  available_until date,
  status          text not null default 'submitted' check (status in ('submitted','approved','rejected','withdrawn','expired')),
  review_note     text check (char_length(review_note) <= 500),
  reviewed_by     uuid,
  reviewed_at     timestamptz,
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (available_until is null or available_from is null or available_until >= available_from)
);
create index market_listings_owner on public.market_listings (lister_id, created_at desc);
create index market_listings_status on public.market_listings (status, created_at);

create table public.buyer_requirements (
  id              uuid primary key default gen_random_uuid(),
  buyer_id        uuid not null references auth.users (id) on delete cascade,
  product         text not null check (char_length(btrim(product)) between 2 and 100),
  value_chain_key text references public.value_chains (key) on delete set null,
  quantity_note   text check (char_length(quantity_note) <= 200),
  region_id       smallint references public.ref_regions (id) on delete restrict,
  district_id     integer  references public.ref_districts (id) on delete restrict,
  needed_by       date,
  status          text not null default 'open' check (status in ('open','matched','closed','withdrawn')),
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index buyer_requirements_owner on public.buyer_requirements (buyer_id, created_at desc);
create index buyer_requirements_status on public.buyer_requirements (status, created_at);

-- TDSP's manual connection. Survives account removal of either side only as history (no cascade from users; cascade from the two rows).
create table public.market_matches (
  id             uuid primary key default gen_random_uuid(),
  listing_id     uuid not null references public.market_listings (id) on delete cascade,
  requirement_id uuid not null references public.buyer_requirements (id) on delete cascade,
  matched_by     uuid,
  note           text check (char_length(note) <= 500),
  created_at     timestamptz not null default now(),
  unique (listing_id, requirement_id)
);
create index market_matches_requirement on public.market_matches (requirement_id);

alter table public.market_listings    enable row level security;
alter table public.buyer_requirements enable row level security;
alter table public.market_matches     enable row level security;
revoke all on public.market_listings, public.buyer_requirements, public.market_matches from public, anon, authenticated;
create trigger market_listings_touch    before update on public.market_listings    for each row execute function private.touch_updated_at();
create trigger buyer_requirements_touch before update on public.buyer_requirements for each row execute function private.touch_updated_at();

-- Member: submit (active members only). No per-day limit (decision D-7, 5 Dec 2026: the proposed limit was removed until TDSP approves one).
create function public.submit_market_listing(p_produce text, p_value_chain text, p_quantity_note text, p_region smallint, p_district integer, p_from date, p_until date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  insert into public.market_listings (lister_id, produce, value_chain_key, quantity_note, region_id, district_id, available_from, available_until)
    values (auth.uid(), btrim(p_produce), p_value_chain, nullif(btrim(p_quantity_note), ''), p_region, p_district, p_from, p_until) returning id into v_id;
  perform private.log_audit('market_listing.submit', 'market_listing', v_id, '{}'::jsonb);
  return v_id;
end $$;

create function public.submit_buyer_requirement(p_product text, p_value_chain text, p_quantity_note text, p_region smallint, p_district integer, p_needed_by date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  insert into public.buyer_requirements (buyer_id, product, value_chain_key, quantity_note, region_id, district_id, needed_by)
    values (auth.uid(), btrim(p_product), p_value_chain, nullif(btrim(p_quantity_note), ''), p_region, p_district, p_needed_by) returning id into v_id;
  perform private.log_audit('buyer_requirement.submit', 'buyer_requirement', v_id, '{}'::jsonb);
  return v_id;
end $$;

-- Member: own rows only.
create function public.get_my_market_listings() returns setof public.market_listings
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query select * from public.market_listings l where l.lister_id = auth.uid() order by l.created_at desc, l.id limit 200;
end $$;
create function public.get_my_buyer_requirements() returns setof public.buyer_requirements
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query select * from public.buyer_requirements b where b.buyer_id = auth.uid() order by b.created_at desc, b.id limit 200;
end $$;
create function public.withdraw_my_market_listing(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  update public.market_listings set status = 'withdrawn' where id = p_id and lister_id = auth.uid() and status in ('submitted','approved');
end $$;
create function public.withdraw_my_buyer_requirement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  update public.buyer_requirements set status = 'withdrawn' where id = p_id and buyer_id = auth.uid() and status in ('open','matched');
end $$;

-- Active members may browse APPROVED listings and OPEN requirements. No owner identity or contact is returned: contact goes through TDSP's matching.
create function public.get_approved_market_listings(p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, produce text, value_chain_key text, quantity_note text, region_id smallint, district_id integer, available_from date, available_until date, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query select l.id, l.produce, l.value_chain_key, l.quantity_note, l.region_id, l.district_id, l.available_from, l.available_until, l.created_at
    from public.market_listings l where l.status = 'approved' and (l.available_until is null or l.available_until >= current_date)
    order by l.created_at desc, l.id limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0);
end $$;
create function public.get_open_buyer_requirements(p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, product text, value_chain_key text, quantity_note text, region_id smallint, district_id integer, needed_by date, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query select b.id, b.product, b.value_chain_key, b.quantity_note, b.region_id, b.district_id, b.needed_by, b.created_at
    from public.buyer_requirements b where b.status = 'open' and (b.needed_by is null or b.needed_by >= current_date)
    order by b.created_at desc, b.id limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- Staff (marketplace.manage): review, list, match. A match needs an APPROVED listing and an OPEN requirement.
create function public.staff_list_market_listings(p_status text default null, p_limit integer default 50, p_offset integer default 0)
returns setof public.market_listings language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('marketplace.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.market_listings l where p_status is null or l.status = p_status order by l.created_at desc, l.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;
create function public.staff_list_buyer_requirements(p_status text default null, p_limit integer default 50, p_offset integer default 0)
returns setof public.buyer_requirements language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('marketplace.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select * from public.buyer_requirements b where p_status is null or b.status = p_status order by b.created_at desc, b.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;
create function public.staff_review_market_listing(p_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('marketplace.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  update public.market_listings set status = p_decision, review_note = left(btrim(p_note), 500), reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id and status = 'submitted';
  if not found then raise exception 'not_reviewable' using errcode = '22023'; end if;
  perform private.log_audit('market_listing.review', 'market_listing', p_id, jsonb_build_object('decision', p_decision));
end $$;
create function public.staff_create_match(p_listing uuid, p_requirement uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.has_permission('marketplace.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.market_listings where id = p_listing and status = 'approved') then raise exception 'listing_not_approved' using errcode = '22023'; end if;
  if not exists (select 1 from public.buyer_requirements where id = p_requirement and status in ('open','matched')) then raise exception 'requirement_not_open' using errcode = '22023'; end if;
  insert into public.market_matches (listing_id, requirement_id, matched_by, note) values (p_listing, p_requirement, auth.uid(), left(btrim(p_note), 500))
    returning id into v_id;
  update public.buyer_requirements set status = 'matched' where id = p_requirement and status = 'open';
  perform private.log_audit('market.match', 'market_match', v_id, '{}'::jsonb);
  return v_id;
end $$;

revoke all on function public.submit_market_listing(text, text, text, smallint, integer, date, date), public.submit_buyer_requirement(text, text, text, smallint, integer, date),
  public.get_my_market_listings(), public.get_my_buyer_requirements(), public.withdraw_my_market_listing(uuid), public.withdraw_my_buyer_requirement(uuid),
  public.get_approved_market_listings(integer, integer), public.get_open_buyer_requirements(integer, integer),
  public.staff_list_market_listings(text, integer, integer), public.staff_list_buyer_requirements(text, integer, integer),
  public.staff_review_market_listing(uuid, text, text), public.staff_create_match(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.submit_market_listing(text, text, text, smallint, integer, date, date), public.submit_buyer_requirement(text, text, text, smallint, integer, date),
  public.get_my_market_listings(), public.get_my_buyer_requirements(), public.withdraw_my_market_listing(uuid), public.withdraw_my_buyer_requirement(uuid),
  public.get_approved_market_listings(integer, integer), public.get_open_buyer_requirements(integer, integer),
  public.staff_list_market_listings(text, integer, integer), public.staff_list_buyer_requirements(text, integer, integer),
  public.staff_review_market_listing(uuid, text, text), public.staff_create_match(uuid, uuid, text) to authenticated;

commit;
-- Rollback (loses all listings, requirements, matches): drop the twelve functions, then tables market_matches, buyer_requirements, market_listings.
