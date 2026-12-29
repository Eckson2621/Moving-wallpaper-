# MAMU iOS

The iOS target is generated from `project.yml` with XcodeGen. It now connects to the MAMU Supabase project using the public publishable key, creates/persists an anonymous session, registers the device, starts the 7-day trial, loads the published wallpaper catalogue, applies the Free catalogue cap, and requests signed motion URLs subject to Storage RLS.

Generate and build locally:

```bash
brew install xcodegen
xcodegen generate --spec ios/project.yml
xcodebuild -project ios/MAMU.xcodeproj -scheme MAMU -sdk iphonesimulator -configuration Debug CODE_SIGNING_ALLOWED=NO build
```

## Remaining before iPhone Live Wallpaper can be called complete

- Generate a valid Apple Live Photo pair from the selected motion asset. The still image and paired video must carry matching content identifiers and the required still-image-time metadata.
- Connect the existing `LivePhotoLibraryWriter` to the completed pair-generation pipeline.
- Test Photos permission, Live Photo saving, and Lock Screen application on physical iPhones across supported iOS versions.
- Complete signing, privacy declarations, screenshots, and App Store submission requirements.

iOS does not allow a third-party app to silently replace the system wallpaper. The user must confirm applying a saved Live Photo through Apple's own wallpaper settings. A third-party app also cannot replace the normal cellular incoming-call screen; CallKit supports VoIP call experiences.

The current iOS target is a native catalogue and video-preview build, not yet a complete Live Photo wallpaper exporter.
