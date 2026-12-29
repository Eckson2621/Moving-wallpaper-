-- Customers can read only the public settings needed by the app.
DROP POLICY IF EXISTS "public can read public app settings" ON public.app_settings;
CREATE POLICY "public can read public app settings"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY[
  'trial_days',
  'subscription_prices',
  'app_name',
  'payment_instructions',
  'dynamic_wallpaper_rules',
  'supported_motion_formats',
  'wallpaper_modes'
]::text[]));

-- Only users explicitly listed in admin_roles may change app settings.
DROP POLICY IF EXISTS "MAMU admins manage app settings" ON public.app_settings;
CREATE POLICY "MAMU admins manage app settings"
ON public.app_settings
FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = (SELECT auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = (SELECT auth.uid())));
