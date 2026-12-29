-- Keep the event-trigger helper unavailable through the public Data API.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- Cover frequently joined foreign keys in African editorial and payment records.
CREATE INDEX IF NOT EXISTS african_countries_region_slug_idx
  ON public.african_countries(region_slug);
CREATE INDEX IF NOT EXISTS payment_records_reviewed_by_idx
  ON public.payment_records(reviewed_by);
CREATE INDEX IF NOT EXISTS payment_records_subscription_id_idx
  ON public.payment_records(subscription_id);
CREATE INDEX IF NOT EXISTS payment_records_user_id_idx
  ON public.payment_records(user_id);
CREATE INDEX IF NOT EXISTS wallpaper_editorial_country_code_idx
  ON public.wallpaper_editorial(country_code);
