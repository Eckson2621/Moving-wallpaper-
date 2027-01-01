# MAMU — Moving Wallpapers & African Stories

MAMU is an Android-first moving-wallpaper product with a web discovery preview. The initial release prioritizes Android and computer/web use; iPhone support is secondary and will be developed gradually. It is not connected to AMWEMARI, MUHIBU, EAM PESA, MwampajaSports or other EAM applications.

## Product rules
- MAMU is a **moving wallpaper** product. A published Android wallpaper must have looping motion media (MP4/WebM or layered motion). A still image is only a poster/thumbnail and must never be presented as the final wallpaper.
- Smart Auto is the default: scene variants are selected by local time, opted-in local weather and African region. Manual mode lets a user lock a selected scene. If location is declined, use time-only adaptation; if weather is unavailable, keep motion and use a neutral variant.
- Collections include love, sadness, happiness, motivation, African commanders and historical figures, tourism, cultural values, Tanzania dynamic scenes, and regional collections across East, West, North, Central and Southern Africa.
- Historical and cultural editorial content must be source-backed and accurately contextualized.
- Free / Pro / Pro Lifetime subscriptions: Free TSh 0; Pro Monthly TSh 3,500; Pro Yearly TSh 25,000; Pro Lifetime one-time TSh 65,000. Pro has a 14-day trial when selected.
- Customers browse without an email/password gate. Admin access is separate and role-protected.

## Live Call Screen feed (new interface)

- The customer Home experience is a single mixed For You feed. It has six filters: All, Live, Trending, Love, AI and Car. It does not display the old long list of named collections on the wallpaper cards.
- Wallpaper cards use a two-column vertical video grid, muted autoplay/loop, a LIVE badge only when a real motion URL is available, and red Skip / green Select actions.
- Selecting a card opens a full-screen call preview with Call Screen, Buttons, Ringtone and Numpad tabs, suggested wallpapers, Save and Preview Effects controls, and a Call Ended demo screen.
- The app language switch is EN / SW and is persisted on the device. The current Swahili labels follow the translations supplied so far; Ringtone and Numpad remain unchanged because their exact Swahili translations were not supplied.
- The Trending filter currently uses explicit editorial trending/popular tags. It is not yet a measured ranking from real engagement analytics. AI and Car filters use approved metadata/tags and matching vehicle terms.
- Original video prompts and production requirements are documented in docs/MAMU_LIVE_VIDEO_ASSET_BRIEFS.md. The 12 finished video files have not yet been generated or uploaded; cards without a real MP4 show MOTION NEEDED and must not be advertised as LIVE.

### Important Android call-screen boundary

The Android APK now loads the same MAMU web feed in a hardened WebView and exposes a narrow native bridge for the Save action to prepare the selected video and open Android Live Wallpaper Picker. The native WallpaperService remains responsible for looping the selected video as a home-screen live wallpaper. It does not yet declare an Android InCallService or implement the system Telecom call UI. The new in-app call preview is therefore a design/interaction preview, not a real incoming/outgoing phone call screen. Reliable system call-screen rendering requires a separate native Android Telecom integration, user consent for the required call-app role/permissions, and physical-device testing. Do not announce real incoming/outgoing call wallpaper support until that work is implemented and verified on Android devices.

## Current implementation
- Database catalog includes 22 wallpaper categories, 5 African regions, 55 African countries, wallpaper records, time/weather/region motion variants, editorial history/culture records, device trial profiles, subscriptions, payment records and admin roles. RLS is enabled on the public tables.
- Supabase Edge Functions: `start-trial`, `track-device`, `manage-admin`, `submit-payment`, `review-payment`, `super-admin-dashboard`, and `consume-ai-generation`.
- MAMU Studio supports motion-video uploads, category/region/country tagging, sourced historical/cultural editorial details, motion-variant scheduling, role management, manual payment settings and payment review.
- Storage uses a private `mamu-motion` bucket and public `mamu-posters` bucket. Video upload limit is 50 MB; poster limit is 5 MB.
- Browser preview uses actual looping video when an asset exists and animated scene layers while content is being populated.
- Android has a native `WallpaperService` engine, anonymous trial session, published catalogue, private signed-video selection, system wallpaper picker and daily signed-URL refresh (refreshed immediately when the live wallpaper becomes visible). It also has a continuously animated fallback with moving clouds, light, stars and water.

