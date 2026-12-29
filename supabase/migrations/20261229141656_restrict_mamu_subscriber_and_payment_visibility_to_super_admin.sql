DROP POLICY IF EXISTS "read public settings or admin" ON public.app_settings;
DROP POLICY IF EXISTS "users and finance read payment records" ON public.payment_records;
CREATE POLICY "users and super admins read payment records" ON public.payment_records FOR SELECT TO authenticated
USING(user_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.admin_roles ar WHERE ar.user_id=(SELECT auth.uid()) AND ar.role='super_admin'));
DROP POLICY IF EXISTS "users and finance read subscriptions" ON public.subscriptions;
CREATE POLICY "users and super admins read subscriptions" ON public.subscriptions FOR SELECT TO authenticated
USING(user_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.admin_roles ar WHERE ar.user_id=(SELECT auth.uid()) AND ar.role='super_admin'));