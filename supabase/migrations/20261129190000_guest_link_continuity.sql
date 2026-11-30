alter table private.guest_shares add column token_ciphertext text;

create function public.guest_share_link(
  actor uuid, command text, kind text, target uuid,
  settings jsonb default '{}', new_hash text default null, new_ciphertext text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  share private.guest_shares;
  result jsonb;
  stop_selection uuid[];
  note text;
  note_end timestamptz;
  expiry timestamptz;
begin
  if command is null or command not in ('read', 'enable', 'update', 'regenerate', 'revoke') then
    raise exception 'Unknown sharing action.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('guest-link:' || kind || ':' || target::text, 0));
  result := public.guest_share_manage(actor, 'read', kind, target);
  select * into share from private.guest_shares g
    where g.kind = guest_share_link.kind and g.target_id = target and g.revoked_at is null
    for update;

  if command = 'read' or (command = 'enable' and share.id is not null) then
    return result || jsonb_build_object('token_ciphertext', share.token_ciphertext, 'token_hash', share.token_hash);
  end if;
  if command = 'revoke' then
    return public.guest_share_manage(actor, command, kind, target);
  end if;
  if command <> 'update' then
    if new_ciphertext is null or char_length(new_ciphertext) not between 60 and 200 then
      raise exception 'Generate a secure invitation.';
    end if;
    result := public.guest_share_manage(actor, command, kind, target, settings, new_hash);
    update private.guest_shares set token_ciphertext = new_ciphertext where token_hash = new_hash;
    return result || jsonb_build_object('token_ciphertext', new_ciphertext, 'token_hash', new_hash);
  end if;

  if share.id is null then raise exception 'This invitation is unavailable.'; end if;
  if kind = 'beacon' and not private.can_manage_beacon(target) then
    raise exception 'Only authorized organizers may share this Beacon.';
  end if;
  perform private.guest_limit('share:' || actor::text, 60);
  if coalesce(settings->>'access', '') not in ('preview', 'participate')
    or (kind in ('plan', 'status') and settings->>'access' <> 'preview') then
    raise exception 'Choose guest access.';
  end if;
  expiry := (settings->>'expires_at')::timestamptz;
  if expiry is not null and (expiry <= now() or not isfinite(expiry)) then
    raise exception 'Choose a future expiry.';
  end if;
  if kind = 'status' then
    select coalesce(c.note_title, a.title), a.ends_at into note, note_end
    from public.activities a left join private.status_config c on c.activity_id = a.id and c.owner_id = a.owner_id
    where a.id = target;
    if expiry is null or expiry > note_end then
      raise exception 'Status sharing must expire before the note ends.';
    end if;
    if nullif(btrim(note), '') is null or settings->>'status_text' is distinct from note then
      raise exception 'Status Note changed. Review it before sharing.';
    end if;
  end if;
  stop_selection := array(select value::uuid from jsonb_array_elements_text(coalesce(settings->'stop_ids', '[]')));
  if kind = 'plan' and (cardinality(stop_selection) = 0 or exists (
    select 1 from unnest(stop_selection) x where not exists (
      select 1 from public.plan_stops p where p.id = x and p.plan_id = target
        and p.approval = 'approved' and p.state = 'active'
    )
  )) then raise exception 'Select approved Plan stops to share.'; end if;

  update private.guest_shares set
    access = settings->>'access',
    expires_at = expiry,
    preview_title = coalesce(nullif(btrim(settings->>'preview_title'), ''), share.preview_title),
    preview_description = coalesce(settings->>'preview_description', ''),
    area_label = coalesce(settings->>'area_label', ''),
    stop_ids = stop_selection,
    status_snapshot = case when guest_share_link.kind = 'status' then note end
  where id = share.id;

  return public.guest_share_manage(actor, 'read', kind, target) ||
    jsonb_build_object('token_ciphertext', share.token_ciphertext, 'token_hash', share.token_hash);
end $$;

revoke all on function public.guest_share_link(uuid,text,text,uuid,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.guest_share_link(uuid,text,text,uuid,jsonb,text,text) to service_role;
