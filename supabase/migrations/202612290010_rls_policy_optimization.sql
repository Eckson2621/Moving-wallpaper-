-- Reduce overlapping permissive RLS policies while preserving customer and admin access.

-- Replace overlapping public-read + admin-ALL policies with a single SELECT policy per table.
-- African regions
drop policy if exists "admins manage African regions" on public.african_regions;
drop policy if exists "public can read active African regions" on public.african_regions;
create policy "read active regions or admin" on public.african_regions for select to anon,authenticated
using (is_active or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins insert regions" on public.african_regions for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update regions" on public.african_regions for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete regions" on public.african_regions for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- African countries
drop policy if exists "admins manage African countries" on public.african_countries;
drop policy if exists "public can read active African countries" on public.african_countries;
create policy "read active countries or admin" on public.african_countries for select to anon,authenticated
using (is_active or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins insert countries" on public.african_countries for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update countries" on public.african_countries for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete countries" on public.african_countries for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- Wallpaper categories
drop policy if exists "admins manage wallpaper categories" on public.wallpaper_categories;
drop policy if exists "public can read active wallpaper categories" on public.wallpaper_categories;
create policy "read active categories or admin" on public.wallpaper_categories for select to anon,authenticated
using (is_active or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins insert categories" on public.wallpaper_categories for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update categories" on public.wallpaper_categories for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete categories" on public.wallpaper_categories for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- Wallpapers
drop policy if exists "admins manage wallpapers" on public.wallpapers;
drop policy if exists "public can read published wallpapers" on public.wallpapers;
create policy "read published wallpapers or admin" on public.wallpapers for select to anon,authenticated
using (is_published or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins insert wallpapers" on public.wallpapers for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update wallpapers" on public.wallpapers for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete wallpapers" on public.wallpapers for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- Editorial metadata
drop policy if exists "admins manage editorial" on public.wallpaper_editorial;
drop policy if exists "public can read published editorial" on public.wallpaper_editorial;
create policy "read published editorial or admin" on public.wallpaper_editorial for select to anon,authenticated
using (
  (is_published and exists(select 1 from public.wallpapers w where w.id=wallpaper_editorial.wallpaper_id and w.is_published))
  or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))
);
create policy "admins insert editorial" on public.wallpaper_editorial for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update editorial" on public.wallpaper_editorial for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete editorial" on public.wallpaper_editorial for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- Motion variants
drop policy if exists "admins manage motion variants" on public.wallpaper_motion_variants;
drop policy if exists "public can read active motion variants for published wallpapers" on public.wallpaper_motion_variants;
create policy "read active variants or admin" on public.wallpaper_motion_variants for select to anon,authenticated
using (
  (is_active and exists(select 1 from public.wallpapers w where w.id=wallpaper_motion_variants.wallpaper_id and w.is_published))
  or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))
);
create policy "admins insert variants" on public.wallpaper_motion_variants for insert to authenticated with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins update variants" on public.wallpaper_motion_variants for update to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))) with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
create policy "admins delete variants" on public.wallpaper_motion_variants for delete to authenticated using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));

-- Public settings and admin-only settings writes
drop policy if exists "admins manage app settings" on public.app_settings;
drop policy if exists "MAMU admins manage app settings" on public.app_settings;
drop policy if exists "public can read public app settings" on public.app_settings;
create policy "read public settings or admin" on public.app_settings for select to anon,authenticated
using (
 key = any(array['trial_days','subscription_prices','app_name','payment_instructions','dynamic_wallpaper_rules','supported_motion_formats','wallpaper_modes'])
 or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()))
);
create policy "super admins insert settings" on public.app_settings for insert to authenticated
with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='super_admin'));
create policy "super admins update settings" on public.app_settings for update to authenticated
using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='super_admin'))
with check (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='super_admin'));
create policy "super admins delete settings" on public.app_settings for delete to authenticated
using (exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='super_admin'));

-- Users read their own billing rows; finance admins can review all rows.
drop policy if exists "finance admins manage payment records" on public.payment_records;
drop policy if exists "users can read own payment records" on public.payment_records;
create policy "users and finance read payment records" on public.payment_records for select to authenticated
using (
 user_id=(select auth.uid())
 or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin'))
);
drop policy if exists "finance admins manage subscriptions" on public.subscriptions;
drop policy if exists "users can read own subscriptions" on public.subscriptions;
create policy "users and finance read subscriptions" on public.subscriptions for select to authenticated
using (
 user_id=(select auth.uid())
 or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin'))
);

