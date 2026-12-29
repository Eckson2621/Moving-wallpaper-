-- MAMU manual payments and finance-admin review.
insert into public.app_settings(key,value) values
('payment_instructions','{"enabled":false,"provider":"Mobile Money","recipient_name":"","recipient_number":"","instructions":"Malipo bado hayajawashwa. Msimamizi ataweka taarifa za kupokea malipo."}'::jsonb)
on conflict (key) do nothing;
drop policy if exists "admins manage app settings" on public.app_settings;
create policy "admins manage app settings" on public.app_settings for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
drop policy if exists "finance admins manage subscriptions" on public.subscriptions;
create policy "finance admins manage subscriptions" on public.subscriptions for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin'))) with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')));
drop policy if exists "finance admins manage payment records" on public.payment_records;
create policy "finance admins manage payment records" on public.payment_records for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin'))) with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')));
create unique index if not exists payment_records_provider_reference_unique on public.payment_records(provider_reference) where provider_reference is not null and provider_reference <> '';
-- The create_mamu_payment_request and review_mamu_payment SECURITY DEFINER functions are defined in the same deployment migration; only service_role can execute them.
