drop policy if exists "MAMU admins delete assets" on storage.objects;
drop policy if exists "MAMU admins update assets" on storage.objects;
drop policy if exists "MAMU admins upload motion" on storage.objects;
create policy "MAMU content admins delete assets" on storage.objects for delete to authenticated
using (bucket_id in ('mamu-motion','mamu-posters') and exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','content_admin')));
create policy "MAMU content admins update assets" on storage.objects for update to authenticated
using (bucket_id in ('mamu-motion','mamu-posters') and exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','content_admin')))
with check (bucket_id in ('mamu-motion','mamu-posters') and exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','content_admin')));
create policy "MAMU content admins upload motion" on storage.objects for insert to authenticated
with check (bucket_id in ('mamu-motion','mamu-posters') and exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','content_admin')));
