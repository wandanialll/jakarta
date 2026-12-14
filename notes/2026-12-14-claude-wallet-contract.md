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

## Follow-up: contract agreed, API built
- Owner: all six answers as proposed (decisions.md).
- ledger.py now also refuses rupiah expenses without a rate, labels over 80 characters, and expenses the recorder isn't part of.
- backend/api.py: schema 5 (wallet_entries, wallet_submissions), GET /api/wallet (people, visible entries, own summary, settle-up involving me, spending in MYR) and POST /api/wallet (add, edit, void with submission ID and base revision); health feature `wallet`. Writes create no activity.
- backend/test_migrate.py: schema 4 database with data upgrades to 5, unchanged on restart, unknown schema refused.
- smoke: owner can't see a member's personal entry, retries, reused submission, unbalanced and unknown-person entries, repayment, stale edit, non-recorder void, signed-out 401, nothing in activity.
- ARCHITECTURE.md "Schema 5: wallet" records the migration and rollback.
- Not deployed. The pending release is api.py + ledger.py (idea delete and wallet together); see the deploy kit when Droplet access is back.

## Follow-up: wallet page
- prototype/ledger.ts mirrors backend/ledger.py (parse, fmt, allocate, half-even rate conversion, settle, local book); ledger.test.mjs checks the same numbers, including the acceptance fixture and exact halves.
- prototype/wallet.tsx: useWallet (shared mode when /api/health lists wallet, else a labelled sample on the local engine), WalletPage (position pills, spending vs budget, settle-up with Mark paid, add expense with equal / just me / custom split and an editable rupiah rate saved per entry, entries with void for the recorder). Retries reuse the same submission and entry IDs until a write succeeds. Home's budget card uses wallet spending.
- DESIGN_SYSTEM.md: pill, notice, wallet money colours, verified line, button wrapping.
- Smoke adds a UI round trip (owner adds a Rp 50.001 taxi, member sees "You owe", marks paid, rupiah settled).
- Screens checked: guest 390 light; member (mocked API) 390 light, 320 dark, 1280 light; no overflow.
- Not in the form yet: multiple payers, itemised bills, editing (void and re-add instead), cash exchange records.
