-- Static image wallpapers are valid published content when they have a stored media asset.
-- Remove legacy motion-only guards that conflict with the supported image content type.
ALTER TABLE public.wallpapers
  DROP CONSTRAINT IF EXISTS published_wallpapers_must_move;
ALTER TABLE public.wallpapers
  DROP CONSTRAINT IF EXISTS wallpapers_published_content_must_move;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'published_wallpapers_require_media_asset'
      AND conrelid = 'public.wallpapers'::regclass
  ) THEN
    ALTER TABLE public.wallpapers
      ADD CONSTRAINT published_wallpapers_require_media_asset
      CHECK (
        NOT is_published
        OR asset_path IS NOT NULL
        OR motion_url IS NOT NULL
      );
  END IF;
END
$$;
