-- Account-private notification preferences and short-lived foreground chat leases.
create table private.notification_preferences (
  user_id uuid not null references public.profiles on delete cascade,
  scope text not null check (scope in ('dm','squad_chat','organization_chat','squad_planning','planning')),
  target_id uuid not null,
  mode text not null default 'mentions' check (mode in ('all','mentions')),
  mute_until timestamptz,
  muted_indefinitely boolean not null default false,
  primary key (user_id, scope, target_id)
);

create table private.chat_notification_focus (
  user_id uuid not null references public.profiles on delete cascade,
  focus_id uuid not null,
  scope text not null check (scope in ('dm','squad_chat','organization_chat')),
  target_id uuid not null,
  expires_at timestamptz not null,
  primary key (user_id, focus_id)
);
create index chat_notification_focus_expiry on private.chat_notification_focus(expires_at);
create index chat_notification_focus_target on private.chat_notification_focus(user_id, scope, target_id, expires_at);

alter table public.messages add column reply_to_id uuid references public.messages(id) on delete set null;
alter table public.group_messages add column reply_to_id uuid references public.group_messages(id) on delete set null;
create index messages_reply_to on public.messages(reply_to_id) where reply_to_id is not null;
create index group_messages_reply_to on public.group_messages(reply_to_id) where reply_to_id is not null;

create function private.notification_scope_access(scope_key text, target uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(auth.uid() is not null and target is not null and case scope_key
    when 'dm' then private.friends(target)
    when 'squad_chat' then private.social_active('squad',target,auth.uid())
    when 'squad_planning' then private.social_active('squad',target,auth.uid())
    when 'organization_chat' then private.social_active('organization',target,auth.uid()) and private.organization_chat_visible('organization',target,auth.uid())
    when 'planning' then private.can_read_planning_thread(target)
    else false end, false)
$$;

create function private.notification_muted(viewer uuid, scope_key text, target uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from private.notification_preferences p
    where p.user_id=viewer and p.scope=scope_key and p.target_id=target
      and (p.muted_indefinitely or p.mute_until>now()))
$$;

create function private.notification_projection() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(p)-'user_id'),'[]'::jsonb)
  from private.notification_preferences p
  where p.user_id=auth.uid() and private.notification_scope_access(p.scope,p.target_id)
$$;
revoke all on function private.notification_projection() from public,anon,authenticated;
grant execute on function private.notification_projection() to authenticated;

alter function public.beacon_snapshot() rename to beacon_snapshot_before_smart_notifications;
create function public.beacon_snapshot() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
  result:=public.beacon_snapshot_before_smart_notifications();
  return result || jsonb_build_object(
    'notification_preferences',private.notification_projection(),
    'capabilities',coalesce(result->'capabilities','{}') || '{"smart_notifications":true}'::jsonb);
end $$;
revoke all on function public.beacon_snapshot() from public,anon;
grant execute on function public.beacon_snapshot() to authenticated;

create function public.beacon_chat_presence(expected_viewer uuid, scope_key text, target_id uuid, focus_id uuid, active boolean) returns void
language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid();
begin
  if viewer is null or viewer is distinct from expected_viewer then raise exception 'Your account changed.'; end if;
  if active then
    if scope_key not in ('dm','squad_chat','organization_chat') or not private.notification_scope_access(scope_key,target_id)
      then raise exception 'That chat is unavailable.'; end if;
    delete from private.chat_notification_focus f where f.user_id=viewer and f.expires_at<=now();
    perform pg_advisory_xact_lock(hashtextextended(viewer::text,912));
    if (select count(*) from private.chat_notification_focus f where f.user_id=viewer) >= 12
      and not exists(select 1 from private.chat_notification_focus f where f.user_id=viewer and f.focus_id=beacon_chat_presence.focus_id)
      then return; end if;
    insert into private.chat_notification_focus values(viewer, focus_id, scope_key, target_id, now()+interval '90 seconds')
    on conflict on constraint chat_notification_focus_pkey do update
      set expires_at=excluded.expires_at, scope=excluded.scope, target_id=excluded.target_id;
  else
    delete from private.chat_notification_focus f where f.user_id=viewer and f.focus_id=beacon_chat_presence.focus_id;
  end if;
