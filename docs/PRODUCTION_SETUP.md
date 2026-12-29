# MAMU production setup checklist

## Supabase

1. Confirm project ref: `atxnwuwdvpkatewpgzft`.
2. Enable **Anonymous Sign-Ins** in Authentication → Sign In / Providers. Customers do not see an email/password login; anonymous Auth is an internal device session.
3. Configure an approved CAPTCHA / Cloudflare Turnstile challenge for anonymous sign-ins before public launch. Device tokens alone are not tamper-proof; Android Play Integrity and Apple App Attest should be added for stronger device binding.
4. The first `super_admin` must be assigned in `public.admin_roles` after the owner's email account has signed in through `/admin`. Do not grant a role to an unverified or unknown email.
5. Super Admin sets the MAMU payment recipient in MAMU Studio. Payments remain disabled until the recipient is configured and explicitly enabled.
6. Add the official support email and legal review to the privacy policy and terms before public release.

## Cloudflare Pages

Set these environment variables for both Production and Preview:
- `VITE_SUPABASE_URL=https://atxnwuwdvpkatewpgzft.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<Supabase publishable key>` (public client key only; never use the service-role key).

Build command: `npm run build`.
Build output directory: `dist`.
Keep the GitHub connection active. Deploy the production branch only after the draft PR checks pass and the PR is reviewed. Configure the production URL in the Supabase Auth redirect allow-list before enabling admin magic links.

## Android

- Build uses Android Gradle Plugin 8.13, Kotlin 2.2 and JDK 17.
- Verify the native app on physical Android devices from at least two manufacturers.
- Verify live-wallpaper picker permission, video looping, signed URL refresh, approximate-location permission, Open-Meteo weather variants, battery usage, offline fallback and screen-lock behaviour.

## iOS

- Generate the Xcode project from `ios/project.yml` with XcodeGen, then configure Apple signing in Xcode.
- Implement the Live Photo pair encoder with matching Apple content identifiers and still-image-time metadata.
- Test Photos permission and manual wallpaper-setting flow on physical iPhones.
- Do not claim replacement of the standard cellular incoming-call screen.

## Launch gates

- [ ] Supabase anonymous sign-in and CAPTCHA are configured.
- [ ] First Super Admin is bootstrapped.
- [ ] MAMU payment destination is verified and configured.
- [ ] Original moving assets are uploaded for the initial content categories.
- [ ] Smart Auto wallpapers have at least two active variants and are tested by region/time/weather.
- [ ] Historical and cultural editorial records have reliable sources.
- [ ] CI passes for web and Android.
- [ ] Cloudflare production deployment is verified.
- [ ] iOS Live Photo workflow is implemented and tested.
