# Wallet splits in the app
- Assistant: Claude Code (Opus 5.5)  ·  Date: 2026-12-15
## Discussed
- Audit: docs, live server (schema 7, main revision) and plan files agree. Stale wallet-contract heading and branch name fixed (PR #38).
- Added the remaining wallet splits to the add-expense form. The server already validated any balanced payers and shares, so no API release is needed.
## Changed (files)
- prototype/wallet.tsx: "Several people" payer option with per-person amounts; splits Equally, Just me, Shares (stepper weights), Amounts (was Custom), Items (items with people chips, plus tax, service and fees).
- prototype/ledger.ts, ledger.test.mjs: splitItems mirroring backend split_items; parity test on the nasi padang example.
- prototype/style.css, DESIGN_SYSTEM.md: chips and stepper.
- implementation.md, docs/changelog.md, .claude/launch.json (dev server for previews).
- Checked in a 375 px browser (sample wallet): itemised bill with tax, two payers, shares stepper, no sideways scroll. Not on a real phone.
## Open questions
- Money-changer entries and the offline wallet queue remain.
- Backend tests that need webauthn could not run locally (package not installed for Python 3.11).
