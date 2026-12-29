# MAMU — Moving Wallpapers & Call Themes

MAMU is an independent Android/iPhone moving-wallpaper and call-theme product. It is not connected to other EAM applications.

## Product rules
- MAMU is a **moving wallpaper** product: published wallpaper content must be motion media (looping MP4/WebM, layered motion, or iOS Live Photo). A still image may be used only as a poster/thumbnail, never presented as the final wallpaper.
- Smart Auto is the default: scene variants can be selected by local time, weather and region. Manual mode lets the user lock a chosen scene. If location is declined, use time-only adaptation; if weather is unavailable, retain motion and use a neutral scene.
- Content includes emotions (love, sadness, happiness, motivation), African history and commanders, tourism, cultural values, Tanzania dynamic scenes, and regional collections across East, West, North, Central and Southern Africa.
- Historical and cultural editorial content must be source-backed and accurately contextualized.
- Seven-day first-use trial; TSh 5,000 monthly; TSh 50,000 yearly.

## Architecture
- Supabase project: atxnwuwdvpkatewpgzft.
- Cloudflare Pages is the web preview/delivery layer; native Android/iOS wallpaper services are separate deliverables.
- Anonymous sessions avoid an email/password gate. Trial issuance must be server-controlled; local storage alone is not abuse protection.
- Never expose service-role or secret keys in the client.

## Native platform reality
- Android needs a native live-wallpaper service and system permission for actual home/lock-screen moving wallpaper.
- iOS needs user-mediated Live Photo/wallpaper setting workflows. A third-party app cannot replace the normal cellular incoming-call screen; CallKit is for VoIP integration, not replacing carrier-call UI.
- Web previews demonstrate motion but cannot install system wallpapers.

## Current scope status
This repository began as a responsive web scaffold. The additive pan-African/motion data migration and browser motion preview engine are being built first. Native app projects, original motion assets, admin upload/review screens, server-side trial issuance, payment verification and production deployment validation are still separate work items.
