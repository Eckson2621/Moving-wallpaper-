DROP POLICY IF EXISTS "public can read public app settings" ON public.app_settings;
CREATE POLICY "public can read public app settings" ON public.app_settings FOR SELECT TO anon,authenticated
USING(key=ANY(ARRAY['trial_days','subscription_prices','subscription_plans','app_name','payment_instructions','dynamic_wallpaper_rules','supported_motion_formats','wallpaper_modes']::text[]));