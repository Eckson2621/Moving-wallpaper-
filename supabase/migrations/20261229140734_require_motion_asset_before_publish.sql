-- Every published wallpaper must point to a real motion asset.
ALTER TABLE public.wallpapers
  DROP CONSTRAINT IF EXISTS wallpapers_published_content_must_move;
ALTER TABLE public.wallpapers
  ADD CONSTRAINT wallpapers_published_content_must_move
  CHECK (
    NOT is_published
    OR (
      content_type <> 'image'
      AND (asset_path IS NOT NULL OR motion_url IS NOT NULL)
    )
  );
