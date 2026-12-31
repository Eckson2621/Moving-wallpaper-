# MAMU Android live wallpaper

The native Android app now provides a published-wallpaper catalogue and a system live-wallpaper selection flow.

- Uses Android `WallpaperService` and a looping, muted `MediaPlayer` for an MP4/WebM motion URL.
- Includes a continuously animated procedural fallback with moving clouds, changing light, twinkling night stars and moving water, so the wallpaper engine never deliberately substitutes a frozen poster.
- Creates an anonymous Supabase session and requests the server-controlled first-use trial without showing a customer email/password login.
- Loads published wallpaper records and active categories from the MAMU Supabase project. A user selects a catalogue entry, MAMU signs its private motion asset, saves the selected wallpaper ID and opens Android's system wallpaper picker.
- Refreshes the signed URL for the selected wallpaper while the wallpaper is visible, so long-running wallpapers can continue after a short-lived media URL expires.
- Premium media is delivered only when the account has an active trial or subscription under Storage RLS.
- Native Smart Auto selects time-, weather- and African-region-tagged motion variants using the same daypart boundaries as the web app. The selected weather condition is passed into the Android wallpaper engine so its later variant refreshes continue to respect the chosen weather context. Optional approximate location permission fetches current weather from Open-Meteo; if declined, time and region still work. While visible, the engine refreshes the selected signed media URL every 24 hours (the signed URL is requested with a seven-day lifetime).
- Test on real Android phones for system picker behaviour, video codecs, screen-lock behaviour, network loss, battery use and signed URL refresh.

The catalogue must use short, optimized, seamless video loops. Poster images are thumbnails only and must never be used as the wallpaper itself.
