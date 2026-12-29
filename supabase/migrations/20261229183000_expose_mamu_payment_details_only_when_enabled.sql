-- Customers need the payment recipient only after the Super Admin enables manual payments.
-- While disabled, only the Super Admin can read this setting.
DROP POLICY IF EXISTS "public and super admin read allowed app settings" ON public.app_settings;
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
    AND (
      value->>'enabled' = 'true'
      OR EXISTS (
        SELECT 1 FROM public.admin_roles ar
        WHERE ar.user_id = (SELECT auth.uid())
          AND ar.role = 'super_admin'
      )
    )
  )
);
