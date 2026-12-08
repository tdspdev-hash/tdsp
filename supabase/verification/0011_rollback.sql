-- Rollback for 0011_reference_locations_and_routing. NOT to be run unless Ecky approves a rollback. One transaction.
--
-- CONSEQUENCES, read before running:
--  1. Dropping public.service_request_events DELETES the whole request history (every "submitted" event and every staff status change with its note).
--     It cannot be rebuilt: the current status of each request survives in service_requests, the past transitions do not. The audit_log keeps
--     'service_request.submit' and 'service_request.update' entries (action, request id, from/to status), which is a partial record only.
--  2. Dropping service_requests.department_key and assigned_to DELETES every routing and assignment already made on requests.
--  3. Dropping departments / service_type_routing deletes the department list and the routing map; ref_regions, ref_districts and value_chains are dropped with
--     whatever TDSP data was loaded into them. Export them first if they hold approved data.
--  4. Deleting the permission key reference.manage first requires removing any staff_permissions rows that grant it (the FK would otherwise refuse).
--  5. Members lose nothing else: submit_service_request is restored to the 0007 behaviour (including the 10-per-24-hours limit, which D-7 had removed).
-- If any consequence is not acceptable, STOP: prefer a forward fix migration to a rollback.
--
-- The 0007 function text below is copied verbatim from supabase/migrations/20261205072549_0007_service_requests.sql (lines 84-123, `create function` changed to
-- `create or replace function`). Its grants (authenticated only) survive `create or replace`; they are re-issued anyway.
-- After running, confirm the restore: md5(pg_get_functiondef('public.submit_service_request(text,text,text)'::regprocedure)) must equal
-- 76f7a27d33be8733b6a33d83895294de (value taken from DEV on 5 Dec 2026 before 0011 was applied).

begin;

-- 1. Restore the original 0007 submit_service_request FIRST (it must not reference service_request_events any more).
create or replace function public.submit_service_request(p_service_type text, p_subject text, p_description text default null)
returns table (id uuid, reference text)
language plpgsql security definer set search_path = '' as $$
declare
  v_year integer := extract(year from now())::integer;
  v_n    integer;
  v_id   uuid;
  v_ref  text;
begin
  if auth.uid() is null or not exists (select 1 from private.membership_state(auth.uid()) s where s.status = 'active') then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if p_service_type is null or p_service_type not in ('membership', 'project', 'financial_linkage', 'market', 'training', 'other') then
    raise exception 'invalid_service_type' using errcode = '22023';
  end if;
  if p_subject is null or char_length(btrim(p_subject)) not between 3 and 150 then
    raise exception 'invalid_subject' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 2000 then
    raise exception 'invalid_description' using errcode = '22023';
  end if;
  -- Any ACTIVE member may request any of the six Phase 1 types. Service requests are a BASELINE member feature (rbac-audit.md
  -- section 8; 03 section D lists the six categories for members). The earlier draft required an APPROVED category entitlement
  -- per type, but category_entitlements is empty (TDSP has approved no benefit), so that check would refuse every request.
  -- If TDSP later decides some types are category benefits, tighten this with a new migration; do not invent that rule here.
  if (select count(*) from public.service_requests r
       where r.user_id = auth.uid() and r.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  insert into private.service_request_counter as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1
    returning c.last_value into v_n;
  v_ref := 'SRV/' || lpad(v_n::text, 4, '0') || '/' || v_year::text;

  insert into public.service_requests (reference, user_id, service_type, subject, description)
    values (v_ref, auth.uid(), p_service_type, btrim(p_subject), nullif(btrim(coalesce(p_description, '')), ''))
    returning public.service_requests.id into v_id;

  perform private.log_audit('service_request.submit', 'service_request', v_id, jsonb_build_object('type', p_service_type));
  return query select v_id, v_ref;
end $$;
revoke all on function public.submit_service_request(text, text, text) from public, anon, authenticated;
grant execute on function public.submit_service_request(text, text, text) to authenticated;

-- 2. Drop the five functions added by 0011.
drop function if exists public.get_my_service_request_events(uuid);
drop function if exists public.staff_list_service_requests(text, text, integer, integer);
drop function if exists public.staff_update_service_request(uuid, text, text, text, uuid, text, boolean, boolean);
drop function if exists public.staff_set_service_routing(text, text);
drop function if exists public.staff_upsert_department(text, text, text, boolean);

-- 3. Routing trigger, its function, the indexes and the two columns on service_requests (see consequence 2).
drop trigger if exists service_requests_route on public.service_requests;
drop function if exists private.route_service_request();
drop index if exists public.service_requests_department;
drop index if exists public.service_requests_status_created;
alter table public.service_requests drop column if exists department_key, drop column if exists assigned_to;

-- 4. Tables (see consequences 1 and 3). Order respects the foreign keys.
drop table if exists public.service_request_events;
drop table if exists public.service_type_routing;
drop table if exists public.departments;
drop table if exists public.value_chains;
drop table if exists public.ref_districts;
drop table if exists public.ref_regions;

-- 5. The one permission key this migration added (see consequence 4).
delete from public.staff_permissions where permission = 'reference.manage';
delete from public.permissions where key = 'reference.manage';

commit;

-- 6. If the migration was recorded in the history, remove its row (replace with the version the apply returned):
--    delete from supabase_migrations.schema_migrations where version = '<version assigned on apply>';
--    Then rename the file back out of supabase/migrations/ into supabase/proposals/ so file order and history agree again.
