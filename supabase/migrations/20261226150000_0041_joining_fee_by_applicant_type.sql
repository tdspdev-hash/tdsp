-- 0041: the one-time joining fee depends on who is joining (Ecky, 26 Dec 2026):
--   individual 10,000 (membership_fees 'all'/'joining', unchanged), group 30,000, NGO 50,000, institution 100,000.
-- NGO becomes its own applicant type; 'company_institution' now means institution or company.
-- Additive: no row is changed or removed. Payments already sent keep their recorded amount.

create table public.membership_joining_fees (
  applicant_type text primary key check (applicant_type in ('group', 'ngo', 'company_institution')),
  amount_tzs     integer not null check (amount_tzs > 0),
  source         text not null
);
alter table public.membership_joining_fees enable row level security;
revoke all on public.membership_joining_fees from public, anon, authenticated;
insert into public.membership_joining_fees (applicant_type, amount_tzs, source) values
  ('group', 30000, 'Ecky, 26 Dec 2026'),
  ('ngo', 50000, 'Ecky, 26 Dec 2026'),
  ('company_institution', 100000, 'Ecky, 26 Dec 2026');

alter table public.membership_applications drop constraint membership_applications_applicant_type_check;
alter table public.membership_applications add constraint membership_applications_applicant_type_check
  check (applicant_type in ('farmer', 'livestock_keeper', 'fisher', 'entrepreneur', 'group', 'ngo', 'company_institution', 'other'));
alter table public.membership_organisations drop constraint membership_organisations_org_type_check;
alter table public.membership_organisations add constraint membership_organisations_org_type_check
  check (org_type in ('group', 'ngo', 'institution'));

create function private.joining_fee_for(p_uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select j.amount_tzs from public.membership_joining_fees j
      where j.applicant_type = (select a.applicant_type from public.membership_applications a
                                 where a.user_id = p_uid order by a.created_at desc limit 1)),
    (select f.amount_tzs from public.membership_fees f where f.category = 'all' and f.plan = 'joining'))
$$;
revoke all on function private.joining_fee_for(uuid) from public, anon, authenticated;

-- Change only the one line in each live function; stop if the line is not there.
do $$
declare
  r record; d text; n text;
  v_old_fee constant text := $q$select f.amount_tzs into v_joining from public.membership_fees f where f.category = 'all' and f.plan = 'joining';$q$;
begin
  for r in
    select * from (values
      ('public.submit_membership_payment(text,text,text,date,text)', v_old_fee, 'v_joining := private.joining_fee_for(v_uid);'),
      ('public.get_my_billing()', v_old_fee, 'v_joining := private.joining_fee_for(v_uid);'),
      ('private.take_application', $q$'group', 'company_institution'$q$, $q$'group', 'ngo', 'company_institution'$q$)
    ) t(fn, old, new)
  loop
    if r.fn = 'private.take_application' then
      select pg_get_functiondef(p.oid) into strict d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
       where s.nspname = 'private' and p.proname = 'take_application';
    else
      d := pg_get_functiondef(r.fn::regprocedure);
    end if;
    n := replace(d, r.old, r.new);
    if n = d then raise exception '0041: expected line not found in %', r.fn; end if;
    execute n;
  end loop;
end $$;
