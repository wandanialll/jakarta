# Server release: schema 5

14 December 2026, 15:08 UTC · Claude Code, run over SSH from the owner's laptop with the owner's approval

## Deployed

`api.py` and `ledger.py` from main 1300306, replacing the API from d2ddd81. No dependency, seed or backup script changes. `/api/health` now returns schema 5 with `idea-delete` and `wallet`.

| File | SHA-256 |
| --- | --- |
| api.py | 0376e7108aea63733344b3b413a8923e65d61b2b984ccaba1dce8e2f1636637c |
| ledger.py | 15e4316ab5c87e69f2ca4c0c3ddecb90b73b90907aba3353c3cb69150b2020cc |

## Checks

- Fresh encrypted backup, restored to a throwaway copy: integrity and foreign keys passed.
- Migration rehearsed on that copy as the service user, twice. The copy was deleted afterwards.
- Live: every schema 4 table had the same row count and content hash before and after. Only the two empty wallet tables were added.
- Service active, no restarts or warnings. Plan, ideas, wallet and activity return 401 when signed out.

## Rollback

Root-only copies are in /root/jakarta-private-backups on the Droplet: the schema 4 API and encrypted snapshots from before and after the upgrade. Follow "Schema 5: wallet" in ARCHITECTURE.md. Wallet entries recorded since the release would exist only in the archive.

## Not checked yet

- The shared wallet and idea delete on a signed-in phone.
- Backups and their key are still only on the Droplet. Off-host protection is open.
