# Group list
- Assistant: Claude Code (Opus 5.5)  ·  Date: 2026-12-15
## Discussed
- Owner noticed there was no way to see who is going. Only the owner saw a Members list (in Profile, without themselves).
## Changed (files)
- backend/api.py: `group(c, u)` and `group` on GET /api/plan for every member: id, name, avatar, role (owner/editor/member), me. No schema change.
- backend/test_group.py: names and roles only, removed members left out, owner first.
- prototype/group.tsx, main.tsx, shared.tsx, style.css: Group section on Home with Manage (owner); banner counts real people.
- DESIGN_SYSTEM.md, decisions.md, docs/changelog.md.
- Backend tests (ledger, migrate, rebase, group) pass in a Python 3.11 venv with requirements.txt. Checked as a guest at 375 px.
## Open questions
- api.py must be deployed to the Droplet before members see the list.
