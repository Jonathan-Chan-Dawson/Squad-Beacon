alter table public.planning_slots add column position integer check (position >= 0);

-- Reuse the canonical permission, revision, and slot identity checks before
-- assigning display order, in the same transaction as the original write.
alter function private.apply_planning_action(text,jsonb) rename to apply_planning_action_before_time_order;
create function private.apply_planning_action(action text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  thread uuid;
begin
  result := private.apply_planning_action_before_time_order(action, payload);
  if action = 'amend_planning_slots' then
    thread := (payload->>'thread_id')::uuid;
  elsif action = 'create_planning_thread' and payload->>'kind' = 'time' then
    thread := (result->>'id')::uuid;
  end if;
  if thread is not null then
    update public.planning_slots slot set position = ordered.ordinality - 1
    from jsonb_array_elements(payload->'slots') with ordinality as ordered(value, ordinality)
    where slot.thread_id = thread and slot.id = (ordered.value->>'id')::uuid and slot.retired_at is null;
  end if;
  return result;
end $$;
revoke all on function private.apply_planning_action(text,jsonb) from public,anon,authenticated;

do $$
declare
  definition text := pg_get_functiondef('public.guest_preview(text,uuid,uuid)'::regprocedure);
  revised text;
begin
  revised := replace(definition, 'order by starts_at)', 'order by position nulls last, starts_at, id)');
  if revised = definition then raise exception 'Review the guest time order before applying this migration.'; end if;
  execute revised;
end $$;
