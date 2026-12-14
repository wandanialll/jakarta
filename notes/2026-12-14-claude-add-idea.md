# Add idea in one sheet
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner didn't understand how adding an idea works. The page asked for a paste, a preview and then a second form.
## Changed (files)
- prototype/ideas.tsx (IdeaSheet), main.tsx, shared.tsx: New idea sheet with two fields; the Add page is gone.
- prototype/interpret.ts: the pasted first line becomes the title and is no longer repeated in the details.
- backend/smoke.py: shares an idea through the sheet, including a paste. No API change.
## Open
There is no direct way from an idea to a stop yet; an editor re-types it with Add stop.
## Checks
Unit tests, preview:publish and smoke pass. Screens checked at 390 px and 320 px. Not checked on a physical iPhone.
