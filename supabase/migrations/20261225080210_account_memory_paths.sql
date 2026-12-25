-- Account deletion only. Storage objects must be removed through the Storage API.
create function public.account_memory_paths(p_account uuid)
returns table (path text)
language sql stable security invoker set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'beacon-memories'
    and split_part(o.name, '/', 2) = p_account::text
    and split_part(o.name, '/', 3) <> ''
  order by o.name limit 100
$$;
revoke all on function public.account_memory_paths(uuid) from public, anon, authenticated;
grant execute on function public.account_memory_paths(uuid) to service_role;