end $$;
revoke all on function public.beacon_chat_presence(uuid,text,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.beacon_chat_presence(uuid,text,uuid,uuid,boolean) to authenticated;

create function private.chat_reply_reference() returns trigger
language plpgsql security definer set search_path='' as $$
declare reference_id uuid:=nullif(current_setting('beacon.reply_to_id',true),'')::uuid;
begin
  if reference_id is null then return new; end if;
  if tg_table_name='messages' then
    if new.activity_id is not null or not exists(
      select 1 from public.messages m where m.id=reference_id and m.activity_id is null
        and ((m.author_id=new.author_id and m.recipient_id=new.recipient_id)
          or (m.author_id=new.recipient_id and m.recipient_id=new.author_id))
    ) then raise exception 'That message is no longer available.'; end if;
  elsif not exists(
    select 1 from public.group_messages m where m.id=reference_id and m.scope=new.scope
      and m.scope_id=new.scope_id and not private.blocked(m.author_id)
  ) then raise exception 'That message is no longer available.'; end if;
  new.reply_to_id:=reference_id;
  return new;
end $$;
create trigger set_dm_reply_reference before insert on public.messages for each row execute function private.chat_reply_reference();
create trigger set_group_reply_reference before insert on public.group_messages for each row execute function private.chat_reply_reference();

alter function public.beacon_action(text,jsonb,uuid) rename to beacon_action_before_smart_notifications;
revoke all on function public.beacon_action_before_smart_notifications(text,jsonb,uuid) from public,anon,authenticated;
create function public.beacon_action(action text,payload jsonb default '{}',request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  viewer uuid:=auth.uid();
  scope_key text;
  target uuid;
  chosen_mode text;
  duration text;
  previous_reply text;
  result jsonb;
begin
  if action not in ('set_notification_preference','send_message','send_group_message') then
    return public.beacon_action_before_smart_notifications(action,payload,request_id);
  end if;
  if viewer is null or coalesce(payload->>'expected_actor_id',viewer::text)<>viewer::text then
    raise exception 'Your account changed.';
  end if;
  if action='set_notification_preference' then
    scope_key:=payload->>'scope';
    target:=(payload->>'target_id')::uuid;
    chosen_mode:=payload->>'mode';
    duration:=payload->>'duration';
    if not private.notification_scope_access(scope_key,target) then raise exception 'Notifications are unavailable for this item.'; end if;
    if (chosen_mode is not null and (chosen_mode not in ('all','mentions') or scope_key in ('planning','squad_planning')))
      or (duration is not null and duration not in ('1','8','24','forever')) then raise exception 'Choose a supported setting.'; end if;
    perform private.limit_action('notification_preference',100);
    insert into private.notification_preferences(user_id,scope,target_id,mode,mute_until,muted_indefinitely)
    values(viewer,scope_key,target,coalesce(chosen_mode,'mentions'),
      case when duration in ('1','8','24') then now()+make_interval(hours=>duration::int) end,
      coalesce(duration='forever',false))
    on conflict (user_id,scope,target_id) do update set
      mode=coalesce(chosen_mode,notification_preferences.mode), mute_until=excluded.mute_until,
      muted_indefinitely=excluded.muted_indefinitely;
    return '{}'::jsonb;
  end if;
  previous_reply:=current_setting('beacon.reply_to_id',true);
  perform set_config('beacon.reply_to_id',coalesce((payload->>'reply_to_id')::uuid::text,''),true);
  result:=public.beacon_action_before_smart_notifications(action,payload,request_id);
  perform set_config('beacon.reply_to_id',coalesce(previous_reply,''),true);
  return result;
end $$;
revoke all on function public.beacon_action(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.beacon_action(text,jsonb,uuid) to authenticated;
revoke all on function private.notification_scope_access(text,uuid), private.notification_muted(uuid,text,uuid), private.chat_reply_reference() from public,anon,authenticated;
