create or replace function public.set_mamu_trial_days(p_days integer)
returns integer language plpgsql security definer set search_path = ''
as $$
declare updated integer;
begin
 if p_days < 1 or p_days > 365 then raise exception 'trial_days_out_of_range'; end if;
 insert into public.app_settings(key,value) values ('trial_days',to_jsonb(p_days))
 on conflict (key) do update set value=excluded.value;
 update public.device_profiles
 set trial_ends_at = trial_started_at + make_interval(days => p_days)
 where trial_started_at is not null;
 get diagnostics updated = row_count;
 return updated;
end;
$$;
revoke all on function public.set_mamu_trial_days(integer) from public, anon, authenticated;
grant execute on function public.set_mamu_trial_days(integer) to service_role;
