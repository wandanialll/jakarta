# Wallet contract and reference ledger
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner chose to start the wallet while the Droplet is unreachable. First step per implementation.md: agree the ledger and API contract before UI or storage.
## Changed (files)
- docs/wallet-contract.md: money rules, entry types, privacy, retries and offline, proposed schema 5 and API, six questions for the owner.
- backend/ledger.py: pure reference arithmetic. parse/fmt (MYR sen, IDR rupiah), allocate (largest remainder, ties by stable ID), equal, weighted and itemised splits with tax and service, Expense and Repayment validation, Ledger with idempotent submissions, revision-checked edits and voids, participant-only reads, per-viewer summary, spending in MYR at each entry's own rate, group balances and settle-up filtered to the viewer.
- backend/test_ledger.py: 22 tests including the acceptance fixture (A owed RM 56.67), rupiah, later rate, multiple payers, retries, edits, voids, offline replay, outsider/owner sees nothing, entries the viewer can't see still counted in settle-up.
- SETUP.md checklist runs the unit tests; implementation.md, changelog.
## Findings
A sample day run showed that settle-up computed from one viewer's visible entries is wrong when two others share something privately. Balances are now computed over the group and filtered per viewer; this reveals roughly where the counterparty stands (owner question 6).
## Open questions
Owner answers to the six questions in docs/wallet-contract.md. Then: schema 5 migration and API (needs the Droplet deploy path), TypeScript mirror of the rounding for the UI, wallet UI in the design system.
