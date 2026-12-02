-- Reuse the notice queue and receipt lifecycle for all delivery. Typed notices are
-- internal delivery events and stay out of Responses & Invitations.
alter table public.notices
  add column delivery_kind text,
  add column delivery_actor uuid,
  add column delivery_target uuid,
  add column delivery_source text,
  add column delivery_resource uuid,
  add column delivery_group uuid,
  add column delivery_targeted boolean not null default false;
create unique index notice_delivery_event on public.notices(recipient_id,delivery_kind,delivery_resource)
  where delivery_kind is not null;
create index notice_delivery_group on public.notices(delivery_group) where delivery_group is not null;
create index notice_delivery_source on public.notices(recipient_id,delivery_source,created_at desc) where delivery_source is not null;
create policy hide_internal_delivery_notices on public.notices as restrictive for select to authenticated using (delivery_kind is null or delivery_kind='beacon_change');

create table private.notification_delivery_configuration (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into private.notification_delivery_configuration default values;

create function private.smart_delivery_enabled() returns boolean
language sql stable set search_path='' as $$
  select coalesce((select enabled from private.notification_delivery_configuration where singleton),false)
$$;

create function private.queue_smart_notice(recipient uuid, actor uuid, kind text, target uuid, source text, resource uuid, targeted boolean, message text, activity uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare
  event_id uuid;
  group_id uuid;
  group_start timestamptz;
  age_window interval:=case when kind='beacon_change' then interval '0' else interval '60 seconds' end;
begin
  if not private.smart_delivery_enabled() or recipient is null or recipient=actor
    or (actor is not null and private.social_user_blocked(recipient,actor)) then return; end if;
  if not exists(select 1 from public.push_tokens where user_id=recipient) then return; end if;
  if kind in ('dm','squad_chat','organization_chat') then
    if private.notification_muted(recipient,kind,target)
      or (not targeted and not exists(select 1 from private.notification_preferences p
        where p.user_id=recipient and p.scope=kind and p.target_id=target and p.mode='all')) then return; end if;
  elsif kind in ('planning','planning_organizer') then
    if private.notification_muted(recipient,'planning',target) or exists(
      select 1 from public.planning_threads p where p.id=target and p.audience='squad'
        and private.notification_muted(recipient,'squad_planning',p.audience_id)
    ) then return; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(recipient::text || '/' || source,913));
  if age_window>interval '0' then
    select n.id,n.created_at into group_id,group_start from public.notices n
      where n.recipient_id=recipient and n.delivery_source=source
        and n.id=n.delivery_group and n.created_at>clock_timestamp()-age_window
      order by n.created_at desc limit 1;
  end if;
  event_id:=gen_random_uuid();
  group_id:=coalesce(group_id,event_id);
  insert into public.notices(id,recipient_id,actor_id,body,activity_id,created_at,
    delivery_kind,delivery_actor,delivery_target,delivery_source,delivery_resource,delivery_group,delivery_targeted)
  values(event_id,recipient,case when kind='beacon_change' then actor end,message,activity,clock_timestamp(),kind,actor,target,source,resource,group_id,targeted)
  on conflict do nothing;
  if not found then return; end if;
  insert into private.push_queue(notice_id,token,available_at)
    select group_id,token,coalesce(group_start,clock_timestamp())+age_window
    from public.push_tokens where user_id=recipient
    on conflict(notice_id,token) do nothing;
end $$;

-- A message can target a recipient through either mechanism. Match whole
-- usernames, excluding email-like prefixes, and preserve the existing chat RPCs.
create function private.queue_chat_message_notice() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  reply_author uuid;
  recipient uuid;
  scope_key text;
  target uuid;
  recipients uuid[];
  mentions text[];
begin
  if not private.smart_delivery_enabled() then return new; end if;
  if tg_table_name='messages' then
    if new.activity_id is not null or new.recipient_id is null then return new; end if;
    scope_key:='dm';
    target:=new.author_id;
    recipients:=array[new.recipient_id];
    select m.author_id into reply_author from public.messages m where m.id=new.reply_to_id;
  else
    if coalesce(to_jsonb(new)->>'plan_id','')<>'' then return new; end if;
    target:=new.scope_id;
    scope_key:=new.scope || '_chat';
    if new.scope='squad' then
      recipients:=array(select m.user_id from public.squad_members m where m.squad_id=target);
    elsif new.scope='organization' then
      recipients:=array(select m.user_id from public.organization_members m where m.organization_id=target and m.status='active'
        union select o.owner_id from public.organizations o where o.id=target);
    else return new;
    end if;
    select m.author_id into reply_author from public.group_messages m where m.id=new.reply_to_id;
  end if;
  select array_agg(match[1]) into mentions from regexp_matches(
    lower(new.body),'(?<![a-z0-9_@.+-])@([a-z0-9_]{3,24})(?![a-z0-9_])','g'
  ) match;
  foreach recipient in array recipients loop
    perform private.queue_smart_notice(recipient,new.author_id,scope_key,target,
      scope_key || ':' || target::text,new.id,
      coalesce(recipient=reply_author or (select p.username=any(mentions) from public.profiles p where p.id=recipient),false),
      'New chat message');
  end loop;
  return new;
end $$;
create trigger queue_dm_chat_notice after insert on public.messages for each row execute function private.queue_chat_message_notice();
create trigger queue_group_chat_notice after insert on public.group_messages for each row execute function private.queue_chat_message_notice();

create function private.queue_planning_notice(thread uuid) returns void
language plpgsql security definer set search_path='' as $$
declare t public.planning_threads; recipient uuid; source text;
begin
  if not private.smart_delivery_enabled() then return; end if;
  select * into t from public.planning_threads where id=thread;
  if not found or t.kind not in ('ping','time','vote') or t.status <> 'open' or t.deadline_at<=now() then return; end if;
  source:='planning:' || t.audience::text || ':' || coalesce(t.audience_id,t.owner_id)::text;
  for recipient in
    select m.user_id from public.squad_members m where t.audience='squad' and m.squad_id=t.audience_id
    union select m.user_id from public.organization_members m where t.audience='organization' and m.organization_id=t.audience_id and m.status='active'
    union select o.owner_id from public.organizations o where t.audience='organization' and o.id=t.audience_id
    union select m.user_id from public.list_members m where t.audience='list' and m.list_id=t.audience_id
    union select case when f.sender_id=t.owner_id then f.recipient_id else f.sender_id end from public.friendships f
      where t.audience='friends' and f.status='accepted' and t.owner_id in (f.sender_id,f.recipient_id)
  loop
    if not recipient=any(t.coowner_ids) and private.planning_eligible(t.owner_id,recipient,t.audience,t.audience_id) then
      perform private.queue_smart_notice(recipient,t.owner_id,'planning',t.id,source,t.id,false,'A planning item needs your response.');
    end if;
  end loop;
end $$;
create function private.queue_planning_notice_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='planning_threads' then
    if new.kind in ('ping','time') then perform private.queue_planning_notice(new.id); end if;
  elsif new.approved and new.disqualified_at is null then
    if exists(select 1 from public.planning_threads t where t.id=new.thread_id and t.kind='vote') then
      perform private.queue_planning_notice(new.thread_id);
    end if;
  end if;
  return new;
end $$;
create trigger queue_new_planning_notice after insert on public.planning_threads for each row execute function private.queue_planning_notice_trigger();
create trigger queue_vote_option_notice after insert or update of approved on public.planning_proposals for each row execute function private.queue_planning_notice_trigger();

-- Existing organizer reminder already records organizer_notified_at. Give its
-- delivery the thread identity so it can share the existing mute and retry rules.
do $migration$ declare definition text; reviewed text; begin
  select pg_get_functiondef('public.beacon_maintenance()'::regprocedure) into definition;
  -- Find the connected-planning link through the current maintenance chain.
  if position('Your planning decision needs your action.' in definition)=0 then
    select pg_get_functiondef(p.oid) into definition from pg_proc p
      join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
      and p.proname like 'beacon_maintenance%' and p.pronargs=0
      and p.prosrc like '%Your planning decision needs your action.%';
  end if;
  reviewed:=replace(definition,
    E'perform private.notify(t.owner_id,null,\'Your planning decision needs your action. Open Responses & Invitations.\');',
    E'if private.smart_delivery_enabled() then\n    perform private.queue_smart_notice(t.owner_id,null,\'planning_organizer\',t.id,\'planning-organizer:\'||coalesce(t.audience_id,t.owner_id)::text,t.id,false,\'Your planning decision needs your action.\');\n   elsif not private.notification_muted(t.owner_id,\'planning\',t.id) and not (t.audience=\'squad\' and private.notification_muted(t.owner_id,\'squad_planning\',t.audience_id)) then\n    perform private.notify(t.owner_id,null,\'Your planning decision needs your action. Open Responses & Invitations.\');\n   end if;');
  if reviewed is null or reviewed=definition then raise exception 'Organizer notification boundary was not found.'; end if;
  execute reviewed;
end $migration$;

-- Retain legacy notices such as invitations and task reminders. Suppress the
-- duplicate DM, ordinary RSVP, and generic activity-edit delivery paths.
alter function private.notify(uuid,uuid,text,uuid) rename to notify_before_smart_delivery;
create function private.notify(recipient uuid,actor uuid,message text,aid uuid default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  if message='You have a new message.' and (private.smart_delivery_enabled() or private.notification_muted(recipient,'dm',actor)) then return; end if;
  if private.smart_delivery_enabled() and message in (
    'An activity you joined was updated.',
    'A council-selected Beacon was cancelled because its option was replaced.',
    'A council-selected beacon was cancelled because its option was replaced.'
  ) then return; end if;
  if private.smart_delivery_enabled() and message='An activity has a new RSVP.' and not exists(
    select 1 from public.rsvps r where r.activity_id=aid and r.user_id=actor and r.status='requested'
  ) then return; end if;
  perform private.notify_before_smart_delivery(recipient,actor,message,aid);
end $$;

create function private.queue_important_beacon_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare participant record; cancelled boolean:=old.status<>'cancelled' and new.status='cancelled';
begin
  if not private.smart_delivery_enabled() or new.mode='solo' or old.ends_at<=now()
    or (not cancelled and (new.status<>'scheduled' or old.starts_at is not distinct from new.starts_at)) then return new; end if;
  for participant in select r.user_id,p.timezone from public.rsvps r join public.profiles p on p.id=r.user_id
      where r.activity_id=new.id and r.status='going' and private.beacon_approved_going(new.id,r.user_id)
  loop
    if cancelled or abs(extract(epoch from new.starts_at-old.starts_at))>=900
      or (new.starts_at at time zone participant.timezone)::date<>(old.starts_at at time zone participant.timezone)::date
    then
      perform private.queue_smart_notice(participant.user_id,new.owner_id,'beacon_change',new.id,
        'beacon:'||new.id::text,gen_random_uuid(),false,
        case when cancelled then 'A Beacon you joined was cancelled.' else 'A Beacon you joined changed time.' end,new.id);
    end if;
  end loop;
  return new;
end $$;
create trigger queue_important_beacon_change after update of status,starts_at on public.activities for each row execute function private.queue_important_beacon_change();

revoke all on function private.smart_delivery_enabled(), private.queue_smart_notice(uuid,uuid,text,uuid,text,uuid,boolean,text,uuid),
  private.queue_chat_message_notice(), private.queue_planning_notice(uuid), private.queue_planning_notice_trigger(),
  private.notify(uuid,uuid,text,uuid), private.notify_before_smart_delivery(uuid,uuid,text,uuid),
  private.queue_important_beacon_change() from public,anon,authenticated;
create function private.smart_notice_valid(n public.notices) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare t public.planning_threads;
begin
  if n.delivery_actor is not null and private.blocked(n.delivery_actor) then return false; end if;
  if n.delivery_kind='beacon_change' then
    return private.can_activity(n.delivery_target) and private.beacon_approved_going(n.delivery_target,auth.uid())
      and exists(select 1 from public.activities a where a.id=n.delivery_target
        and (case when n.body='A Beacon you joined was cancelled.' then a.status='cancelled' else a.status='scheduled' and a.ends_at>now() end));
  elsif n.delivery_kind in ('dm','squad_chat','organization_chat') then
    if not private.notification_scope_access(n.delivery_kind,n.delivery_target)
      or private.notification_muted(auth.uid(),n.delivery_kind,n.delivery_target)
      or exists(select 1 from private.chat_notification_focus f where f.user_id=auth.uid()
        and f.scope=n.delivery_kind and f.target_id=n.delivery_target and f.expires_at>now())
      or (not n.delivery_targeted and not exists(select 1 from private.notification_preferences p
        where p.user_id=auth.uid() and p.scope=n.delivery_kind and p.target_id=n.delivery_target and p.mode='all'))
    then return false; end if;
    if n.delivery_kind='dm' then
      return exists(select 1 from public.messages m
        where m.id=n.delivery_resource and m.recipient_id=auth.uid() and m.author_id=n.delivery_target
          and not exists(select 1 from public.dm_message_reads r where r.user_id=auth.uid() and r.peer_id=n.delivery_target
            and (m.created_at<r.last_read_at or (m.created_at=r.last_read_at and (r.last_read_message_id is null or m.id<=r.last_read_message_id)))));
    end if;
    return exists(select 1 from public.group_messages m
      where m.id=n.delivery_resource and m.scope_id=n.delivery_target and m.scope || '_chat'=n.delivery_kind
        and not exists(select 1 from public.group_message_reads r where r.user_id=auth.uid() and r.scope=m.scope
          and r.scope_id=m.scope_id and (m.created_at<r.last_read_at or (m.created_at=r.last_read_at and (r.last_read_message_id is null or m.id<=r.last_read_message_id)))));
  end if;
  if n.delivery_kind not in ('planning','planning_organizer') then return false; end if;
  select * into t from public.planning_threads where id=n.delivery_target;
  if not found or not private.can_read_planning_thread(t.id) or t.materialized_activity_id is not null
    or t.continuation_closed_at is not null or t.not_organized_at is not null
    or t.status in ('cancelled','expired','no_options')
    or private.notification_muted(auth.uid(),'planning',t.id)
    or (t.audience='squad' and private.notification_muted(auth.uid(),'squad_planning',t.audience_id))
  then return false; end if;
  if n.delivery_kind='planning_organizer' then
    return private.can_manage_planning_thread(t.id) and private.planning_start(t.id)>now()
      and not exists(select 1 from public.planning_threads child where child.source_thread_id=t.id);
  end if;
  if t.status<>'open' or t.deadline_at<=now() or private.can_manage_planning_thread(t.id) then return false; end if;
  if t.kind='ping' then
    return not exists(select 1 from public.planning_ping_responses r where r.thread_id=t.id and r.user_id=auth.uid());
  elsif t.kind='time' then
    return t.selected_slot_id is null and exists(select 1 from public.planning_slots s where s.thread_id=t.id and s.retired_at is null and s.starts_at>now())
      and not exists(select 1 from public.planning_availability a where a.thread_id=t.id and a.user_id=auth.uid() and a.slots_revision=t.slots_revision);
  elsif t.kind='vote' then
    return exists(select 1 from public.planning_proposals p where p.thread_id=t.id and p.approved and p.disqualified_at is null
      and (p.payload->>'starts_at')::timestamptz>now() and private.can_read_planning_proposal(t.id,p.author_id))
      and (case when t.vote_method='approval' then not exists(
        select 1 from public.planning_approval_ballots b where b.thread_id=t.id and b.user_id=auth.uid() and (
          b.none_work or exists(select 1 from public.planning_proposals p where p.thread_id=t.id and p.id=any(b.proposal_ids)
            and p.approved and p.disqualified_at is null and (p.payload->>'starts_at')::timestamptz>now() and private.can_read_planning_proposal(t.id,p.author_id))
        )
      ) else not exists(
        select 1 from public.planning_votes v join public.planning_proposals p on p.thread_id=v.thread_id and p.id=v.proposal_id
        where v.thread_id=t.id and v.user_id=auth.uid() and p.approved and p.disqualified_at is null
          and (p.payload->>'starts_at')::timestamptz>now() and private.can_read_planning_proposal(t.id,p.author_id)
      ) end);
  end if;
  return false;
end $$;
revoke all on function private.smart_notice_valid(public.notices) from public,anon,authenticated;

create or replace function public.beacon_claim_push() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  job private.push_queue;
  notice public.notices;
  recipient public.profiles;
  hour_local integer;
  eligible_count integer;
  single_id uuid;
  message text;
  result jsonb:='[]';
  old_sub text:=current_setting('request.jwt.claim.sub',true);
begin
  delete from private.chat_notification_focus where expires_at<=now();
  for job in select * from private.push_queue
    where not done and attempts<5 and available_at<=now() and (lease_until is null or lease_until<now())
    order by available_at, id limit 50 for update skip locked
  loop
    select * into notice from public.notices where id=job.notice_id;
    select * into recipient from public.profiles where id=notice.recipient_id;
    perform set_config('request.jwt.claim.sub',notice.recipient_id::text,true);
    eligible_count:=0;
    single_id:=null;
    if recipient.id is not null and exists(select 1 from public.push_tokens where token=job.token and user_id=recipient.id) then
      if notice.delivery_kind is not null and private.smart_delivery_enabled() then
        select count(*),(array_agg(n.delivery_target order by n.created_at desc,n.id))[1] into eligible_count,single_id
          from public.notices n where n.delivery_group=notice.id and private.smart_notice_valid(n);
      elsif notice.delivery_kind is null
        and private.agenda_push_valid(notice.id) and private.checklist_push_valid(notice.id)
        and (notice.actor_id is null or not private.blocked(notice.actor_id))
        and (notice.activity_id is null or private.can_activity(notice.activity_id))
        and (notice.body<>'You have a new message.' or (
          not private.smart_delivery_enabled() and private.friends(notice.actor_id)
          and not private.notification_muted(recipient.id,'dm',notice.actor_id)
        ))
      then eligible_count:=1;
      end if;
    end if;
    if eligible_count=0 then
      update private.push_queue set done=true where id=job.id;
      continue;
    end if;
    hour_local:=extract(hour from now() at time zone recipient.timezone);
    if (recipient.quiet_start<recipient.quiet_end and hour_local>=recipient.quiet_start and hour_local<recipient.quiet_end)
      or (recipient.quiet_start>recipient.quiet_end and (hour_local>=recipient.quiet_start or hour_local<recipient.quiet_end))
    then
      update private.push_queue set available_at=now()+interval '15 minutes' where id=job.id;
      continue;
    end if;
    message:=case when eligible_count=1 then notice.body
      when notice.delivery_kind in ('planning','planning_organizer') then eligible_count || ' planning items need your attention.'
      else eligible_count || ' new chat messages' end;
    update private.push_queue set lease_until=now()+interval '5 minutes',attempts=attempts+1 where id=job.id;
    result:=result||jsonb_build_array(jsonb_build_object(
      'id',job.id,'token',job.token,'body',message,'activity_id',notice.activity_id,
      'kind',notice.delivery_kind,'recipient_id',notice.recipient_id,
      'target_id',case when notice.delivery_kind not in ('planning','planning_organizer') or eligible_count=1 then single_id end,
      'collapse_key',case when notice.delivery_kind<>'beacon_change' then md5(notice.recipient_id::text||'/'||notice.delivery_source) end
    ));
  end loop;
  perform set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  return result;
end $$;
