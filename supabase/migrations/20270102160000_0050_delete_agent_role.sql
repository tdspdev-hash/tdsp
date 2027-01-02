-- 0050: remove someone's agent role entirely. Their login account and the people they registered stay.
-- Applied to DEV and PROD, 2 Jan 2027, on Ecky's approval. Additive: one function. Deleting cannot be undone: the agent row and its assignment rows
-- (including the recorded consent dates) are removed; the audit log keeps who did it and how many people were released.

begin;

create function public.admin_delete_agent(p_agent uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_released integer;
begin
  perform private.require_agent_admin();
  if not exists (select 1 from public.agents where user_id = p_agent) then raise exception 'not_found' using errcode = 'P0002'; end if;
  select count(*) into v_released from public.agent_assignments where agent_id = p_agent and ended_at is null;
  delete from public.agent_assignments where agent_id = p_agent;
  delete from public.agents where user_id = p_agent;
  perform private.log_audit('agent.deleted', 'agent', p_agent, jsonb_build_object('released', v_released));
end $$;

revoke all on function public.admin_delete_agent(uuid) from public, anon;
grant execute on function public.admin_delete_agent(uuid) to authenticated;

commit;

-- Rollback: drop function public.admin_delete_agent(uuid);
