# MAMU iOS foundation

Generate the Xcode project from this directory:

```bash
brew install xcodegen
xcodegen generate
open MAMU.xcodeproj
```

The SwiftUI app provides a motion-preview shell. `LivePhotoLibraryWriter.swift` can save a pre-paired Apple Live Photo into Photos.

Remaining iOS work:
- Create the Live Photo still/video pair with matching Apple content identifiers and still-image-time metadata.
- Connect the native catalogue and trial/subscription session to Supabase.
- Add a proper catalogue picker and weather/time/region variant selection.
- Test on physical iPhones and complete signing/App Store privacy details.

iOS does not let third-party apps silently set a system wallpaper. The user must apply the saved Live Photo through Apple's own wallpaper settings. A third-party app cannot replace the normal cellular incoming-call screen; CallKit supports VoIP call experiences.
