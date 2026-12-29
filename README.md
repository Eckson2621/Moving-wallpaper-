# MAMU — Moving Wallpapers & African Stories

MAMU is an independent Android/iPhone moving-wallpaper product with a web discovery preview. It is not connected to AMWEMARI, MUHIBU, EAM PESA, MwampajaSports or other EAM applications.

## Product rules
- MAMU is a **moving wallpaper** product. A published wallpaper must have looping motion media (MP4/WebM, layered motion, or a valid iOS Live Photo). A still image is only a poster/thumbnail and must never be presented as the final wallpaper.
- Smart Auto is the default: scene variants are selected by local time, opted-in local weather and African region. Manual mode lets a user lock a selected scene. If location is declined, use time-only adaptation; if weather is unavailable, keep motion and use a neutral variant.
- Collections include love, sadness, happiness, motivation, African commanders and historical figures, tourism, cultural values, Tanzania dynamic scenes, and regional collections across East, West, North, Central and Southern Africa.
- Historical and cultural editorial content must be source-backed and accurately contextualized.
- Free / Pro / Pro Lifetime subscriptions: Free TSh 0; Pro Monthly TSh 3,500; Pro Yearly TSh 25,000; Pro Lifetime one-time TSh 65,000. Pro has a seven-day trial when selected.
- Customers browse without an email/password gate. Admin access is separate and role-protected.

## Current implementation
- Supabase project: `atxnwuwdvpkatewpgzft`.
- Database catalog includes 22 wallpaper categories, 5 African regions, 55 African countries, wallpaper records, time/weather/region motion variants, editorial history/culture records, device trial profiles, subscriptions, payment records and admin roles. RLS is enabled on the public tables.
- Supabase Edge Functions: `start-trial`, `track-device`, `manage-admin`, `submit-payment`, `review-payment`, `super-admin-dashboard`, and `consume-ai-generation`.
- MAMU Studio supports motion-video uploads, category/region/country tagging, sourced historical/cultural editorial details, motion-variant scheduling, role management, manual payment settings and payment review.
- Storage uses a private `mamu-motion` bucket and public `mamu-posters` bucket. Video upload limit is 50 MB; poster limit is 5 MB.
- Browser preview uses actual looping video when an asset exists and animated scene layers while content is being populated.
- Android has a native `WallpaperService` engine, anonymous trial session, published catalogue, private signed-video selection, system wallpaper picker and 45-minute signed-URL refresh. It also has a continuously animated fallback with moving clouds, light, stars and water.

## Membership and payment rules
- Free: TSh 0 monthly / TSh 0 yearly; up to 30 standard wallpapers, 3 AI-generation quota reservations per UTC day, and ad placements.
- Pro Monthly: TSh 3,500 / $2.99 for 30 days.
- Pro Yearly: TSh 25,000 / $19.99 for 365 days.
- Pro Lifetime: one-time TSh 65,000 / $39.99; no expiry.
- All Pro plans provide unlimited wallpaper access, unlimited AI quota entitlement, no ads, 4K entitlement and weekly content drops. The 7-day Pro trial starts only when a user taps the Pro trial action and is recorded once per device profile.
- Airtel Money Lipa Namba: 653740570; recipient ECKSON AMULIKE MWAMPAJA. Customers submit payer phone and Airtel transaction reference. Super Admin must verify the actual Airtel transaction before activating a paid plan; submitting a reference alone never activates access.
- The /super-admin route is a separate Super Admin-only dashboard for registered app devices, subscriptions and payment history. Data is returned by an authenticated Edge Function that checks the super_admin role; RLS also prevents Finance Admins from reading other users' payment/subscription rows.
- Device totals mean app/device activations that contact the MAMU backend, not exact Google Play / Apple App Store download counts.
- The AI quota reservation endpoint enforces Free=3/day and Pro=unlimited. A production AI image-generation provider is not connected yet.
- Free tier has an ad placement slot; an ad network/SDK and publisher account are not connected yet.

## Platform constraints and remaining work
- **Android:** catalogue selection and private video playback are connected. Native Smart Auto selection by time/weather/region is not yet connected to the Android engine. Real Tanzania and pan-African scene videos, location/weather permissions, battery/performance testing and release signing remain.
- **iPhone:** a SwiftUI app and XcodeGen project definition exist, with a Photos writer for a pre-paired Live Photo. The actual Live Photo pair encoder, native Supabase catalogue/session integration and physical-device testing remain. iOS requires the user to apply wallpapers through Apple's own wallpaper flow; apps cannot silently replace system wallpaper. A third-party app cannot replace the normal cellular incoming-call screen.
- **Content:** no production wallpaper video assets have been uploaded yet. MAMU Studio accepts motion video uploads; poster images alone are not enough to publish a wallpaper.
- **Payments:** Airtel Money Lipa Namba 653740570 is configured for ECKSON AMULIKE MWAMPAJA. Customers submit a payer phone and transaction reference; Super Admin manually checks the real Airtel transaction before activation. No automated Airtel verification API is connected.
- **Deployment:** GitHub branch/PR is still under validation. Do not merge or call production live until CI passes and the Cloudflare Pages deployment is verified.
- **Security:** service-role/secret keys stay server-side. Admin and payment actions run through authenticated Edge Functions and database routines; no secret key belongs in the browser.

## Local development
```bash
npm install
npm run build
```

Android debug build:
```bash
gradle -p android assembleDebug
```
