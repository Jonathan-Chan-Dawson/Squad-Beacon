-- A pick belongs to an existing friendship, never to a public profile or feed.
create table private.double_yes (
  friendship_id uuid not null references public.friendships(id) on delete cascade,
  picker uuid not null references public.profiles(id) on delete cascade,
  idea text not null check (idea in ('coffee','walk','movie')),
  primary key (friendship_id, picker, idea)
);
alter table private.double_yes enable row level security;
revoke all on private.double_yes from public, anon, authenticated;

-- Return only the caller's own picks and whether each is reciprocated.
-- Taking the friendship lock serializes simultaneous yeses and revocations.
create function public.double_yes(p_viewer uuid, p_friend uuid default null,
  p_idea text default null, p_want boolean default null)
returns table(friend_id uuid, idea text, matched boolean)
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  link uuid;
begin
  if actor is null or actor is distinct from p_viewer then
    raise exception 'Sign in again.';
  end if;
  if p_friend is not null or p_idea is not null or p_want is not null then
    if p_friend is null or p_idea is null or p_idea not in ('coffee','walk','movie') or p_want is null then
      raise exception 'Choose an activity and friend.';
    end if;
    select f.id into link from public.friendships f
    where f.status='accepted' and (f.sender_id,f.recipient_id) in ((actor,p_friend),(p_friend,actor))
    for update;
    if link is null or private.blocked(p_friend) then raise exception 'Friend unavailable.'; end if;
    if p_want then
      insert into private.double_yes values(link,actor,p_idea) on conflict do nothing;
    else
      delete from private.double_yes d where d.friendship_id=link and d.picker=actor and d.idea=p_idea;
    end if;
  end if;
  return query
    select peer.id, mine.idea, other.picker is not null
    from private.double_yes mine
    join public.friendships f on f.id=mine.friendship_id and f.status='accepted'
    cross join lateral (select case when f.sender_id=actor then f.recipient_id else f.sender_id end as id) peer
    left join private.double_yes other on other.friendship_id=f.id and other.picker=peer.id and other.idea=mine.idea
    where mine.picker=actor and actor in (f.sender_id,f.recipient_id) and not private.blocked(peer.id);
end $$;
create index double_yes_by_picker on private.double_yes(picker);
revoke all on function public.double_yes(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.double_yes(uuid,uuid,text,boolean) to authenticated;

create function private.clear_double_yes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name='blocks' then
    delete from private.double_yes d using public.friendships f where d.friendship_id=f.id
      and (f.sender_id,f.recipient_id) in ((new.blocker_id,new.blocked_id),(new.blocked_id,new.blocker_id));
  else
    delete from private.double_yes d where d.friendship_id=old.id;
  end if;
  return new;
end $$;
revoke all on function private.clear_double_yes() from public,anon,authenticated;
create trigger clear_double_yes_on_block after insert on public.blocks
  for each row execute function private.clear_double_yes();
create trigger clear_double_yes_on_change after update of status,sender_id,recipient_id on public.friendships
  for each row when (old.status='accepted' and (old.status<>new.status or old.sender_id<>new.sender_id or old.recipient_id<>new.recipient_id))
  execute function private.clear_double_yes();
