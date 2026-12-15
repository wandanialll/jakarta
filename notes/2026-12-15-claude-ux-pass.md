# UX pass
- Assistant: Claude Code (Opus 5.5)  ·  Date: 2026-12-15
## Discussed
- Owner asked for a full review of the design system and flows, with freedom to move pages. Findings in docs/ux-review-2026-12-15.md.
## Changed (files)
- prototype/main.tsx: Explore folded into Itinerary (Map/List), four tabs; Profile order; guest avatar icon; theme remembered; What if? 24-hour; Components link only on Profile.
- prototype/wallet.tsx: Add expense in a sheet; page order balance, add, settle up, recent, spending.
- prototype/members.tsx: signed-out Profile leads with Sign in; phone sign-in secondary.
- prototype/activity.tsx: Check for updates only on Profile.
- prototype/style.css, DESIGN_SYSTEM.md, decisions.md, docs/changelog.md, backend/smoke.py.
- Checked as a guest at 375 px and 1280 px. Not signed in, not on a real phone; smoke test updated but not run.
## Open questions
- Rename Ideas and suggestions as one "Suggestions" with a pending count on Itinerary?
- Browser Back between tabs.
