# Ideas page layout
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner: the Ideas page UI is broken. Screenshots of the member view (mocked API) at 390 px showed the header squeezed into one row ("Id/ea/s", "Refres/h", "Ad/d ide/a"), "Po/st" in every comment form, and cards without hierarchy.
## Changed (files)
- prototype/main.tsx: title and Add idea on one row; the vote note and an icon Refresh button below. Each card: author and a status pill (lilac Open alternative, mint Applied, outlined otherwise, always with an icon and text), title, details only when present, vote and Review day in one tool row, comments section with a count, stacked author and body, and the comment form.
- prototype/style.css: buttons wrap only between words (global), .pill, .ideaMeta, .comments, .ideasNote. Existing tokens only.
- backend/smoke.py: exact match for the Comment field (the new Comments section shares the word).
## Checks
preview:publish and smoke pass. Member view mocked at 390 light, 320 dark, 1280 light; guest view at the same widths; no horizontal overflow.
## Open questions
Deleting ideas (author or owner; deletes comments, votes and open proposals, keeps itinerary history) needs an API release on the Droplet. See the next note.
