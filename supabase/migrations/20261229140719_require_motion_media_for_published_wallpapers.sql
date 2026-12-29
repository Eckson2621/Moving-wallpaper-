-- A still image may be used as a poster only; it cannot be published as a wallpaper.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'wallpapers_published_content_must_move'
      AND conrelid = 'public.wallpapers'::regclass
  ) THEN
    ALTER TABLE public.wallpapers
      ADD CONSTRAINT wallpapers_published_content_must_move
      CHECK (NOT is_published OR content_type <> 'image');
  END IF;
END
$$;
