-- 0040 (TDSP-CR-2026-004, applied to DEV only, 26 Dec 2026): a group or NGO lists two or three representatives.
-- Changes one line of private.save_organisation; the rest of the function (0039) is kept as it is.
begin;
do $do$
declare v_def text := pg_get_functiondef('private.save_organisation(uuid,jsonb,jsonb)'::regprocedure);
begin
  if position('jsonb_array_length(p_reps) not between 1 and 3' in v_def) = 0 then
    raise exception 'save_organisation is not the expected version';
  end if;
  execute replace(v_def, 'jsonb_array_length(p_reps) not between 1 and 3', 'jsonb_array_length(p_reps) not between 2 and 3');
end $do$;
commit;
-- Rollback: the same block with the two expressions swapped.
