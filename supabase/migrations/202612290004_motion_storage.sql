-- MAMU private motion media and public poster storage.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values
 ('mamu-motion','mamu-motion',false,52428800,array['video/mp4','video/webm']),
 ('mamu-posters','mamu-posters',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "MAMU public poster read" on storage.objects;
create policy "MAMU public poster read" on storage.objects for select to anon, authenticated using (bucket_id='mamu-posters');
drop policy if exists "MAMU admins upload motion" on storage.objects;
create policy "MAMU admins upload motion" on storage.objects for insert to authenticated with check (bucket_id in ('mamu-motion','mamu-posters') and exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
drop policy if exists "MAMU admins update assets" on storage.objects;
create policy "MAMU admins update assets" on storage.objects for update to authenticated using (bucket_id in ('mamu-motion','mamu-posters') and exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (bucket_id in ('mamu-motion','mamu-posters') and exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
drop policy if exists "MAMU admins delete assets" on storage.objects;
create policy "MAMU admins delete assets" on storage.objects for delete to authenticated using (bucket_id in ('mamu-motion','mamu-posters') and exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
drop policy if exists "MAMU entitled users read motion" on storage.objects;
create policy "MAMU entitled users read motion" on storage.objects for select to authenticated using (
 bucket_id='mamu-motion' and (
  exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))
  or exists (select 1 from public.wallpapers w where w.is_published and (w.asset_path=name or exists (select 1 from public.wallpaper_motion_variants v where v.wallpaper_id=w.id and v.is_active and v.asset_path=name)) and (
   not w.is_premium
   or exists (select 1 from public.device_profiles d where d.user_id=(select auth.uid()) and d.trial_ends_at>now())
   or exists (select 1 from public.subscriptions s where s.user_id=(select auth.uid()) and s.status='active' and s.ends_at>now())
  ))
 )
);
