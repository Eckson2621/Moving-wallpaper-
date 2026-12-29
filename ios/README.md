# MAMU iOS foundation

This folder contains the SwiftUI preview shell and a Photos-library writer for an already-prepared Apple Live Photo pair.

Important iOS constraints:
- iOS does not allow a third-party app to silently replace the system wallpaper. MAMU must save a valid Live Photo and guide the user to set it through the iOS wallpaper flow.
- The Live Photo writer expects a paired still/video asset with matching Apple content identifiers and still-image-time metadata. That media-pair encoder and catalogue/signed-media sync are not yet implemented.
- A third-party app cannot replace the native cellular incoming-call screen. CallKit is for VoIP call experiences, not overriding normal carrier calls.
- A full Xcode project, signing, App Store privacy declarations, native Supabase session integration, and real bundled/downloaded motion assets remain to be completed.
