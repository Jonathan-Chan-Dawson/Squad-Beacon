-- One rounded point per owner. Legacy rows never imply ongoing consent.
alter table public.locations add column foreground boolean not null default false;
alter table public.messages add column location_ref uuid;
create table private.location_grants (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.locations on delete cascade,
 kind text not null check(kind in ('friends','selected','direct','activity')),
 recipients uuid[] not null,
 activity_id uuid references public.activities on delete cascade,
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index location_grant_session on private.location_grants(session_id);
revoke all on private.location_grants from public,anon,authenticated;

create function private.location_participant(aid uuid, person uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.activities a join public.places p on p.activity_id=a.id
 where a.id=aid and a.status='scheduled' and a.mode<>'solo' and p.online_url is null
 and now()>=a.starts_at-interval '30 minutes' and now()<a.ends_at
 and not exists(select 1 from private.activity_exclusions e where e.activity_id=aid and e.user_id=person)
 and not exists(select 1 from public.blocks b where (b.blocker_id,b.blocked_id) in ((person,a.owner_id),(a.owner_id,person)))
 and (a.owner_id=person or exists(select 1 from public.rsvps r where r.activity_id=aid
 and r.user_id=person and r.status='going' and r.approved)))
$$;

-- Resolve expiry separately for each reader, including overlapping audiences.
create function private.location_access(lid uuid)
returns table(grant_id uuid,until_at timestamptz)
language sql stable security definer set search_path='' as $$
 select g.id,least(g.expires_at,a.ends_at)
 from public.locations l join private.location_grants g on g.session_id=l.id
 left join public.activities a on a.id=g.activity_id
 where l.id=lid and l.foreground and g.expires_at>now()
 and (g.activity_id is null or (private.location_participant(g.activity_id,l.owner_id)
 and private.location_participant(g.activity_id,auth.uid()) and private.can_activity(g.activity_id)))
 and (l.owner_id=auth.uid() or (
   (g.kind='friends' or auth.uid()=any(g.recipients))
   and private.friends(l.owner_id) and not private.blocked(l.owner_id)
   and private.can_profile(l.owner_id)))
$$;
revoke all on function private.location_access(uuid),private.location_participant(uuid,uuid) from public,anon,authenticated;

create or replace function private.can_location(lid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.locations l where l.id=lid and l.expires_at>now()
 and (l.owner_id=auth.uid() or (
 l.updated_at>now()-interval '8 hours' and l.updated_at<=now()+interval '30 seconds'
 and case when l.foreground then exists(select from private.location_access(l.id))
 else private.friends(l.owner_id) and private.can_profile(l.owner_id) and not private.blocked(l.owner_id)
 and exists(select from private.location_recipients r where r.session_id=lid and r.user_id=auth.uid()) end)))
$$;

-- Permanently drop individual consent on removal, even after a rejoin.
create function private.location_revoke() returns trigger language plpgsql security definer set search_path='' as $$
declare x uuid; y uuid;
begin
 if tg_table_name='rsvps' then
   if tg_op='UPDATE' and new.status='going' and new.approved then return new; end if;
   update private.location_grants g set recipients=array_remove(g.recipients,old.user_id)
   where g.activity_id=old.activity_id and old.user_id=any(g.recipients);
   delete from private.location_grants g using public.locations l where l.id=g.session_id
   and g.activity_id=old.activity_id and (l.owner_id=old.user_id or cardinality(g.recipients)=0);
 elsif tg_table_name='activities' then
   delete from private.location_grants where activity_id=old.id;
 elsif tg_table_name='places' then
   delete from private.location_grants where activity_id=old.activity_id;
 else
   if tg_table_name='blocks' then x:=new.blocker_id; y:=new.blocked_id;
   else x:=old.sender_id; y:=old.recipient_id; end if;
   update private.location_grants g set recipients=array_remove(g.recipients,case when l.owner_id=x then y else x end)
   from public.locations l where l.id=g.session_id and l.owner_id in (x,y) and g.kind<>'friends';
   delete from private.location_grants g using public.locations l where l.id=g.session_id
    and l.owner_id in (x,y) and g.kind<>'friends' and cardinality(g.recipients)=0;
 end if;
 return null;
end $$;
create trigger location_leave after delete or update of status,approved on public.rsvps for each row execute function private.location_revoke();
create trigger location_cancel after update of status,starts_at,ends_at on public.activities for each row
 when (old.status is distinct from new.status or old.starts_at is distinct from new.starts_at or old.ends_at is distinct from new.ends_at) execute function private.location_revoke();
create trigger location_online after delete or update of online_url on public.places for each row execute function private.location_revoke();
create trigger location_block after insert on public.blocks for each row execute function private.location_revoke();
create trigger location_unfriend after delete or update of status on public.friendships for each row when (old.status='accepted') execute function private.location_revoke();

alter function public.beacon_action(text,jsonb,uuid) rename to beacon_action_before_location_sharing;
revoke all on function public.beacon_action_before_location_sharing(text,jsonb,uuid) from public,anon,authenticated;
create function public.beacon_action(action text,payload jsonb default '{}',request_id uuid default gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 viewer uuid:=auth.uid(); sid uuid; kind_name text; ids uuid[]; aid uuid; gid uuid;
 expiry timestamptz:='9999-01-01'; result jsonb; point_time timestamptz; lat float8; lng float8;
begin
 if action not in ('location_share','location_publish','location_stop','start_location','update_location','stop_location') then
  return public.beacon_action_before_location_sharing(action,payload,request_id);
 end if;
 if viewer is null or request_id is null or coalesce(payload->>'expected_actor_id',viewer::text)<>viewer::text then raise exception 'Your account changed.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(viewer::text,19));
 select id into sid from public.locations where owner_id=viewer and foreground for update;
 if action in ('start_location','update_location','stop_location') then
   if sid is not null and action<>'stop_location' then raise exception 'Use foreground sharing.'; end if;
   return public.beacon_action_before_location_sharing(action,payload,request_id);
 end if;
 if payload->>'expected_actor_id' is distinct from viewer::text then raise exception 'Your account changed.'; end if;
 if action='location_publish' then
   if sid is null or sid is distinct from (payload->>'id')::uuid or not exists(select from private.location_access(sid)) then raise exception 'Sharing ended.'; end if;
   lat:=(payload->>'latitude')::float8; lng:=(payload->>'longitude')::float8;
   point_time:=(payload->>'captured_at')::timestamptz;
   if lat is null or lng is null or lat not between -90 and 90 or lng not between -180 and 180
     or point_time is null or point_time not between now()-interval '2 minutes' and now()+interval '15 seconds'
     then raise exception 'Invalid location sample.'; end if;
   perform private.limit_action('location_publish',10);
   update public.locations set latitude=round(lat::numeric,2),longitude=round(lng::numeric,2),updated_at=point_time
   where id=sid and (updated_at is null or (updated_at<now()-interval '20 seconds' and updated_at<point_time));
   return '{}'::jsonb;
 end if;
 select r.result into result from private.requests r where r.user_id=viewer and r.request_id=beacon_action.request_id;
 if found then return result; end if;
 delete from private.location_grants where session_id=sid and expires_at<=now();
 if action='location_stop' then
   if payload->>'scope'='all' then delete from public.locations where owner_id=viewer;
   else delete from private.location_grants where session_id=sid and id=(payload->>'id')::uuid; end if;
   delete from public.locations where id=sid and not exists(select from private.location_grants where session_id=sid);
   result:='{}';
 else
   perform private.limit_action('location_share',30);
   kind_name:=payload->>'kind';
   select array(select distinct value::uuid from jsonb_array_elements_text(coalesce(payload->'recipients','[]')) order by 1) into ids;
   if kind_name not in ('friends','selected','direct','activity') or kind_name is null
     or (kind_name='friends' and cardinality(ids)<>0)
     or (kind_name<>'friends' and cardinality(ids)=0)
     or (kind_name='direct' and cardinality(ids)<>1)
     or exists(select from unnest(ids) t where t is null or not coalesce(private.friends(t) and not private.blocked(t) and private.can_profile(t),false))
     then raise exception 'Choose eligible friends.'; end if;
   if kind_name='activity' then
     aid:=(payload->>'activity_id')::uuid;
     if not private.location_participant(aid,viewer) or not private.can_activity(aid)
       or exists(select from unnest(ids) t where not private.location_participant(aid,t))
       then raise exception 'Check the Beacon participants and time.'; end if;
     select least(ends_at,now()+interval '4 hours') into expiry from public.activities where id=aid;
   elsif kind_name='direct' then expiry:=now()+interval '1 hour'; end if;
   if sid is null then
     delete from public.locations where owner_id=viewer;
     insert into public.locations(owner_id,expires_at,foreground) values(viewer,expiry,true) returning id into sid;
   end if;
   delete from private.location_grants g where session_id=sid and (
    (kind_name in ('friends','selected') and g.kind in ('friends','selected'))
    or (kind_name='direct' and g.kind='direct' and g.recipients=ids)
    or (kind_name='activity' and g.activity_id=aid));
   insert into private.location_grants(session_id,kind,recipients,activity_id,expires_at)
     values(sid,kind_name,ids,aid,expiry) returning id into gid;
   if kind_name='direct' then
     perform private.limit_action('messages',60);
     insert into public.messages(author_id,recipient_id,body,location_ref) values(viewer,ids[1],'Shared location',gid);
     perform private.notify(ids[1],viewer,'You have a new message.');
   end if;
   result:=jsonb_build_object('id',gid);
 end if;
 update public.locations set expires_at=(select max(expires_at) from private.location_grants where session_id=sid)
 where id=sid and exists(select from private.location_grants where session_id=sid);
 insert into private.requests(user_id,request_id,result) values(viewer,request_id,result);
 return result;
end $$;
revoke all on function public.beacon_action(text,jsonb,uuid) from public,anon;
grant execute on function public.beacon_action(text,jsonb,uuid) to authenticated;

create function private.location_projection() returns jsonb language sql stable security definer set search_path='' as $$
 with allowed as (
 select l.owner_id,g.id,g.kind,g.activity_id,x.until_at as expires_at,
 case when l.owner_id=auth.uid() then g.recipients else '{}'::uuid[] end as recipients
 from public.locations l cross join lateral private.location_access(l.id) x
 join private.location_grants g on g.id=x.grant_id
 where l.foreground and (l.owner_id=auth.uid() or private.friends(l.owner_id))
 )
 select jsonb_build_object(
 'location_grants',coalesce((select jsonb_agg(to_jsonb(a)) from allowed a where a.owner_id=auth.uid() or a.kind='direct'),'[]'),
 'locations',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('expires_at',
 case when l.foreground then (select max(expires_at) from allowed where owner_id=l.owner_id) else l.expires_at end))
 from public.locations l where private.can_location(l.id) and
 (not l.foreground or exists(select from allowed where owner_id=l.owner_id))),'[]'))
$$;
revoke all on function private.location_projection() from public,anon;
grant execute on function private.location_projection() to authenticated;
alter function public.beacon_snapshot() rename to beacon_snapshot_before_location_sharing;
create function public.beacon_snapshot() returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 result:=public.beacon_snapshot_before_location_sharing();
 return result || private.location_projection() || jsonb_build_object('capabilities',
 coalesce(result->'capabilities','{}') || '{"location_sharing":true}'::jsonb);
end $$;
revoke all on function public.beacon_snapshot() from public,anon;
grant execute on function public.beacon_snapshot() to authenticated;
