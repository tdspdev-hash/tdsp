-- 0027 project funding, Release 1. Approved by Ecky 15 Dec 2026 (TDSP-CR-2026-001 revised; TDSP's written approval still pending).
-- DEV: applied 15 Dec 2026 after a rolled-back dry run with 60 behaviour checks (supabase/verification/0027_project_funding_behaviour_test.sql). PROD: NOT applied; needs Ecky's separate authorization.
-- Scope: TDSP-CR-2026-001 (project funding and donations), FIRST RELEASE ONLY. Category 4 (additional scope). DEV first, PROD only after the DEV checks and Ecky's authorization.
--
-- What the first release does: each published project can show "needed / received / remaining". The target is set by staff;
-- the received total is calculated from VERIFIED payments only. Staff record money that has already reached TDSP's account
-- (paid outside the system, like membership fees); a different staff member verifies it. No donor-facing form, no pledges,
-- no online payment, no evidence bucket (evidence_path is kept for the later evidence migration).
-- Design basis: docs/markdown-files/22-change-requests.md (technical proposal, sections 2 to 8), kept compatible with it.
-- Table names carry the project_ prefix so they are never confused with membership "contributions" (06, 07 section 9).
--
-- Confirmed decisions built in (Ecky, 15 Dec 2026): funding is for TDSP's own projects only (never individual farmers' products);
-- the target, a SEPARATE funding deadline and a paused/closed switch live on the existing project row (no campaign table);
-- the person who records a payment can never verify or reject it; only verified money counts; remaining never goes below zero;
-- no stored supporter requests, no donor receipt upload, no public donor names, no online payment in this release.
--
-- Reuses (all exist): private.has_permission, private.log_audit, private.touch_updated_at, private.block_mutation,
-- public.permissions, public.projects (0004). Changes nothing existing except ONE new nullable column on projects.
-- Run as role postgres. One transaction: any error rolls everything back.

begin;

-- ============================================================================
-- 1. Permissions (catalogue only; grants nothing). Two keys so recording and verifying can be given to different people.
-- ============================================================================
insert into public.permissions (key, area, description) values
  ('funding.manage', 'funding', 'Set a project''s funding target and record money received for a project'),
  ('funding.verify', 'funding', 'Verify, reject or reverse a recorded project payment (never one you recorded yourself)')
on conflict (key) do nothing;

-- ============================================================================
-- 2. The target. Public with the published row (anon already reads published projects). No client write grant:
--    projects' column-level INSERT/UPDATE grants do not include this column, so it changes only through the function below.
-- ============================================================================
alter table public.projects
  add column funding_target_tzs bigint check (funding_target_tzs is null or funding_target_tzs > 0),
  add column funding_deadline   date,                                                        -- separate from end_date; display only, nothing closes automatically
  add column funding_state      text not null default 'active' check (funding_state in ('active', 'paused', 'closed'));
comment on column public.projects.funding_target_tzs is 'Amount needed in whole TSh. NULL = no public target. Never invented: set only from a TDSP-approved budget, through staff_set_project_funding().';
comment on column public.projects.funding_state is 'active = asking for funds; paused or closed = progress still shown, the Give Us Funds button is hidden. Changes only through staff_set_project_funding().';

