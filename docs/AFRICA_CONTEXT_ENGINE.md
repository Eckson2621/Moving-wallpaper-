# MAMU African Context Engine

## Product priority
The African Context Engine is a first-priority, quiet background service for MAMU. It personalizes the first content layer using the user's broad African country/region context. It supports the moving Call Screen product; it is not a generic news feed or a replacement for the call-wallpaper catalogue.

## Current implementation
- Supabase Edge Function: `africa-context-engine` (JWT required).
- Public editorial knowledge: `public.africa_context_items`.
- Private coarse preference: `public.user_context_preferences`, one row per auth user, protected by RLS.
- On app startup, MAMU derives country and region from the device timezone and calls the engine. The client refreshes while the app remains open every 24 hours.
- The engine ranks country-specific records first, then regional records, then continent-wide context.
- A live Wikipedia country-page summary is fetched as an additional reference when available. It is clearly attributed and is not treated as an authoritative cultural interpretation.
- Initial editorial collection: 14 published records, including Tanzania, East Africa, Nigeria, Senegal, South Africa, Ethiopia, Mali, Zimbabwe, Botswana and Namibia.

## Location privacy
- The engine currently uses timezone-derived country/region, not precise GPS coordinates.
- It stores only country code, broad region, optional coarse locality label, source type and timestamps.
- It must never store latitude/longitude, home address, continuous movement history or precise location.
- A future precise/coarse geolocation option must be explicit opt-in, rounded before transmission, and independently revocable.
- If location inference fails, show continent-wide context instead of blocking the app.

## Editorial principles for African knowledge and values
1. Never present Africa as one culture, one language, one religion or one set of values.
2. Identify the country, region, community and language where a tradition is specifically associated.
3. Distinguish a historical concept from present-day lived practice.
4. Do not infer an individual's beliefs, ethnicity, religion or values from their location.
5. Prefer African universities, museums, archives, local researchers, national heritage institutions, UNESCO, and primary community-led sources.
6. Preserve source URLs, author/creator attribution, licence and verification dates.
7. Cultural and ethical interpretations require human editorial review; automated summaries may provide leads but must not silently become published cultural claims.
8. Respect sacred, restricted, endangered and community-controlled knowledge. Do not publish sensitive site coordinates or knowledge without permission.
9. Present disagreements and multiple perspectives when sources differ.
10. Make corrections and report mechanisms available.

## Refresh and freshness
- The client requests context on app startup and every 24 hours while open.
- The live country reference is fetched from Wikipedia on each engine refresh when available.
- Curated cultural, historical and values records are not rewritten automatically. They require editorial review and a new `verified_at` date before updating.
- This version does not yet have an autonomous scheduled crawler, a news feed, or an AI research provider. Do not claim those are active. A future scheduled ingestion pipeline should use approved source allowlists, provenance records, deduplication, rate limits, human review queues and expiry dates.

## Content fields
Each item stores: title, summary, full body, content kind, country codes, region, locality label, tags, source name, source URL, licence/rights note, editorial status, priority, featured flag, verified date and optional expiry date.

## Release checks
- [ ] Test timezone inference for all African time zones and unknown zones.
- [ ] Test the Edge Function with a real authenticated and anonymous-auth session.
- [ ] Confirm RLS: users can read only their own preference; public clients can read only published, unexpired editorial records.
- [ ] Test Wikipedia timeout/failure fallback.
- [ ] Add a first-party privacy-policy section describing timezone-based coarse localization and the no-GPS default.
- [ ] Add Admin Studio tools to draft, review, approve, expire and correct context records.
- [ ] Establish a scheduled source refresh only after secure server-side credentials and a vetted source allowlist are configured.
