# Activity, places and Home Screen updates

## Discussed
Make planning changes visible, allow voting after publication, offer optional Google lookup and avoid reinstalling the PWA for updates. The Maps project is temporarily shared.

## Changed
backend/api.py, backend/requirements.txt and backend/smoke.py add schema 4, activity, reactions and push. prototype/ and site/preview/ add the installed app manifest, icons, worker, upgrade detection, place linking, activity feed and voting. Updated ARCHITECTURE.md, SECURITY.md, decisions.md, docs/changelog.md and CONTEXT.md.

## Open questions
Validate delivery and updates on a physical iPhone and check Google project restrictions and quota. Automated tests mock the provider boundaries.
