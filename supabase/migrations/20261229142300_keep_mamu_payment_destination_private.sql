UPDATE public.app_settings SET value = '{"monthly":3500,"yearly":25000,"lifetime":65000,"currency":"TZS"}'::jsonb, updated_at=now() WHERE key='subscription_prices';

-- Keep payment destination private and require Super Admin access.
UPDATE public.app_settings
SET value = jsonb_build_object(
  'enabled', false,
  'provider', 'Mobile Money',
  'recipient_name', '',
  'recipient_number', '',
  'instructions', 'Malipo ya MAMU yatawashwa baada ya Super Admin kuweka taarifa rasmi kwa usiri.'
),
updated_at = now()
WHERE key = 'payment_instructions';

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
  'payment_instructions',
  'dynamic_wallpaper_rules',
  'supported_motion_formats',
  'wallpaper_modes'
]::text[]));

DROP POLICY IF EXISTS "MAMU admins manage app settings" ON public.app_settings;
CREATE POLICY "MAMU admins manage app settings"
ON public.app_settings
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND (key <> 'payment_instructions' OR ar.role = 'super_admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND (key <> 'payment_instructions' OR ar.role = 'super_admin')
  )
);
