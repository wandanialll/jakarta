# Deployment and application boundaries

## Running today

The public main branch feeds GitHub Pages and an independent Ubuntu systemd timer. Every two minutes the Droplet checks for a changed revision, builds with Python as jakarta-build and switches Caddy's current directory after validation. Check [revision.txt](https://jakarta.wandanial.com/revision.txt) and the [deployment note](notes/2026-12-14-chatgpt-deployment.md). Keep Node builds off this approximately 512 MB server. A failed validation leaves the current site in place.

## Review build

From prototype/ on Node 22.12+ run npm ci, then npm run dev. For a static review bundle use npm run build and serve dist/ over HTTP. The build extracts public itinerary fields from YAML. It uses React, TypeScript, Vite, Lucide and CSS variables. Leaflet loads a map only when opened. The prototype is separate from both publishers. Browser memory resets on reload.

## Proposed production topology

Build static assets in CI. Caddy serves them and forwards same-origin API requests to one loopback FastAPI process. Start with SQLite WAL on persistent storage outside the checkout. Measure memory, lock duration and backup time before selecting PostgreSQL. Store private media outside the web root. Use a schema migration ledger, test restoring an encrypted off-host snapshot before cutover and keep the last compatible binary. Never point old code at an incompatible schema.

Import YAML once with stable IDs and provenance. Compare all days, times, check notes and links before flipping reads. Then use database revisions for UI, context and exports. Retire duplicate editing paths and raw publication before introducing member content. Keep legacy contribution links readable. Use revision polling first. Queue offline operations in IndexedDB and reconcile in the foreground. Purge account caches on logout.

Use OpenFreeMap via MapLibre for production mapping after provider review. Keep Google Places UI Kit opt-in and attributed. Verify storage and display rights before persisting results. Use independently sourced pins for shared plans. Never prefetch public OSM tiles for offline use.

## Droplet preview

Open /preview/ for the prototype or /preview/components/ for the catalogue. Both are public and use sample data. Do not enter real personal details. The preview has no shared storage. The noindex tag is advisory.

For a preview release, run npm ci and npm run preview:publish from prototype/ on Node 24. Commit site/preview/ with the source changes. Remove superseded hashed assets after confirming neither entry references them. The existing Python publisher includes this directory on both hosts. Relative asset URLs also support the GitHub Pages project prefix. A merge to main publishes the checked-in bundle on the next successful timer run. Revert the source and bundle together to roll back.
