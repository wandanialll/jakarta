# Google Places lookup
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner tested Find on Google Places on their iPhone as trip owner: "Google couldn't load this place". The widget loaded, so the key was served, but Google refused requests. The key is shared from Mana and Mana's setup restricts it to Mana's own site, so a jakarta.wandanial.com referrer is the likely refusal. Not confirmed from the cloud session (it cannot reach jakarta.wandanial.com). Owner chose to fix Places before the wallet and to take Mana's implementation (wandanialll/maps, apps/web/src/lib/googlePlaces.ts and components/GooglePlaces.tsx) as inspiration.
## Changed (files)
- prototype/place.tsx: Place Search element with text search on submit (no per-keystroke autocomplete), Jakarta location bias, result rows in Google's order, retryable loader, gm_authFailure and security-policy detection, and a diagnosis after any widget error using Places Text Search with only the place ID field (free IDs-only tier, once per page load). Messages name referrer, API restriction, disabled API, billing, invalid key, quota or network. Only the place ID is stored, as before.
- prototype/style.css: Google UI Kit custom properties mapped to existing pastel tokens, 20 px cards, 44 px search row. prototype/main.tsx: catalogue section with default, disabled, long text, loading, empty, failure and unconfigured states.
- backend/smoke.py: mocks the new elements, checks the disabled empty search, the referrer diagnosis and the catalogue; optional JAKARTA_CHROMIUM path.
- site/preview/ rebuilt; superseded hashed assets removed. decisions.md, docs/changelog.md, implementation.md, CONTEXT.md.
## Checks
npm run preview:publish and python backend/smoke.py passed (Chromium 1243 headless). Catalogue screenshots at 320 light, 390 dark, 1280 light and dark: no horizontal overflow. Real Google widgets, VoiceOver and physical iPhone not tested. No schema change, no API change, no Droplet change.
## Open questions
- Owner: create a Jakarta-only browser key (website restriction https://jakarta.wandanial.com/*, APIs: Maps JavaScript API and Places API (New), daily quota), put it in /var/lib/jakarta-api/maps-browser-key, then retest on the iPhone. The new message should name the cause if it still fails.
- After merge: confirm how the real UI Kit picks up the pastel properties in light and dark on iOS.
- Next: wallet ledger contract (implementation.md priority 2).

## Follow-up: one place field
- Owner confirmed the lookup works on their iPhone after the release.
- Owner found the flow clunky (name box, then a separate Google box, then "enter your own name"). Agreed: one Place field. Typed words are the stop name. Search Google (button or keyboard search key) shows Google's results; picking one keeps the typed words and stores only the place ID. A mint chip "Exact place on Google Maps" with ✕ replaces the vague "linked". Keep as typed dismisses results.
- Owner: the itinerary list never shows Google's live name; no linked marker on stop rows (the old " · Maps linked" text was removed).
- The stop sheet and editor show Google's card only on "Show Google listing", because each card is a billed request.
- Checks: preview:publish and smoke passed (one-field flow, refusal diagnosis, unlink). Catalogue at 320 light, 390 dark, 1280 light: no overflow. Real Google widgets mocked in tests; not yet retested on the iPhone.

## Follow-up: itinerary preview
- Owner chose a small preview on each row over a full card in the stop sheet.
- PlacePreview renders Google's compact details element (media, rating, open now, attribution; no Google name) under a stop with a place ID, for signed-in members. It loads once the row is within 200 px of the screen and hides itself for guests or on any error, so one failure doesn't fill the list with warnings.
- Rows are wrapped in .stopItem so Google's content sits outside the row button. Full-width under 480 px, aligned to the text column above.
- Smoke: saves a Google-linked stop through the editor and checks the row strip, the absence of Google's name and no horizontal overflow. Real compact card not seen yet: check on the iPhone.
- Billing (approx, not verified): each strip is one Place Details UI Kit request per view. Fine for four travellers; set a daily quota on the Jakarta key.

## Follow-up: previews removed
- Owner: the relevant Google free tier is 1,000 requests a month. Row strips reload on every itinerary view (~100 a day for four people), so they were removed by reverting #16's code and bundle. The decision and changelog rows from #16 stay, with a new row recording the reversal.
- Google content now loads only on Show Google listing (stop sheet and editor) and on Search Google. Suggested owner action: a daily quota of about 30 on the Jakarta key as a hard cap.

## Follow-up: open in Google Maps
- Owner suggested opening Google Maps instead of in-app cards. Removed Show Google listing (stop sheet and editor) and the card that loaded after picking a result. The mint chip is now a link, "Exact place on Google Maps ↗", built from the traveller's name and the place ID (mapsLink, shared with the stop's Google Maps button).
- Only Search Google calls a billed API now. Smoke checks the chip's link carries the place ID and that no Google card renders.

## Follow-up: verified line instead of chip
- Owner: the stop's card plus its Google Maps button is enough in the itinerary; Google's search UI is for finding and verifying a location. The editor's link chip was replaced with "✓ Location verified on Google" and a Remove button. Hint after picking: "Name it the way your group says it." Unused .chip styles removed. 320 px check: Remove stays on one line, no overflow.
