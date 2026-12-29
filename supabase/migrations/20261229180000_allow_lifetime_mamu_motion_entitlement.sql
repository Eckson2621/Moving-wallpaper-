-- Preserve access for the one-time Pro Lifetime plan.
-- Lifetime subscriptions intentionally have ends_at = NULL.
DROP POLICY IF EXISTS "MAMU entitled users read motion" ON storage.objects;
CREATE POLICY "MAMU entitled users read motion"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'mamu-motion'
  AND (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1
      FROM public.wallpapers w
      WHERE w.is_published
        AND (
          w.asset_path = objects.name
          OR EXISTS (
            SELECT 1
            FROM public.wallpaper_motion_variants v
            WHERE v.wallpaper_id = w.id
              AND v.is_active
              AND v.asset_path = objects.name
          )
        )
        AND (
          NOT w.is_premium
          OR EXISTS (
            SELECT 1
            FROM public.device_profiles d
            WHERE d.user_id = (SELECT auth.uid())
              AND d.trial_ends_at > now()
          )
          OR EXISTS (
            SELECT 1
            FROM public.subscriptions s
            WHERE s.user_id = (SELECT auth.uid())
              AND s.status = 'active'
              AND (
                s.ends_at > now()
                OR (s.plan_code = 'pro_lifetime' AND s.ends_at IS NULL)
              )
          )
        )
    )
  )
);
