# MAMU — Moving Wallpapers & Call Themes

Standalone Android/iPhone product. No email/password screen; first-run uses Supabase anonymous sessions.

## Scope
- Mood-based wallpaper library: female, male, heroic, gentle, romance, sadness, motivation, nature, abstract and luxury.
- Seven-day trial; monthly TZS 5,000; yearly TZS 50,000.
- Admin-managed content and payment review.

## Platform reality
A web/PWA can browse previews but cannot silently set system wallpapers or replace native incoming-call UI. Android live wallpaper and dialer integration require native components and system permissions. iOS supports user-mediated wallpaper/Live Photo workflows but does not permit third-party replacement of the native cellular incoming-call screen. CallKit supports VoIP integration, not arbitrary carrier-call UI replacement.

## Architecture
Supabase project: atxnwuwdvpkatewpgzft. Cloudflare Pages/Workers for web delivery and trusted endpoints. Never expose service-role keys. Anonymous identity can be lost on app-data clearing/reinstall; robust trial-abuse prevention needs server controls and platform attestation.

Initial database migration is applied. Native apps, real wallpaper assets, verified payment processing and deployment secrets remain outstanding.
