-- 0049: a passport is accepted as identification (National: NIDA, voter ID, driving licence; International: passport).
-- Applied to DEV and PROD, 2 Jan 2027, on Ecky's approval. Apply BEFORE the form that offers Passport is deployed.
-- Widens two checks and two functions. No row is changed and nothing accepted today stops being accepted.

begin;

alter table public.applicant_private_details drop constraint id_type_known,
  add constraint id_type_known check (id_type is null or id_type in ('nida', 'voter_id', 'driving_licence', 'passport'));
alter table public.organisation_representatives drop constraint organisation_representatives_id_type_check,
  add constraint organisation_representatives_id_type_check check (id_type in ('nida', 'voter_id', 'driving_licence', 'passport'));

-- Add 'passport' to the type list inside the sign-up trigger and set_my_identification; stop if the list is not there.
do $$
declare v_oid oid; d text; n text;
begin
  foreach v_oid in array array['private.handle_new_user()'::regprocedure::oid, 'public.set_my_identification(text,text)'::regprocedure::oid] loop
    d := pg_get_functiondef(v_oid);
    n := replace(d, '''nida'', ''voter_id'', ''driving_licence''', '''nida'', ''voter_id'', ''driving_licence'', ''passport''');
    if n = d then raise exception '0049: expected list not found in %', v_oid::regprocedure; end if;
    execute n;
  end loop;
end $$;

commit;

-- Rollback (only while no row holds 'passport'): the same statements without 'passport'.
