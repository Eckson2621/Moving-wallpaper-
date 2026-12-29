# MAMU content and motion standards

## Product rule

A published wallpaper must move. A poster image is only a catalogue thumbnail; it is never accepted as the wallpaper asset. The database publish guard rejects published records without a motion asset.

## Motion master format

- Portrait master: 1080 × 1920 (9:16).
- Preferred container: MP4, H.264 video, silent audio track/no audio.
- WebM is accepted where the target device supports it.
- Target frame rate: 30 fps.
- Target loop: 8–20 seconds, with a seamless first/last frame transition.
- Maximum upload: 50 MB per video.
- Poster: WebP/JPEG/PNG, up to 5 MB; used only for browsing and previews.
- Avoid flashing transitions, rapid cuts, excessive brightness changes and text baked into the video.
- Keep a safe central area for lock-screen clocks and widgets.

## Smart Auto variants

A Smart Auto wallpaper needs at least two active motion variants before publication. Each variant is uploaded separately and tagged with:
- Time: any, sunrise, morning, noon, sunset, night.
- Weather: any, clear, cloudy, rain, storm, fog.
- Region: east, west, north, central, south.

The app chooses the most specific available match and falls back to the base moving video when no variant matches. Use actual scene changes, not only a brightness overlay, for the strongest Smart Auto experience.

Recommended full set for a location-based scene:
1. Dawn / clear
2. Day / clear
3. Sunset / clear
4. Night / clear
5. Rain / cloudy (where that weather is realistic for the scene)

## Content categories

1. Tanzania dynamic places: Dar es Salaam, Zanzibar, Serengeti, Kilimanjaro, Arusha, Dodoma, Lushoto and other locations.
2. Pan-African tourism: destinations from all five African regions.
3. Emotions: love, happiness, sadness, calm, hope, motivation and reflection.
4. African history and commanders: historical figures, queens, kings, commanders, resistance leaders and liberation movements.
5. African values: community-specific philosophies and practices, with the people and region clearly identified.
6. Nature, abstract art, luxury and call themes.

## Historical and cultural quality controls

- A historical or tourism record needs a subject name, concise summary and at least one HTTPS source reference before it can be published.
- Identify the country, region, people/community and historical period where relevant.
- Separate documented fact from oral tradition, contested interpretation and artistic reconstruction.
- Do not invent quotations, uniforms, insignia, events, battles or personal details.
- Credit collective movements and other participants; do not attribute a collective victory to one person alone.
- Include difficult or contested parts of a person's legacy where relevant. Do not present every historical figure as an uncomplicated hero.
- Never present one community's customs as universal African values.
- Use respectful, context-specific visual references. Avoid caricatures and generic “tribal” styling.

## Platform constraints

- Android: MAMU uses a native WallpaperService and a looping muted video. The app must obtain permission through Android's system live-wallpaper picker.
- iOS: MAMU must prepare a valid Apple Live Photo pair and let the user set it through the iOS wallpaper flow. A third-party app cannot silently replace the system wallpaper.
- Standard cellular call-screen replacement is restricted by platform rules. iOS CallKit is for VoIP call experiences, not replacing the carrier's native incoming-call screen. Android full call UI requires the appropriate dialer role/system integration. MAMU can still provide call-theme previews and supported app/VoIP experiences.
