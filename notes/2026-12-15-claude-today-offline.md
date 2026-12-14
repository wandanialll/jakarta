# Today and offline reading
- Assistant: Claude Code  ·  Date: 2026-12-15
## Discussed
Owner: no extra backup outside the server; build Today with offline reading.
## Decided
- Home turns into Today on 8-11 January, Jakarta time. No sixth tab.
- Offline copy is opt-in per device, following SECURITY.md, and read only.
- "Leave by" is left out where a travel note may describe the way onward: the seeded mornings use it that way until the first stop without a note (for example the Bogor train).
## Changed (files)
- prototype/clock.ts (tested), today.tsx, offline.ts, public/sw.js, main.tsx, shared.tsx, members.tsx, style.css
- backend/smoke.py stops and restarts its server to test this for real. No API or schema change.
## Checked
Chrome and WebKit: open and reload with the server off, return to live, sign-out and revoked session delete the copy. 390 and 320 px, light and dark.
## Not confirmed
A real iPhone in airplane mode, from the Home Screen icon.
## Next
Lost-phone recovery (needs a server release).
