# Passkey registration follow-up

## Discussed
A mobile user reported a load failure while creating a passkey. The exact cause is unconfirmed.

## Changed
prototype/members.tsx verifies invitations before a direct passkey tap. Updated backend/smoke.py, site/preview/, docs/changelog.md and CONTEXT.md. No schema changes.

## Open questions
Confirm enrollment on a physical iPhone. Revert the UI and bundle together if needed.
