do $$
declare t text;
begin
 foreach t in array array['wallpapers','wallpaper_categories','wallpaper_motion_variants','wallpaper_editorial','app_settings','payment_records','subscriptions'] loop
  execute format('drop policy if exists %I on public.%I', 'active account restriction '||t, t);
  execute format('create policy %I on public.%I as restrictive for all to authenticated using (private.is_account_active()) with check (private.is_account_active())', 'active account restriction '||t, t);
 end loop;
end $$;
