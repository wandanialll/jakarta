# Sideways scrolling on iPhone
- Assistant: Claude Code  ·  Date: 2026-12-15
## Discussed
Owner: the app becomes scrollable horizontally after certain actions.
## Found
No screen is wider than the phone: checked every page and sheet at 390 and 320 px in Chrome and WebKit with long names and links. Every field used 15 px text, and iOS zooms the page when a field under 16 px is focused, which leaves it able to slide sideways.
## Changed (files)
- prototype/style.css: all fields use 16 px text. Pinch zoom stays available.
- backend/smoke.py: checks page width and field text size on Profile, Ideas, Add to plan and Wallet.
## Not confirmed
The zoom itself can't be reproduced off-device. The owner needs to confirm on the iPhone.
