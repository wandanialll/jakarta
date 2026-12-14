# Stops one at a time, and member removal
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner found adding a stop confusing and approved a bottom sheet that saves at once, dropping the whole-day draft. Owner also asked for member removal.
## Changed (files)
- prototype/stops.ts (tests in stops.test.mjs): one-stop add, edit, remove; undo; clash detection; automatic history reason.
- prototype/shared.tsx, main.tsx, place.tsx, style.css: stop sheet, suggestion review, history, Members with Editor switch and Remove, saved bar.
- prototype/wallet.tsx: members always use the shared wallet; it refreshes while open; removed people are left out of new splits.
- backend/api.py: schema 6 (members.removed), POST /api/members/remove, proposals re-applied to the latest day (test_rebase.py). migrate() now closes the database when it refuses a schema.
## Release
Merging publishes the static UI, which works on the schema 5 API: Remove stays hidden, and suggestions still retire on any edit until the API is released. The API needs the operator procedure in SETUP.md and the schema 6 notes in ARCHITECTURE.md.
## Checks
Unit tests (29 Python, 15 Node), preview:publish and smoke pass on Windows with Chrome, including simultaneous edits, same-stop conflict, undo, protected stops and removal. Screens checked at 390 px in light and dark. Not checked on a physical iPhone.
