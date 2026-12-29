# MAMU Android live wallpaper

This is the native Android live-wallpaper service layer. Android users can open MAMU and choose **Chagua MAMU Live Wallpaper** to open the system wallpaper picker.

- Uses Android `WallpaperService` and a looping, muted `MediaPlayer` for an MP4/WebM motion URL.
- Includes an animated procedural fallback, so the service itself does not fall back to a frozen poster image.
- Motion URL is currently supplied through the app's private `mamu_wallpaper/motion_url` preference. The Android client now creates an anonymous Supabase session, requests the server-controlled trial, reads the first published wallpaper and signs its private video URL before passing it to the wallpaper service. A full user-selectable catalogue, signed-URL refresh while a wallpaper is running, and time/weather/region variant selection still need to be completed.
- The final wallpaper catalog must use short, optimized, seamless video loops. Do not use a poster image as the wallpaper itself.
