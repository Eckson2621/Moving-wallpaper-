-- Consolidate public and Super Admin app-settings reads into one policy.
-- This keeps payment instructions private while avoiding duplicate permissive SELECT policies.
DROP POLICY IF EXISTS "public can read public app settings" ON public.app_settings;
DROP POLICY IF EXISTS "super admins read private payment settings" ON public.app_settings;
CREATE POLICY "public and super admin read allowed app settings"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (
  key = ANY (ARRAY[
    'trial_days',
    'subscription_prices',
    'subscription_plans',
    'app_name',
    'dynamic_wallpaper_rules',
    'supported_motion_formats',
    'wallpaper_modes'
  ]::text[])
  OR (
    key = 'payment_instructions'
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = (SELECT auth.uid())
        AND ar.role = 'super_admin'
    )
  )
);
