-- The core migration already installed the equivalent admin-only app_settings policy.
DROP POLICY IF EXISTS "MAMU admins manage app settings" ON public.app_settings;
