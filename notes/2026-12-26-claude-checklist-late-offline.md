# Checklist, running late and offline wallet (Claude Code, 26 Dec 2026)

The owner asked for new features and left the choice to Claude. These three were picked for the two weeks before the trip. "Leave by" was already on Today, so it was skipped.

- **Offline wallet.** A wallet write that fails for lack of signal is kept in `localStorage` (`jakarta:wallet-queue`) with its submission ID. It is sent when the wallet loads again, on `online` and on the 12-second poll. The server ignores a repeat of the same submission, so sending twice records once. A refusal (for example, the entry changed meanwhile) drops the item and shows a message. Signing out clears the queue.
- **Running late.** `shift()` in stops.ts moves every upcoming stop, up to the next protected one, and refuses if that would overlap it or run past midnight. Today shows the buttons to editors only; the change saves as a normal revision ("Running 30 min late").
- **Checklist.** Schema 8 adds `todos`, seeded once from todo.md. The API is in api.py and the UI is checklist.tsx, shown on Home before the trip. Guests see a sample.

Checked locally with a test member: the checklist API (tick, assign, add, removal refused for a non-creator, 401 without a session); an offline entry queued and then sent once; Running late moving the museum and later stops 30 minutes on a faked 9 January clock. Tests: 24 app tests and 35 server tests pass. Not yet checked on a real phone.
