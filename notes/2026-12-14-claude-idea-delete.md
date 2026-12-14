# Delete ideas
- Assistant: Claude Code  ·  Date: 2026-12-14
## Discussed
Owner: there is no way to delete an idea. Chosen: the author and the trip owner can delete; deleting removes the idea, its comments, votes and proposal row; itinerary days and revision history are untouched; activity lines stay (activity.idea has no foreign key, so "View ideas" just opens the list).
## Changed (files)
- backend/api.py: POST /api/ideas/{id}/delete (404 if gone, 403 unless author or owner, records "Deleted an idea"); ideas rows carry `mine`; /api/health returns `features: ["idea-delete"]`. No schema change (still 4), no new dependencies.
- prototype/main.tsx, members.tsx: trash button with a native confirm on cards the viewer may delete; shown only when /api/health lists idea-delete, so the static release is safe before the API is deployed. Guests delete sample ideas locally.
- backend/smoke.py: permissions, replay 404, anonymous 401, days and history unchanged after deleting an applied idea, UI delete, activity event; resets the shared-IP write limiter after the block.
## Release
Merging publishes only the static UI. The API needs the authorized operator (owner, DigitalOcean Web Console): back up, copy, replace /opt/jakarta-api/api.py with the reviewed file verified by SHA-256, restart jakarta-api, check /api/health shows idea-delete. Rollback: restore api.py.before-delete and restart; no schema change to undo.
## Checks
preview:publish and smoke pass. API not yet deployed at time of writing.
