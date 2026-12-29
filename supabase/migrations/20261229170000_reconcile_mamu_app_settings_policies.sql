-- Reconcile live policy drift: the dedicated super-admin write policies already
-- cover INSERT/UPDATE/DELETE. Remove the stale broad ALL policy to avoid
-- overlapping permissive policies and keep payment instructions super-admin-only.
DROP POLICY IF EXISTS "MAMU admins manage app settings" ON public.app_settings;
