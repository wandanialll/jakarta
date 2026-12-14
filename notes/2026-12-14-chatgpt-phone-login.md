# Phone sign-in

## Discussed
Use a phone passkey to approve a laptop session by QR or six-digit code.

## Changed
backend/api.py and backend/smoke.py add schema 2, approvals, device sessions and tests. prototype/ and site/preview/ add the sign-in and Trusted devices UI. Updated SECURITY.md, ARCHITECTURE.md, decisions.md, docs/changelog.md and CONTEXT.md.

## Open questions
Check the camera handoff on physical devices. Account recovery remains separate.