## Membership and payment rules
- Free: TSh 0 monthly / TSh 0 yearly; up to 30 standard wallpapers, 3 AI-generation quota reservations per UTC day, and ad placements.
- Pro Monthly: TSh 3,500 / $2.99 for 30 days.
- Pro Yearly: TSh 25,000 / $19.99 for 365 days.
- Pro Lifetime: one-time TSh 65,000 / $39.99; no expiry.
- All Pro plans provide unlimited wallpaper access, unlimited AI quota entitlement, no ads, 4K entitlement and weekly content drops. The 14-day Pro trial starts only when a user taps the Pro trial action and is recorded once per device profile.
- Manual payment destination is configured privately by the MAMU Super Admin. Payment references must be verified against the actual provider transaction before activating a paid plan.
- The /super-admin route is a separate Super Admin-only dashboard for registered app devices, subscriptions and payment history. Data is returned by an authenticated Edge Function that checks the super_admin role; RLS also prevents Finance Admins from reading other users' payment/subscription rows.
- Device totals mean app/device activations that contact the MAMU backend, not exact Google Play download counts.
- The AI quota reservation endpoint enforces Free=3/day and Pro=unlimited. A production AI image-generation provider is not connected yet.
- Free tier has an ad placement slot; an ad network/SDK and publisher account are not connected yet.

## Platform constraints and remaining work
- **Android:** primary native platform. Catalogue selection and private video playback are connected; Android builds remain a required CI check. Native Smart Auto selects time/weather/region variants using optional approximate location and Open-Meteo. Real Tanzania and pan-African scene videos, physical-device battery/performance testing and release signing remain.
- **Windows desktop:** a separate MAMU Super Admin installer (`.exe`) is built by CI for Windows 10/11 x64. It opens the existing `/super-admin` dashboard in a hardened desktop window, uses the same Supabase login/role checks and backend, and receives app updates through the hosted service. An internet connection is required; it is not an offline copy of the dashboard.
- **Computers/web:** the web app remains available in Chrome/Edge and is built and validated in CI. The Windows installer is an additional desktop option, not a replacement for the web app.
- **iPhone/iOS:** secondary priority. Existing experimental iOS source files are retained, but iOS simulator builds are intentionally excluded from the main CI pipeline so they do not delay Android and web validation. iOS work can continue separately and gradually.
- **Content:** no production wallpaper video assets have been uploaded yet. MAMU Studio accepts motion video uploads; poster images alone are not enough to publish a wallpaper.
- **Payments:** Payment destination details are managed privately in MAMU settings. Customers submit a payer phone and transaction reference; Super Admin manually verifies the real transaction before activation. No automated provider verification API is connected.
- **Deployment:** a guarded Cloudflare Workers deployment workflow is included. It builds and deploys on pushes to `main` or manual dispatch, but deploys only when repository Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` exist. Until those secrets are configured and a successful production deployment is confirmed, the site must not be described as live. The Worker name is `mamu` and serves the Vite `dist/` bundle via `wrangler.toml`.
- **Security:** service-role/secret keys stay server-side. Admin and payment actions run through authenticated Edge Functions and database routines; no secret key belongs in the browser.

## Cloudflare production deployment
1. In GitHub repository Settings → Secrets and variables → Actions, add `CLOUDFLARE_API_TOKEN` (Workers Scripts:Edit for the target account) and `CLOUDFLARE_ACCOUNT_ID`.
2. Confirm the Cloudflare account owns the intended `mamu` Worker name and domain/Workers.dev route.
3. Merge the reviewed PR to `main`; the deployment workflow runs automatically. It can also be run from Actions → Deploy MAMU to Cloudflare Workers → Run workflow.
4. Verify the deployment URL and test the web app, sign-in/trial flow, catalogue, and Studio before announcing launch.
5. Never put Supabase service-role keys in Vite variables or browser code. Only the Supabase publishable/anon key belongs in the web build.

## Local development
```bash
npm install
npm run build
```

Android debug build:
```bash
gradle -p android assembleDebug
```

Windows Super Admin installer (build on Windows):
```bash
npm install
npm run desktop:build:windows
```
The installer is written to `dist-desktop/`. CI publishes the latest Windows `.exe` beside the Android APKs on the `mamu-latest` GitHub Release.
