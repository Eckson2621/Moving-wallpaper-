-- Keep published Pro wallpapers and their metadata hidden from users without a current entitlement.
-- Entitlement is derived from server-owned trial/subscription records, never user-editable metadata.
CREATE OR REPLACE FUNCTION private.has_mamu_premium_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    (SELECT auth.uid()) IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.device_profiles d
        WHERE d.user_id = (SELECT auth.uid())
          AND d.trial_ends_at > statement_timestamp()
      )
      OR EXISTS (
        SELECT 1
        FROM public.subscriptions s
        WHERE s.user_id = (SELECT auth.uid())
          AND s.status = 'active'
          AND (s.starts_at IS NULL OR s.starts_at <= statement_timestamp())
          AND (
            s.ends_at > statement_timestamp()
            OR (s.plan_code = 'pro_lifetime' AND s.ends_at IS NULL)
          )
      )
    );
$function$;

REVOKE ALL ON FUNCTION private.has_mamu_premium_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_mamu_premium_access() TO anon, authenticated;

DROP POLICY IF EXISTS "read published wallpapers or content admins" ON public.wallpapers;
CREATE POLICY "read entitled published wallpapers or content admins"
ON public.wallpapers
FOR SELECT
TO anon, authenticated
USING (
  (
    is_published
    AND private.is_account_active()
    AND (NOT is_premium OR private.has_mamu_premium_access())
  )
  OR EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND ar.role IN ('super_admin', 'content_admin')
  )
);

DROP POLICY IF EXISTS "read published editorial or content admins" ON public.wallpaper_editorial;
CREATE POLICY "read entitled published editorial or content admins"
ON public.wallpaper_editorial
FOR SELECT
TO anon, authenticated
USING (
  (
    is_published
    AND EXISTS (
      SELECT 1
      FROM public.wallpapers w
      WHERE w.id = wallpaper_editorial.wallpaper_id
        AND w.is_published
        AND private.is_account_active()
        AND (NOT w.is_premium OR private.has_mamu_premium_access())
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND ar.role IN ('super_admin', 'content_admin')
  )
);

DROP POLICY IF EXISTS "read active variants or content admins" ON public.wallpaper_motion_variants;
CREATE POLICY "read entitled active variants or content admins"
ON public.wallpaper_motion_variants
FOR SELECT
TO anon, authenticated
USING (
  (
    is_active
    AND EXISTS (
      SELECT 1
      FROM public.wallpapers w
      WHERE w.id = wallpaper_motion_variants.wallpaper_id
        AND w.is_published
        AND private.is_account_active()
        AND (NOT w.is_premium OR private.has_mamu_premium_access())
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = (SELECT auth.uid())
      AND ar.role IN ('super_admin', 'content_admin')
  )
);

-- Storage motion access uses the same entitlement function as catalog visibility.
DROP POLICY IF EXISTS "MAMU entitled users read motion" ON storage.objects;
CREATE POLICY "MAMU entitled users read motion"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'mamu-motion'
  AND NOT EXISTS (
    SELECT 1
    FROM public.admin_roles finance
    WHERE finance.user_id = (SELECT auth.uid())
      AND finance.role = 'finance_admin'
  )
  AND (
    EXISTS (
      SELECT 1
      FROM public.admin_roles ar
      WHERE ar.user_id = (SELECT auth.uid())
        AND ar.role IN ('super_admin', 'content_admin')
    )
    OR EXISTS (
      SELECT 1
      FROM public.wallpapers w
      WHERE w.is_published
        AND (w.asset_path = objects.name OR EXISTS (
          SELECT 1
          FROM public.wallpaper_motion_variants v
          WHERE v.wallpaper_id = w.id
            AND v.is_active
            AND v.asset_path = objects.name
        ))
        AND private.is_account_active()
        AND (NOT w.is_premium OR private.has_mamu_premium_access())
    )
  )
);

COMMENT ON FUNCTION private.has_mamu_premium_access() IS
  'Returns whether the current authenticated user has a valid MAMU trial or active Pro subscription.';
