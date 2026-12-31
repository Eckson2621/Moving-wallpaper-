# MAMU Super Admin for Android

A separate Android application identity: com.eam.mamu.superadmin. It opens the existing authenticated Super Admin workspace at https://mamu.eckson.workers.dev/super-admin.

- Separate from the MAMU moving-wallpaper package com.eam.mamu; both can be installed side by side.
- Does not contain admin credentials, service-role keys, or a second backend.
- Uses the existing HTTPS web login and Supabase authorization. Server-side Super Admin role checks remain authoritative.
- JavaScript and DOM storage are enabled for the React/Supabase web app; mixed content and cleartext HTTP are blocked.
- Only the MAMU host stays inside the WebView. Other web links and mail/telephone links are handed to Android.
- Build: gradle -p android :superadmin-app:assembleDebug.
- Real-device validation is required for sign-in/session persistence, keyboard, back navigation, external auth links and Android OEM WebView behaviour.
