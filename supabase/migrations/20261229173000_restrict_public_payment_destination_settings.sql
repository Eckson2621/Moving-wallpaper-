-- Keep payment destination private: public clients may read only non-sensitive app settings.
-- Super Admin retains read access to the private payment destination for configuration.
DROP POLICY IF EXISTS "public can read public app settings" ON public.app_settings;
CREATE POLICY "public can read public app settings"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY[
  'trial_days',
  'subscription_prices',
  'subscription_plans',
  'app_name',
  'dynamic_wallpaper_rules',
  'supported_motion_formats',
  'wallpaper_modes'
]::text[]));

DROP POLICY IF EXISTS "super admins read private payment settings" ON public.app_settings;
CREATE POLICY "super admins read private payment settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (
  key = 'payment_instructions'
  AND EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND ar.role = 'super_admin'
  )
);
