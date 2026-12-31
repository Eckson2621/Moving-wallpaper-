drop policy if exists "MAMU finance admins cannot read draft motion" on storage.objects;
create policy "MAMU finance admins cannot read motion assets" on storage.objects as restrictive for select to authenticated
using (not exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='finance_admin')
 or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','content_admin')));
