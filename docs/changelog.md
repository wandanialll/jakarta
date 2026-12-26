# Changelog

Newest first. Every change to the repo, with the pull request it came in and any mistakes made along the way.

| Date | Change | PR | By |
| --- | --- | --- | --- |
| 2026-12-26 | Offline wallet queue (entries without signal wait on the phone, sent once with the same submission ID); Running late on Today for editors (+15/+30/+60 min, protected stops stay); shared checklist on Home before the trip (schema 8, /api/todos, seeded from todo.md). Tests: test_todos.py, shift test, test_migrate updated | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-26 | Installed iPhone app: content kept below the status bar and the strip covered with the page colour, fixing the blurry top while scrolling | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-18 | Plan in the database: GET /api/public/plan (stops only, no members, reasons or reactions); `api.py plan show/save` for server-side edits through a shared save_day with the app's checks; public page and guest preview read the live plan with the repo copy as fallback; AGENTS.md and trip-planner updated; test_plan_db.py | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-18 | No bikes: Friday and Sunday rides now GrabCar only (Sunday notes the Car Free Day detour and the walk); Istiqlal is a visit, no tour; bike hire removed from Bogor; decision logged; trip-planner told | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-17 | Plan review against current sources (docs/research/2026-12-17-plan-review.md): Monas tower note warns of the cleaning closure since Sep 2026; check notes updated for Monas, Istiqlal, mangrove park, Bogor gardens; checks.md review section; sources and todo added. No stops moved | claude/intelligent-faraday-04z8xy | Claude Code (trip-planner) |
| 2026-12-17 | Added .claude/agents/trip-planner.md: a Claude Code subagent for the trip plan (itinerary, fact checks, budget, todo), following AGENTS.md; it leaves edits uncommitted for review | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | Group list API deployed to the Droplet over direct SSH from the owner's computer (backup taken first, health and integrity checked). SETUP.md now says SSH works from there; the Web Console is a fallback | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | Group list: Home shows who is going (name, initials, Trip owner / Editor / Member, "you"), with Manage for the owner. /api/plan gains `group` for every member, names and roles only; budgets, diet and constraints stay private. No schema change; appears for members once api.py is deployed. Guests see the four sample names. test_group.py added | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | Sizes and spacing: fields exactly 44 px (were 45, font shorthand reset the line height); two button heights, 44 and 36 (Home banner 38 and section-header buttons 36/44 mixed before); 28 px between sections; title rows no longer touch the list below; button groups wrap with even gaps; Check for updates aligned; footer separated by a hairline; wallet form legends match labels, help text spaced, Add expense fills the sheet | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | UX pass (docs/ux-review-2026-12-15.md): Explore tab folded into Itinerary as a Map/List switch (four tabs); Wallet leads with your balance and an Add expense button that opens a sheet, then settle-up, recent, spending; Profile puts sign-in first when signed out and your details first when signed in, account and devices last; guest avatar is a person icon; theme choice is remembered; Check for updates and Components moved to Profile; What if? shows 24-hour times. Smoke test follows the moved controls | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | Wallet: Several people can pay one expense; new splits Shares (weights, e.g. 2:1:1) and Items (each item to its people, tax and service in proportion). Browser ledger gains splitItems with a parity test against the server's numbers. App only; the live API already accepted these | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | AGENTS.md and docs/how-it-works.md name claude/intelligent-faraday-04z8xy as the orchestrator branch; wallet contract storage section no longer says "not built" | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | implementation.md: wallet marked shipped (it still read as waiting on owner answers); open wallet extensions listed | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | During the trip Home opens on today: next stop, when to leave, Google Maps, then the rest of the day. "Keep plan on this device" opens the app and plan without signal (read only, deleted on sign-out). No server change | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-15 | Dropped the off-host backup from the plan | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Fix the app sliding sideways after typing on iPhone: fields used 15 px text, which makes iOS zoom in and stay zoomed. Now 16 px, with a smoke check | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Server release: api.py with ideas.place deployed before its UI, schema 6 to 7. Upgrade and rollback rehearsed on a copy first; existing data unchanged | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | A place shared in Ideas needs no day or time. Editors give it both with Add to plan on its card, which then shows the day it is planned for (schema 7) | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | New idea sheet has an Idea or Place toggle. Place uses the Add stop form plus a day, goes to a vote, and an editor adds it to the plan with one tap | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Add idea: the Smart Paste page with its separate preview and form is now one New idea sheet with two fields. Pasted text, trial links and JSON still fill it in | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Server release: api.py from main fe9326e deployed, schema 5 to 6. Member removal and longer-lived suggestions are live. Backup, upgrade and rollback rehearsed on a copy first; existing data unchanged | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Ideas page: one card per idea, comments as smaller nested bubbles (newest two, then Show all), full-day list of a suggested change folded, shorter labels | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Stops: add, edit, remove or suggest one stop in a bottom sheet, saved at once with Undo; whole-day drafts, arrows and typed reasons removed. Suggestions now survive edits to other stops. Owner can remove a member (schema 6, API release pending). Members never see the sample wallet while the app loads, and the open wallet refreshes itself. Found along the way: suggestions used to vanish on any edit to their day | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Server release: api.py and ledger.py from main 1300306 deployed, schema 4 to 5. Shared wallet and idea delete are live. Backup, restore test and migration rehearsal done first; existing tables unchanged | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Fix list rows after the first being indented 8 px: a Profile button-spacing rule also matched row buttons. Smoke test now checks rows share one left edge | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Design system "Graphite + pastel, lean": new tokens (light and dark), sans-only type, flat buttons and fields, unboxed hairline lists, segmented day control in day colours, lilac active tab, 24-hour times, Home sections (Days, Budget, Ideas), wallet balance cards and shorter copy; DESIGN_SYSTEM.md rewritten. Fixes during the work: the `font: … inherit` shorthand is invalid and dropped button weights; field borders raised to 3:1 contrast | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Wallet page: your position per currency, settle-up with Mark paid, add expense (equal, just me, custom; editable rupiah rate), entries with void; shared once the API is deployed, labelled sample until then; browser mirror of the ledger with parity tests; design system patterns | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Wallet API: schema 5 (wallet_entries, wallet_submissions), GET and POST /api/wallet on the reference ledger, health feature `wallet`, upgrade test from schema 4 | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Wallet contract draft and tested reference ledger (integer minor units, stable remainders, rate snapshots, idempotent submissions, revisions, voids, participant-only reads, group settle-up filtered per viewer) | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Delete ideas (author or owner) via POST /api/ideas/{id}/delete; /api/health lists features so the UI shows Delete only once the API is deployed | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Fix the Ideas page layout: header no longer crushes on phones, status pills (lilac open, mint applied), grouped actions, comments section, buttons never break mid-word | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Replace the exact-place chip with a quiet "Location verified on Google" line and Remove | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Remove Show Google listing and the auto card after picking; the exact-place chip opens Google Maps | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Remove the itinerary row previews added in #16 (source and bundle reverted together) | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Compact Google preview under linked stops in the itinerary, loaded near the screen, members only | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Merge the stop name and Google search into one place field; remove "Maps linked" from stop rows; Google card in the stop sheet only on request | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Claude Code may merge its own tested PRs | #13 | Claude Code |
| 2026-12-14 | Google Places lookup adapted from Mana: search on submit, failure diagnosis, pastel-styled Google cards, catalogue states; smoke test accepts a Chromium path | claude/intelligent-faraday-04z8xy | Claude Code |
| 2026-12-14 | Add Claude and Codex handoff, local API launcher, release guide and JSON manifest URL | chatgpt/setup | ChatGPT |
| 2026-12-14 | Add activity, opt-in Web Push, saved-stop voting, Google Places lookup and Home Screen updates | chatgpt/activity | ChatGPT |
| 2026-12-14 | Add versioned days, alternatives, editor permissions, comparisons and restore | chatgpt/shared-days | ChatGPT |
| 2026-12-14 | Add QR and six-digit sign-in with remote session revocation | chatgpt/phone-login | ChatGPT |
| 2026-12-14 | Separate invitation verification from passkey creation and identify failed steps | chatgpt/passkey-retry | ChatGPT |
| 2026-12-14 | Add passkeys, private profiles, shared ideas and encrypted local snapshots to the Droplet preview | chatgpt/member-access | ChatGPT |
| 2026-12-14 | Package the standalone preview and component catalogue under site/preview/ | #6 | ChatGPT |
| 2026-12-14 | Add application specifications and an isolated interactive prototype | chatgpt/jakarta-foundation | ChatGPT |
| 2026-12-14 | Document automatic deployment to jakarta.wandanial.com and HTTPS checks | chatgpt/jakarta-deployment | ChatGPT |
| 2026-12-13 | Applied at the owner's request: Monas tower moved to 7 pm with Saturday afternoon reordered; Bogor train boards at Gondangdia; budget RM375–565 from checked costs; Whoosh fare updated | #3 | Claude Code |
| 2026-12-13 | Full documentation in the site: every Markdown file rendered as a page, raw files published, verification status on each stop, research log, this changelog, how-it-works guide, `llms.txt` | #3 | Claude Code |
| 2026-12-13 | Itinerary verified against 2026 sources (`plan/checks.md`); Cathedral, Monas, Kebon Sirih, Car Free Day and exchange-rate fixes | #3 | Claude Code |
| 2026-12-13 | Site readable by AI link readers (plan pre-rendered in the page); pre-filled handoff issue links; sharing guide | #2 | Claude Code |
| 2026-12-13 | Static itinerary site on GitHub Pages | #1 | Claude Code |
| 2026-12-13 | Handoff flow for chat assistants: `PROMPT.md`, `CONTEXT.md`, issue form, rebuild workflow | #1 | Claude Code |
| 2026-12-13 | Branch rules; Claude Code made orchestrator for the repo | #1 | Claude Code |
| 2026-12-13 | Repo restructured: `plan/`, `todo.md`, `decisions.md`, `notes/`, `data/trip.yaml`, `AGENTS.md` and pointer files | #1 | Claude Code |
| 2026-12-13 | Plan imported unchanged from the "Jakarta trip plan" doc made in a claude.ai chat | commit `3b65b20` | Claude Code |

## Mistakes and fixes

| Date | What went wrong | Effect | Fix |
| --- | --- | --- | --- |
| 2026-12-13 | When splitting the doc, the "Money" heading was treated as a day because it starts with "Mon" | A fifth "day" with no date in `trip.yaml` (shown as "Invalid Date" on the site) and a duplicate Money section in the itinerary | Removed before the site went live (PR #1) |
| 2026-12-13 | The Pages deploy failed three times | Site not live for about 30 minutes | Cause: the `github-pages` environment only allowed the old default branch. Owner added `main` |
| 2026-12-13 | Running the site build locally filled the template, and the filled page was committed | Would have stopped later builds from refreshing the page | Caught before merge; template restored; the script now refuses to fill an already-filled page |
| 2026-12-13 | A batch edit stopped partway because the data file's wording differed from the Markdown | Plan and data briefly out of step on one branch | Re-applied each edit with a check that the text exists; both now match |
| 2026-12-13 | Two assumptions made during setup: trip year 2027, 4 travellers | Unconfirmed | Listed in `notes/2026-12-13-claude-repo-setup.md`; still to confirm |

## 2026-12-14 — Static AI trial

- Added local contribution review and URL-fragment protocol, updated public AI instructions. No changes to trip data; no shared write service yet.
