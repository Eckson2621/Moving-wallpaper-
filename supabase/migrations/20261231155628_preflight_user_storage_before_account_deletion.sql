create or replace function public.count_user_storage_objects(p_user_id uuid)
returns integer language sql stable security definer set search_path = ''
as $$
 select count(*)::integer from storage.objects o
 where o.owner=p_user_id or o.owner_id=p_user_id::text;
$$;
revoke all on function public.count_user_storage_objects(uuid) from public,anon,authenticated;
grant execute on function public.count_user_storage_objects(uuid) to service_role;
