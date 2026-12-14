# Add idea in one sheet
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner didn't understand how adding an idea works. The page asked for a paste, a preview and then a second form.
## Changed (files)
- prototype/ideas.tsx (IdeaSheet), main.tsx, shared.tsx: New idea sheet with two fields; the Add page is gone.
- prototype/interpret.ts: the pasted first line becomes the title and is no longer repeated in the details.
- backend/smoke.py: shares an idea through the sheet, including a paste. No API change.
## Places
The owner asked for an Idea or Place toggle, then for places without a day or time. Place uses the same place field as Add stop. Editors choose Add to plan on the card (PlanSheet and StopForm in shared.tsx). Schema 7 adds ideas.place; see ARCHITECTURE.md. Release the API before merging the UI.
## Checks
Unit tests, preview:publish and smoke pass. Screens checked at 390 px and 320 px. Not checked on a physical iPhone.