-- ============================================================================
-- 3. Contributions (who gave, staff-only) and payments (money actually received)
-- ============================================================================
create table public.project_contributions (
  id                 uuid primary key default gen_random_uuid(),
  project_id         uuid not null references public.projects (id) on delete restrict,
  donor_id           uuid references auth.users (id) on delete set null,     -- reserved for the later donor-facing release; NULL now
  donor_display_name text not null check (char_length(btrim(donor_display_name)) between 1 and 200),   -- staff-only; never public
  show_publicly      boolean not null default false,                          -- public display needs the donor's consent AND TDSP's approval (decision D-8); not used in the first release
  status             text not null default 'recorded' check (status in ('recorded', 'cancelled')),
  created_by         uuid not null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on table public.project_contributions is 'A gift to a project, recorded by staff. Donor identity is restricted: never in a public response.';
create index project_contributions_project_idx on public.project_contributions (project_id);
create trigger project_contributions_touch before update on public.project_contributions
  for each row execute function private.touch_updated_at();

create table public.project_contribution_payments (
  id                  uuid primary key default gen_random_uuid(),
  contribution_id     uuid not null references public.project_contributions (id) on delete restrict,
  amount_tzs          bigint not null check (amount_tzs > 0 and amount_tzs <= 1000000000000),
  payment_channel     text not null check (payment_channel in ('bank', 'mobile_money', 'in_person', 'other')),   -- TDSP to approve the list (D-1)
  payment_reference   text check (char_length(payment_reference) <= 100),
  received_on         date not null,                                           -- date the money reached TDSP; the function refuses future dates
  evidence_path       text check (char_length(evidence_path) <= 300),          -- filled by the later evidence-storage migration
  verification_status text not null default 'pending_verification'
                        check (verification_status in ('pending_verification', 'verified', 'rejected', 'reversed')),
  recorded_by         uuid not null default auth.uid(),
  verified_by         uuid,                                                    -- the person who verified or rejected; kept when later reversed
  verified_at         timestamptz,
  verification_note   text check (char_length(verification_note) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (verification_status = 'pending_verification' or (verified_by is not null and verified_at is not null)),
  check (verified_by is null or verified_by <> recorded_by),                   -- nobody decides on a payment they recorded (decision D-4)
  check (verification_status not in ('rejected', 'reversed') or nullif(btrim(verification_note), '') is not null)
);
comment on table public.project_contribution_payments is 'Money received for a project. Only rows with verification_status = verified count in any public figure.';
create index project_contribution_payments_contribution_idx on public.project_contribution_payments (contribution_id);
create index project_contribution_payments_status_idx on public.project_contribution_payments (verification_status);
create trigger project_contribution_payments_touch before update on public.project_contribution_payments
  for each row execute function private.touch_updated_at();

-- Append-only financial history. No foreign key on changed_by, so removing an account never touches history.
create table public.project_contribution_payment_history (
  id          bigint generated always as identity primary key,
  payment_id  uuid not null references public.project_contribution_payments (id) on delete restrict,
  from_status text,
  to_status   text not null,
  changed_by  uuid,
  note        text,
  created_at  timestamptz not null default now()
);
create index project_contribution_payment_history_payment_idx on public.project_contribution_payment_history (payment_id);
create trigger project_payment_history_no_update_delete before update or delete on public.project_contribution_payment_history
  for each row execute function private.block_mutation();
create trigger project_payment_history_no_truncate before truncate on public.project_contribution_payment_history
  for each statement execute function private.block_mutation();

-- ============================================================================
-- 4. Row Level Security and grants. Reading is for staff holding a funding permission. NOBODY writes the tables directly:
--    there are no insert/update/delete grants and no write policies; every change goes through the functions in section 5.
--    Anonymous users and members get no access to these tables at all.
-- ============================================================================
alter table public.project_contributions               enable row level security;
alter table public.project_contribution_payments       enable row level security;
alter table public.project_contribution_payment_history enable row level security;

revoke all on public.project_contributions, public.project_contribution_payments, public.project_contribution_payment_history
  from public, anon, authenticated;
grant select on public.project_contributions, public.project_contribution_payments, public.project_contribution_payment_history to authenticated;

create policy project_contributions_staff_read on public.project_contributions for select to authenticated
  using ((select private.has_permission('funding.manage')) or (select private.has_permission('funding.verify')));
create policy project_payments_staff_read on public.project_contribution_payments for select to authenticated
  using ((select private.has_permission('funding.manage')) or (select private.has_permission('funding.verify')));
create policy project_payment_history_staff_read on public.project_contribution_payment_history for select to authenticated
  using ((select private.has_permission('funding.manage')) or (select private.has_permission('funding.verify')));

-- ============================================================================
-- 5. Functions (SECURITY DEFINER, empty search_path, each checks the caller itself)
-- ============================================================================

-- Set or clear a project's target, its funding deadline and its state (active, paused, closed). funding.manage.
create function public.staff_set_project_funding(p_project uuid, p_target bigint, p_deadline date, p_state text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.has_permission('funding.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_target is not null and (p_target <= 0 or p_target > 1000000000000) then raise exception 'bad_amount' using errcode = '22023'; end if;
  if p_state not in ('active', 'paused', 'closed') then raise exception 'bad_state' using errcode = '22023'; end if;
  update public.projects set funding_target_tzs = p_target, funding_deadline = p_deadline, funding_state = p_state where id = p_project;
  if not found then raise exception 'project_not_found' using errcode = '22023'; end if;
  perform private.log_audit('project.funding_set', 'project', p_project,
    jsonb_build_object('target_tzs', p_target, 'deadline', p_deadline, 'state', p_state));
end $$;

-- Record money that has ALREADY reached TDSP. It starts as pending_verification and counts for nothing until verified. funding.manage.
-- Allowed while a project is paused or closed (money can still arrive); it is never blocked when the target is reached.
create function public.staff_record_project_contribution(
  p_project uuid, p_donor_name text, p_show_publicly boolean, p_amount bigint, p_channel text, p_reference text, p_received_on date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_contribution uuid; v_payment uuid;
begin
  if auth.uid() is null or not private.has_permission('funding.manage') then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.projects where id = p_project and publication_status in ('published', 'archived')) then
    raise exception 'project_not_found' using errcode = '22023'; end if;
  if nullif(btrim(p_donor_name), '') is null then raise exception 'donor_required' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000000 then raise exception 'bad_amount' using errcode = '22023'; end if;
  if p_received_on is null or p_received_on > current_date then raise exception 'bad_date' using errcode = '22023'; end if;
  insert into public.project_contributions (project_id, donor_display_name, show_publicly)
    values (p_project, btrim(p_donor_name), coalesce(p_show_publicly, false)) returning id into v_contribution;
  insert into public.project_contribution_payments (contribution_id, amount_tzs, payment_channel, payment_reference, received_on)
    values (v_contribution, p_amount, p_channel, nullif(btrim(p_reference), ''), p_received_on) returning id into v_payment;
  insert into public.project_contribution_payment_history (payment_id, from_status, to_status, changed_by)
    values (v_payment, null, 'pending_verification', auth.uid());
  perform private.log_audit('project_payment.recorded', 'project', p_project, jsonb_build_object('payment_id', v_payment, 'amount_tzs', p_amount));
  return v_payment;
end $$;

-- Verify, reject or reverse a payment. funding.verify. Allowed: pending -> verified | rejected; verified -> reversed.
-- Rejecting and reversing need a note. You cannot verify or reject a payment you recorded.
create function public.staff_decide_project_payment(p_payment uuid, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.project_contribution_payments%rowtype; v_project uuid;
begin
  if auth.uid() is null or not private.has_permission('funding.verify') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('verified', 'rejected', 'reversed') then raise exception 'bad_decision' using errcode = '22023'; end if;
  if p_decision in ('rejected', 'reversed') and nullif(btrim(p_note), '') is null then raise exception 'note_required' using errcode = '22023'; end if;
  select * into v from public.project_contribution_payments where id = p_payment for update;
  if not found then raise exception 'payment_not_found' using errcode = '22023'; end if;
  if not ((v.verification_status = 'pending_verification' and p_decision in ('verified', 'rejected'))
       or (v.verification_status = 'verified' and p_decision = 'reversed')) then
    raise exception 'bad_transition' using errcode = '22023'; end if;
  if p_decision in ('verified', 'rejected') and v.recorded_by = auth.uid() then raise exception 'own_record' using errcode = '42501'; end if;
  update public.project_contribution_payments set
    verification_status = p_decision,
    verified_by = case when p_decision = 'reversed' then verified_by else auth.uid() end,
    verified_at = case when p_decision = 'reversed' then verified_at else now() end,
    verification_note = nullif(btrim(p_note), '')
  where id = p_payment;
  insert into public.project_contribution_payment_history (payment_id, from_status, to_status, changed_by, note)
    values (p_payment, v.verification_status, p_decision, auth.uid(), nullif(btrim(p_note), ''));
  select c.project_id into v_project from public.project_contributions c where c.id = v.contribution_id;
  perform private.log_audit('project_payment.' || p_decision, 'project', v_project, jsonb_build_object('payment_id', p_payment, 'amount_tzs', v.amount_tzs));
end $$;

-- PUBLIC figures: published projects that have a target. Counts VERIFIED payments only; pledges, pending, rejected and reversed never count.
-- Returns aggregates only, never a donor or a row. Remaining never goes below zero. Paused and closed projects still show their progress.
create function public.get_project_funding(p_project uuid default null)
returns table (project_id uuid, target_tzs bigint, received_tzs bigint, remaining_tzs bigint, percent integer, contributions integer,
               funding_status text, funding_state text, funding_deadline date, last_verified_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.funding_target_tzs, s.received, greatest(p.funding_target_tzs - s.received, 0),
         least(100, floor(s.received * 100.0 / p.funding_target_tzs))::integer, s.n,
         case when s.received >= p.funding_target_tzs then 'funded' else 'open' end, p.funding_state, p.funding_deadline, s.last_at
  from public.projects p
  cross join lateral (
    select coalesce(sum(cp.amount_tzs), 0)::bigint as received, count(distinct c.id)::integer as n, max(cp.verified_at) as last_at
    from public.project_contributions c
    join public.project_contribution_payments cp on cp.contribution_id = c.id
    where c.project_id = p.id and c.status = 'recorded' and cp.verification_status = 'verified'
  ) s
  where p.publication_status = 'published' and p.funding_target_tzs is not null and (p_project is null or p.id = p_project)
$$;

-- STAFF overview for the Funding Management screen: every project, with verified AND pending amounts kept apart. funding.manage or funding.verify.
create function public.staff_project_funding_overview()
returns table (project_id uuid, slug text, title_sw text, title_en text, publication_status text, target_tzs bigint, funding_deadline date,
               funding_state text, verified_tzs bigint, pending_tzs bigint, remaining_tzs bigint, percent integer, verified_count integer, pending_count integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.has_permission('funding.manage') or private.has_permission('funding.verify')) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.slug, p.title_sw, p.title_en, p.publication_status, p.funding_target_tzs, p.funding_deadline, p.funding_state,
           s.verified, s.pending,
           case when p.funding_target_tzs is null then null else greatest(p.funding_target_tzs - s.verified, 0) end,
           case when p.funding_target_tzs is null then null else least(100, floor(s.verified * 100.0 / p.funding_target_tzs))::integer end,
           s.verified_n, s.pending_n
    from public.projects p
    cross join lateral (
      select coalesce(sum(cp.amount_tzs) filter (where cp.verification_status = 'verified'), 0)::bigint as verified,
             coalesce(sum(cp.amount_tzs) filter (where cp.verification_status = 'pending_verification'), 0)::bigint as pending,
             (count(*) filter (where cp.verification_status = 'verified'))::integer as verified_n,
             (count(*) filter (where cp.verification_status = 'pending_verification'))::integer as pending_n
      from public.project_contributions c
      join public.project_contribution_payments cp on cp.contribution_id = c.id
      where c.project_id = p.id and c.status = 'recorded'
    ) s
    order by p.project_number;
end $$;

revoke all on function public.staff_set_project_funding(uuid, bigint, date, text),
  public.staff_record_project_contribution(uuid, text, boolean, bigint, text, text, date),
  public.staff_decide_project_payment(uuid, text, text),
  public.staff_project_funding_overview(),
  public.get_project_funding(uuid) from public, anon, authenticated;
grant execute on function public.staff_set_project_funding(uuid, bigint, date, text),
  public.staff_record_project_contribution(uuid, text, boolean, bigint, text, text, date),
  public.staff_decide_project_payment(uuid, text, text),
  public.staff_project_funding_overview() to authenticated;
grant execute on function public.get_project_funding(uuid) to anon, authenticated;

commit;

-- ROLLBACK (only if nothing real was recorded; payment history is append-only and cannot be deleted by design):
--   drop function public.get_project_funding(uuid), public.staff_project_funding_overview(), public.staff_decide_project_payment(uuid, text, text),
--     public.staff_record_project_contribution(uuid, text, boolean, bigint, text, text, date), public.staff_set_project_funding(uuid, bigint, date, text);
--   -- history rows block DELETE/TRUNCATE; with no rows: drop table public.project_contribution_payment_history, public.project_contribution_payments, public.project_contributions;
--   alter table public.projects drop column funding_target_tzs, drop column funding_deadline, drop column funding_state;
--   delete from public.permissions where key in ('funding.manage', 'funding.verify');   -- only if no staff_permissions row uses them
-- NOT INCLUDED (later, each its own approved step): donor-facing offer form and pledges, evidence bucket and policies, public donor names,
--   staff screens and public progress section (application code), types regeneration.
