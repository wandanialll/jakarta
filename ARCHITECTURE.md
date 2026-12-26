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

Open /preview/ for the prototype or /preview/components/ for the catalogue. Guests use sample data. On the Droplet, signed-in members share ideas, comments and votes. Only their own profile is readable. Wallet entries and guest edits remain temporary. Members use the shared plan. The noindex tag is advisory.

For a preview release, run npm ci and npm run preview:publish from prototype/ on Node 24. Commit site/preview/ with the source changes. Remove superseded hashed assets after confirming neither entry references them. The existing Python publisher includes this directory on both hosts. Relative asset URLs also support the GitHub Pages project prefix. A merge to main publishes the checked-in bundle on the next successful timer run. Revert the source and bundle together to roll back.

## Member deployment

The static timer never installs API code. Deploy reviewed backend files from a pinned revision under /opt/jakarta-api with a Python 3.12 venv using requirements.txt. Install the service and timer units, the console-only jakarta-owner wrapper and a root-only random 32-byte /etc/jakarta-private/snapshot key. Caddy proxies /api/* to loopback port 8765 on the public HTTPS host. Run python backend/smoke.py from the repo with Playwright and Chromium for two isolated passkeys and a snapshot restore.

Schema 1 creates members, keys, invites, challenges, sessions, ideas, comments and votes in /var/lib/jakarta-api/members.sqlite. Unknown versions fail closed. To roll back this first release, disable jakarta-api and jakarta-backup.timer, restore the previous Caddy configuration and preview bundle and retain the private directory. To recover a snapshot, stop the service and preserve the entire original state including WAL. Run CREDENTIALS_DIRECTORY=/etc/jakarta-private venv/bin/python backup.py restore SNAPSHOT NEW_FILE from /opt/jakarta-api as root. Verify SQLite integrity, clear sessions, challenges and invites, then install as members.sqlite owned by jakarta-api mode 0600 in a clean private state directory before restarting. Keep the encryption key safe.

## Schema 2
Back up before restarting with the new API. Schema 2 adds pairs, challenges.pair and sessions.device. Existing sessions are labelled Earlier session. QR codes are rendered locally with a six-digit code in the fragment. The requesting browser polls every 2.5 seconds for at most two minutes. To roll back, stop the API and back up again. With SQLite 3.35+ use a transaction to drop pairs, drop the pair column from challenges and device column from sessions, clear pending challenges and restore user_version=1. Restore the prior API and preview before restarting. Discarding pending pairings requires users to start again.

## Schema 3
Deploy api.py and initial-days.json together. The latter freezes the four public days at release time, with local 24-hour times and airport and lodging locks. Migration adds editors, revisions and proposals and imports once. The public site and guest preview remain independent. Members poll every 12 seconds in visible tabs. Drafts stay in React memory until reload. A saved day is a new revision with a required reason. Restore compares an older snapshot and publishes a new revision. Suggestions refer to the base day version, and prior proposals remain in Ideas after that version changes.

Before migration save a separate encrypted backup and the prior API. For rollback stop the service, preserve a fresh backup, archive the schema 3 database including WAL privately, and on a working copy drop proposals, revisions and editors in a transaction, then set user_version=2. Check integrity before installing the copy and restarting the old API and preview. Proposal summaries remain ordinary ideas in schema 2. Preserve the archive for shared day recovery.

## Schema 4 and installed updates

Install backend/requirements.txt, preserve the service state and back up before restarting. Migration adds members.seen, activity, subscriptions and reactions. Older clients can still send manual stops. The private state directory contains a stable P-256 push.pem signing key and an optional maps-browser-key. Keep both out of source control and preserve them separately during recovery. The SQLite snapshot does not include them. To roll back stop the service, retain a full backup, remove subscriptions, reactions and activity on a working database copy, drop members.seen, set user_version=3, verify integrity and deploy the previous API and preview together. Disable delivery before rollback.

Keep the manifest identity, start URL and service worker scope stable at /preview/. The worker handles Web Push and, only on devices where a member turned on Keep plan on this device, the app shell (see Offline reading). Keep HTML and the worker revalidating on every release, with hashed JS and CSS. The active page compares fresh HTML on launch, resume, reconnect, every three minutes and on demand. Updates are user-triggered to avoid losing drafts. A retired module triggers one cache-busted navigation. Test with backend/smoke.py including the stale document fixture before publishing. A prior installation that predates this checker may need an initial reload.

Google Maps JavaScript, Places (New) and Places UI Kit must allow the Jakarta origin. Restrict browser keys by website and API. During shared project usage, monitor combined quotas and costs. To isolate later, replace only Jakarta’s maps-browser-key file and reload. Store the Google place ID alongside a traveller-supplied label. Render provider content on demand with the UI Kit. Keep the independent map free of provider content.

## Offline reading

Off by default, per device. Turning it on stores the stop details of the four days in localStorage (`jakarta:plan`) and asks the worker to keep the page and its hashed files in one cache (`jakarta-offline`). Files are stored first and the page last, so the kept release is always complete; each launch with signal replaces it. Without that cache every request goes to the network as before. The worker never answers or stores `/api/`.

Navigation is network first. The kept page is used when the network fails, the server errors or nothing arrives in 4 seconds. The app then opens read only from the saved plan if `/api/me` can't be reached, retries every 10 seconds and switches to the live app on the same page. Signing out, switching it off, or a signed-out or removed session (once online) deletes both. To retire the feature, ship a worker that deletes `jakarta-offline` on activate.

## Schema 5: wallet

Deploy api.py and ledger.py together; no new dependencies. Back up and keep a separate encrypted copy before restarting, because the migration runs at startup. It adds wallet_entries (one row per expense or repayment: creator, kind, JSON body with payers, shares, label, date and rate snapshot, revision, void) and wallet_submissions (submission ID, actor, fingerprint, first result) for idempotent retries. Existing tables are untouched. Reads are filtered to each entry's participants with no owner exception, and wallet writes never create activity or push events. /api/health lists `wallet` so the UI enables the shared wallet only on this API. To roll back, stop the service, take a fresh backup, archive the schema 5 database with WAL privately, and on a working copy drop wallet_submissions and wallet_entries in a transaction and set user_version=4. Verify integrity, install it and restart the schema 4 API. Wallet entries recorded since the release exist only in the archive.

## Schema 6: member removal

Adds members.removed (0 or 1) and nothing else. POST /api/members/remove (owner only, never the owner) deletes the person's passkeys, sessions (with push subscriptions), pending phone approvals, editor grant, votes and stop reactions, and clears their private profile fields. The row stays, so ideas, comments, history and wallet entries keep the name. New expenses can't include a removed person; repayments to or from them can. /api/health lists `member-remove`. Removal can't be undone; the person needs a new invitation and joins as a new member.

This release also re-applies open proposals to the latest day when they are read or applied. A proposal retires only when its own stop changed, its time is taken or it would change nothing.

Back up and keep a separate encrypted copy before restarting. To roll back, stop the service, take a fresh backup, archive the schema 6 database with WAL privately, and on a working copy run `ALTER TABLE members DROP COLUMN removed` (SQLite 3.35+) and set user_version=5 in a transaction. Verify integrity, install it and restart the schema 5 API. Removed people stay locked out, because their passkeys are gone, but reappear in member lists.

## Schema 7: places in Ideas

Adds ideas.place and nothing else: NULL for an idea in words, an empty string for a place typed by hand, otherwise Google's place ID. Existing ideas stay NULL. POST /api/ideas accepts an optional `place`; GET returns it. /api/health lists `idea-place`, and the UI shows the Place toggle only then, so release the API before the UI. A place added to the plan becomes a stop with the ID `idea-<idea id>`; the card reads its status from the days, so moving, removing or undoing the stop needs no extra bookkeeping.

Back up and keep a separate encrypted copy before restarting. To roll back, stop the service, take a fresh backup, archive the schema 7 database with WAL privately, and on a working copy run `ALTER TABLE ideas DROP COLUMN place` and set user_version=6 in a transaction. Verify integrity, install it and restart the schema 6 API. Places become ordinary ideas and lose their Google link; stops already in the plan are unaffected.

## Schema 8: checklist before the trip

Adds `todos` (text, optional assignee, who ticked it and when, creator, removed flag) and seeds it once with the open tasks from todo.md. GET /api/todos and POST /api/todos (add) and /api/todos/{id} (done, undo, assign, remove) are for signed-in members only; anyone ticks, adds or assigns, and only the creator or an editor removes. Seeded items have no creator, so only editors remove those. Items carry names only, never profile fields. /api/health lists `todos`. No activity or push events.

Back up and keep a separate encrypted copy before restarting. To roll back, stop the service, take a fresh backup, archive the schema 8 database with WAL privately, and on a working copy run `DROP TABLE todos` and set user_version=7 in a transaction. Verify integrity, install it and restart the schema 7 API. The checklist is lost; nothing else changes.
