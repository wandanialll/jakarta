# Server release: schema 6

14 December 2026, 15:30 UTC · Claude Code, run over SSH with the owner's approval

## Deployed
`api.py` from main fe9326e, SHA-256 9eea4fe7452aae04643c5bf5453630458026911f3b9f4caa6aafc080a182d942. ledger.py, backup.py, dependencies and seed unchanged. `/api/health` returns schema 6 with `member-remove`. Down for about a second.

## Checks
- Encrypted backup restored to a throwaway copy. Upgrade run twice and rollback run once on it as the service user; rollback returned identical data. The copy was deleted.
- Live: every table had the same row count and content hash before and after, apart from the new members.removed column.
- Service active, no restarts or warnings. Plan, ideas, wallet, activity and members/remove return 401 when signed out.

## Rollback
Root-only copies are in /root/jakarta-private-backups: the schema 5 API and snapshots from before and after. Follow "Schema 6: member removal" in ARCHITECTURE.md.

## Not checked yet
- Removing a member on the live app; the owner does this.
- Backups and their key are still only on the Droplet.
