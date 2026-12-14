# Jakarta implementation handoff

Updated 15 December 2026 · [Repository](https://github.com/wandanialll/jakarta) · [Member app](https://jakarta.wandanial.com/preview/) · [Setup and release](SETUP.md)

**Start here, Claude or Codex.** Read AGENTS.md, README.md, todo.md, decisions.md and recent notes. Check open PRs and the latest main before claiming work. This document is a snapshot of PRs #6–11 and the setup handoff. Update it as features ship. Product intent lives in PRODUCT.md, ROADMAP.md, DESIGN_SYSTEM.md, AI_INTEROP.md, SECURITY.md and DATA_MODEL.md. Some describe future capabilities. Verify the code before assuming one exists.

## Current baseline

The field trial is 8–11 January 2027 in Asia/Jakarta. Jakarta is a standalone planner for friends. The app currently supports one trip. The public itinerary at / and guest preview are seeded from public files. Signed-in members edit **private SQLite day revisions**. Editing YAML does not update those revisions. Never publish the private database through GitHub, CONTEXT.md or the legacy raw-file publisher.

| Shipped | Where to look | Boundaries |
| --- | --- | --- |
| "Graphite + pastel, lean" light and dark UI (14 December redesign), four days, component catalogue, map and Google Maps directions | prototype/main.tsx, style.css, DESIGN_SYSTEM.md, /preview/components/ | Leaflet uses approximate curated pins. New places can open externally without a map pin. |
| Invitations, passkeys, private profile, budgets and constraints | prototype/members.tsx, backend/api.py, PRs #7–8 | Single discoverable passkey per member. Enrollment and login are distinct. No recovery flow yet. |
| Member removal (owner) | shared.tsx Members, POST /api/members/remove, schema 6 | Shown only when /api/health lists member-remove. Ends access and private fields; name and past entries stay. Live since 14 December 2026; not yet used on a real account. |
| Phone-approved sign-in and revocable browser sessions | PR #9, /api/pair/* and /api/devices | User confirmed laptop login works. Approval requires a fresh passkey. Never send invitation links or pairing codes to collaborators. |
| Editor grants, protected commitments, day alternatives, stale edit checks and restore | prototype/shared.tsx, PR #10 | One stop is added, edited or removed at a time and saved at once with Undo; there is no whole-day draft. prototype/stops.ts re-applies the change to the latest day and stops if that stop changed. Member polling runs every 12 seconds while visible. History records the author and reason. |
| Suggestions, comments, votes, stop support and concerns | main.tsx, stopVote.tsx, backend/api.py | The author or owner can delete an idea (comments, votes and proposal go; days and history stay). Delete shows only when /api/health lists idea-delete. Votes never block publication. Changes to a stop reset its votes. Owners must explicitly confirm protected changes. |
| Activity feed and optional push, installable app and update prompt | activity.tsx, prototype/public/, PR #11 | Generic push alerts for other members, recent 60 events in feed. Browser sessions own subscriptions. |
| Today and offline reading | today.tsx, clock.ts, offline.ts, public/sw.js | During 8–11 January (Jakarta time) Home shows the next stop, when to leave and the rest of the day. Opt-in per device: stop details only, read only, deleted on sign-out or removal. Tested with the server stopped in Chrome and WebKit, not yet on a real phone. No offline edits. |
| Google Places | place.tsx, /api/maps | One place field: typed words are the stop name, opt-in Search Google links only the place ID (adapted from Mana). Search Google finds and verifies a location in the editor ("Verified on Google", Remove). The stop's Google Maps button opens the place ID (free). No in-app Google cards. Only Search Google is billed, against 1,000 free requests a month. All UI Kit content is pastel-tokened and never stored. Failures name the cause using Google's free IDs-only check. Persist an ID and traveller-written label. A linked listing is not proof of availability, hours or booking. Manual entry stays available. |
| Wallet and AI trial | wallet.tsx, ledger.ts, backend/ledger.py, main.tsx, interpret.ts, docs/ai-trial.md | Shared wallet (schema 5) is live for signed-in members since 14 December 2026; guests see a labelled sample. Multiple payers and itemised bills exist in the engine and API but not yet in the form. Ideas are shared from a two-field sheet (ideas.tsx); pasted text, trial fragments and basic JSON fill it in. No v2 plan writes. |

## Decisions to preserve

- Keep Jakarta independent of Mana. The **Google browser key and project are temporarily shared**. Never change Mana’s restrictions or rotate its key as part of Jakarta work. Provision a separate restricted key later. No Google key belongs in git.
- Retain the pastel design system, accessible touch controls, dark mode and Google Maps navigation. Keep WhatsApp for general chat. No in-app LLM, required AI subscription, group kitty or money transfers.
- Never request, store, upload, cache or export passports or legal documents. Avoid arbitrary uploads. Personal budgets, constraints, diet and spending are private by default, including from the trip owner.
- Members can suggest. Editors can publish ordinary changes. Only the trip owner confirms protected changes. The suggestion creator should control collaborators and poll closure. A majority rule is an optional future setting for explicitly eligible ordinary decisions only.
- Preserve Home Screen identity and scope. Never make reinstalling the upgrade procedure. Always test resume, stale bundles, update cancellation, account continuity and draft safety.

## Next work in recommended order

These are proposed work packages, not parallel assignments. Select one per PR and record the owner in a GitHub issue or draft PR.

### 1. Validate the current release before expanding it

- [ ] On two signed-in iPhones enable notifications from the bell inside the installed app. Have B suggest a stop, comment and vote. A should see activity and a generic lock-screen alert. Check tap-through, opt-out, logout and remote revocation. Repeat with notifications denied. Test Safari and a laptop as well.
- [ ] Exercise a real Google result with the restricted key. On 14 December the owner's iPhone showed "Google couldn't load this place" with the key shared from Mana, most likely because that key is restricted to Mana's site. A separate Jakarta key is needed. Confirm Jakarta referrer access, JavaScript API, Places API (New), Places UI Kit, billing and quota. Verify address, opening hours, ratings and photos where supplied, attribution, Google Maps destination and manual fallback. Keep Google details out of stored itinerary data. Decide a separate project budget with the owner.
- [ ] On the next release leave an installed copy open with a draft. Resume and decline the update, then save and accept it. Verify new assets, retained login and no reinstall. Check iOS standalone and browser separately. Record version, date, browser, device and result in a note.
- [ ] Confirm two real members see the same saved version, a stale writer must review changes, and protected changes cannot be approved by an editor. Test long names and keyboard layouts. Do not experiment on real itinerary data without permission.

Automated evidence so far includes a clean static publish, schema upgrades, encrypted snapshot restore, two virtual passkeys, a third requesting browser, editor permissions, stale writes, undo, reactions, session cleanup, simulated bundle changes and missing-module recovery. Push transport and Google widgets were mocked. Physical-device tests above remain open.

### 2. Wallet and settlement MVP — next feature

- [ ] Agree on a sample ledger and API contract first. Draft: [docs/wallet-contract.md](docs/wallet-contract.md), arithmetic in backend/ledger.py with tests (22 passing, acceptance fixture included). Waiting on the owner's answers to its six questions. Support MYR in sen and IDR in whole rupiah. Use integer minor units. Store currency, original amount, date, rate source and an immutable conversion snapshot. Separate planned costs, cash movements, personal expenses and shared obligations.
- [ ] Start with a private wallet and persistent personal spending. Add equal and custom splits, selected participants, multiple payers, item shares, taxes and fees. Require both payer and share totals to balance. Distribute remainders deterministically by stable ID. Use idempotent writes and revision checks.
- [ ] Show what I paid, my share, what I owe and what others owe me. Record partial repayments explicitly. A settlement must not count as new spending. Confirm simplified debt suggestions before recording anything. Never initiate a transfer.
- [ ] Enforce participation on every read, write, export and event. Keep private amounts and labels out of group activity. No receipt upload until a separate content, access and deletion policy is accepted.
- [ ] Acceptance fixture — A pays RM 100.01 for A, B and C. With stable ordering A/B/C, shares are 33.34, 33.34 and 33.33. B repays RM 10. A is owed RM 56.67. D, even as owner, sees no entry. Repeat with IDR, changed FX, retries, edits, voids and offline replay.

### 3. Account and data durability

- [ ] Allow multiple passkeys with reauthentication, named credentials, single-use hashed recovery codes, lost-device revocation and last-credential safeguards. Exercise owner recovery in staging.
- Off-host backups were declined by the owner on 15 December 2026. Snapshots and keys share one Droplet; don't propose this again unless asked.
- [ ] Inspect memory, disk and error rates before adding heavy jobs.
- [ ] Before a second trip, scope membership, roles, profiles, invites, sessions, writes, ideas, histories, reactions, notifications and exports by trip. Test cross-trip ID substitution. Add reusable defaults with per-trip overrides, explicit clearing and consent for constraint visibility.

### 4. Travel mode, decisions and interoperability

- [x] Today view in local time with the next stop and when to leave.
- [ ] Meeting points, subgroup plans, duration, fixed windows and travel buffers. Show timing conflicts, route and cost differences before applying alternatives. Allow manual delays without silently moving protected stops.
- [x] Opt-in offline reads.
- [ ] Later queue typed operations in IndexedDB by account and trip, use stable submission IDs, recheck permissions and revisions on reconnect, surface conflicts and purge on logout. Keep the application shell updateable. Never cache sensitive responses indiscriminately or bulk-download public OSM tiles.
- [ ] Give suggestion authors collaborator controls, deadlines, optional polls with explicit choices, and preserved decision tallies. Add quiet hours, event preferences, more specific activity links, delivery diagnostics and a feed retention policy.
- [ ] Complete AI_INTEROP.md trials with real phones and ordinary chatbots. Public context must exclude private member data. Add a validated v2 preview, operation-level diffs, authentication continuity, stale handling and receipts. Opening a link must never write. Keep paste as fallback.
- [ ] Decide whether to promote /preview/ and how to publish a reviewed public projection. Preserve existing links, manifest identity, passkey origin and private data boundaries. Review duplicate raw publication before cutover.

## Sharing work without collisions

For the next cycle one assistant can own wallet API and migration tests while another runs device QA and documents issues. Agree on the contract before splitting UI and backend. Never assign simultaneous schema increments, edits to the same monolithic source file, or independent builds of site/preview/ against different main revisions. Rebase and rebuild after a competing merge. One release operator handles production at a time. Codex and Claude Code have standing approval to merge their own tested audit PRs. Other assistants follow AGENTS.md and the owner’s explicit directions.

At handoff leave the branch, PR, schema number, tested commit, deployed revision, checks, unverified cases, rollback and next task in notes/. Leave credentials out. Read SETUP.md before touching the Droplet.
