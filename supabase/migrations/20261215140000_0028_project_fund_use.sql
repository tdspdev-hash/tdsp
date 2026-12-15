-- 0028 project fund use ("how the money was used"). Approved by Ecky 15 Dec 2026 (DEV). DEV: applied 15 Dec 2026 after a rolled-back dry run with 48 behaviour checks
-- (supabase/verification/0028_project_fund_use_behaviour_test.sql). PROD: NOT applied; needs Ecky's separate authorization and 0027 on PROD first.
-- Scope: TDSP-CR-2026-001, follow-up requested by Ecky 15 Dec 2026: a COMPLETED project shows that it is completed, how much was
-- collected (already built, from 0027) and HOW THE FUNDS WERE USED. Category 4 (additional scope), same change request.
--
-- Design (nothing is invented; every line is typed by staff from TDSP's own records):
--   * One row per use of money: a short description in Kiswahili and English, and an amount in whole TSh.
--   * Staff with funding.manage add, edit and delete lines while the statement is NOT public.
--   * The total of the lines can never exceed the VERIFIED money collected for that project (you cannot report spending money
--     TDSP has not confirmed receiving). Spending less than collected is allowed: the page then shows the unspent balance.
--   * Publishing is a second person's decision (same principle as payments): funding.verify, never a person who wrote any of the lines.
--     The statement is public only when: the project is published AND completed AND the statement is published.
--   * While published, lines are locked. To correct, a funding.verify holder unpublishes it, staff fix it, and a second person republishes.
--   * No donor names, no receipts or documents, no per-supplier details (a later release if TDSP asks).
--
-- Reuses (all exist from 0004 / 0027): private.has_permission, private.log_audit, private.touch_updated_at, public.projects,
-- public.project_contribution_payments. Changes nothing existing except TWO new nullable columns on projects.
-- Run as role postgres. One transaction: any error rolls everything back.

begin;

-- ============================================================================
-- 1. Publication marker on the project row (public with the published row, like the funding target).
--    No client write grant: changes only through staff_publish_project_fund_use().
-- ============================================================================
alter table public.projects
  add column fund_use_published_at timestamptz,
  add column fund_use_published_by uuid;
comment on column public.projects.fund_use_published_at is 'NULL = the "how the funds were used" statement is not public. Set and cleared only by staff_publish_project_fund_use().';

-- ============================================================================
-- 2. The lines. Read by staff with a funding permission; public reads go through get_project_fund_uses() only.
-- ============================================================================
create table public.project_fund_uses (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete restrict,
  description_sw text not null check (char_length(btrim(description_sw)) between 1 and 300),
  description_en text not null check (char_length(btrim(description_en)) between 1 and 300),
  amount_tzs     bigint not null check (amount_tzs > 0 and amount_tzs <= 1000000000000),
  sort_order     integer not null default 0 check (sort_order between 0 and 1000),
  created_by     uuid not null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.project_fund_uses is 'One line of "how the funds were used" for a completed project. Typed by staff from TDSP records; public only through get_project_fund_uses() after a second person publishes it.';
create index project_fund_uses_project_idx on public.project_fund_uses (project_id, sort_order);
create trigger project_fund_uses_touch before update on public.project_fund_uses
  for each row execute function private.touch_updated_at();

alter table public.project_fund_uses enable row level security;
revoke all on public.project_fund_uses from public, anon, authenticated;
grant select on public.project_fund_uses to authenticated;
create policy project_fund_uses_staff_read on public.project_fund_uses for select to authenticated
  using (private.has_permission('funding.manage') or private.has_permission('funding.verify'));
-- No insert/update/delete grants and no write policies: every change goes through the functions below.

-- ============================================================================
-- 3. Functions (SECURITY DEFINER, empty search_path, every one checks the permission itself)
-- ============================================================================

-- Add or edit a line. funding.manage. Refused while the statement is public, for a project that is not published/archived,
-- and when the lines would add up to more than the verified money collected.
create function public.staff_upsert_project_fund_use(
  p_id uuid, p_project uuid, p_desc_sw text, p_desc_en text, p_amount bigint, p_sort integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_collected bigint; v_others bigint;
begin
  if auth.uid() is null or not private.has_permission('funding.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.projects where id = p_project and publication_status in ('published', 'archived')) then
    raise exception 'project_not_found' using errcode = '22023'; end if;
  if exists (select 1 from public.projects where id = p_project and fund_use_published_at is not null) then
    raise exception 'published_locked' using errcode = '55006'; end if;
  if nullif(btrim(p_desc_sw), '') is null or nullif(btrim(p_desc_en), '') is null then raise exception 'description_required' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000000 then raise exception 'bad_amount' using errcode = '22023'; end if;
  if p_id is not null and not exists (select 1 from public.project_fund_uses where id = p_id and project_id = p_project) then
    raise exception 'not_found' using errcode = 'P0002'; end if;

  select coalesce(sum(pay.amount_tzs), 0) into v_collected
    from public.project_contribution_payments pay
    join public.project_contributions c on c.id = pay.contribution_id
   where c.project_id = p_project and c.status = 'recorded' and pay.verification_status = 'verified';
  select coalesce(sum(amount_tzs), 0) into v_others from public.project_fund_uses where project_id = p_project and id is distinct from p_id;
  if v_others + p_amount > v_collected then raise exception 'exceeds_collected' using errcode = '22023'; end if;

  if p_id is null then
    insert into public.project_fund_uses (project_id, description_sw, description_en, amount_tzs, sort_order)
      values (p_project, btrim(p_desc_sw), btrim(p_desc_en), p_amount, coalesce(p_sort, 0)) returning id into v_id;
    perform private.log_audit('project.fund_use_added', 'project', p_project, jsonb_build_object('line', v_id, 'amount_tzs', p_amount));
  else
    update public.project_fund_uses set description_sw = btrim(p_desc_sw), description_en = btrim(p_desc_en), amount_tzs = p_amount, sort_order = coalesce(p_sort, 0)
     where id = p_id returning id into v_id;
    perform private.log_audit('project.fund_use_edited', 'project', p_project, jsonb_build_object('line', v_id, 'amount_tzs', p_amount));
  end if;
  return v_id;
end $$;

-- Delete a line. funding.manage. Refused while the statement is public.
create function public.staff_delete_project_fund_use(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_project uuid;
begin
  if auth.uid() is null or not private.has_permission('funding.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  select project_id into v_project from public.project_fund_uses where id = p_id;
  if v_project is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.projects where id = v_project and fund_use_published_at is not null) then
    raise exception 'published_locked' using errcode = '55006'; end if;
  delete from public.project_fund_uses where id = p_id;
  perform private.log_audit('project.fund_use_deleted', 'project', v_project, jsonb_build_object('line', p_id));
end $$;

-- Publish or unpublish the statement. funding.verify. Publishing needs: the project is published AND completed, at least one
-- line, and the publisher did not write any of the lines (a second person decides what becomes public). Unpublishing is always allowed to funding.verify.
create function public.staff_publish_project_fund_use(p_project uuid, p_publish boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('funding.verify') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_publish is null then raise exception 'bad_input' using errcode = '22023'; end if;
  if p_publish then
    if not exists (select 1 from public.projects where id = p_project and publication_status = 'published' and status = 'completed') then
      raise exception 'project_not_completed' using errcode = '22023'; end if;
    if not exists (select 1 from public.project_fund_uses where project_id = p_project) then raise exception 'no_lines' using errcode = '22023'; end if;
    if exists (select 1 from public.project_fund_uses where project_id = p_project and created_by = auth.uid()) then
      raise exception 'own_record' using errcode = '42501'; end if;
    update public.projects set fund_use_published_at = now(), fund_use_published_by = auth.uid() where id = p_project;
  else
    update public.projects set fund_use_published_at = null, fund_use_published_by = null where id = p_project;
    if not found then raise exception 'project_not_found' using errcode = '22023'; end if;
  end if;
  perform private.log_audit(case when p_publish then 'project.fund_use_published' else 'project.fund_use_unpublished' end, 'project', p_project, '{}'::jsonb);
end $$;

-- Public: the published statement of a COMPLETED project. Lines only; no donor names, no creator ids.
-- p_project NULL = every project that has a published statement (the project list needs none, the detail page asks for one).
create function public.get_project_fund_uses(p_project uuid default null)
returns table (project_id uuid, description_sw text, description_en text, amount_tzs bigint, sort_order integer)
language sql stable security definer set search_path = '' as $$
  select u.project_id, u.description_sw, u.description_en, u.amount_tzs, u.sort_order
    from public.project_fund_uses u
    join public.projects p on p.id = u.project_id
   where p.publication_status = 'published' and p.status = 'completed' and p.fund_use_published_at is not null
     and (p_project is null or u.project_id = p_project)
   order by u.project_id, u.sort_order, u.created_at;
$$;

-- ============================================================================
-- 4. Grants: nobody may call a function by default. Staff functions: signed-in only (each checks its permission). Public read: everyone.
-- ============================================================================
revoke all on function public.staff_upsert_project_fund_use(uuid, uuid, text, text, bigint, integer),
                       public.staff_delete_project_fund_use(uuid),
                       public.staff_publish_project_fund_use(uuid, boolean),
                       public.get_project_fund_uses(uuid) from public, anon, authenticated;
grant execute on function public.staff_upsert_project_fund_use(uuid, uuid, text, text, bigint, integer),
                          public.staff_delete_project_fund_use(uuid),
                          public.staff_publish_project_fund_use(uuid, boolean) to authenticated;
grant execute on function public.get_project_fund_uses(uuid) to anon, authenticated;

commit;

-- Rollback (forward-only recovery, only if needed and only with Ecky's approval; it deletes any lines staff have typed):
--   drop function public.get_project_fund_uses(uuid), public.staff_publish_project_fund_use(uuid, boolean),
--     public.staff_delete_project_fund_use(uuid), public.staff_upsert_project_fund_use(uuid, uuid, text, text, bigint, integer);
--   drop table public.project_fund_uses;
--   alter table public.projects drop column fund_use_published_at, drop column fund_use_published_by;
