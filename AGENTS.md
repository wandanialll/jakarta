# Instructions for any AI assistant working on this repo

This repo is the single source of truth for a Jakarta trip (Fri 8 – Mon 11 Jan 2027, from Kuala Lumpur).
It is shared across several LLMs (Claude, ChatGPT, Gemini, Copilot, …) and future integrations.
Whatever chat you are in, read here first and write back here before you finish.

## Start of every session

1. Read `README.md`, then `todo.md` and `decisions.md`.
2. Skim the latest 2–3 files in `notes/` to see what other sessions discussed.
3. Open `plan/*.md` or `data/trip.yaml` only for the part you need.

## Where things live

| Path | What | Who reads it |
| --- | --- | --- |
| `plan/overview.md` | Flights, stay, entry rules, day summary | People |
| `plan/itinerary.md` | Day-by-day stops with times, transport, Maps links | People |
| `plan/money.md` | Budget and cash | People |
| `plan/getting-around.md` | Apps, cards, transit | People |
| `plan/sources.md` | Links behind the facts | People |
| `todo.md` | Open tasks as `- [ ]` checkboxes | People + tools |
| `decisions.md` | Decision log, newest first | People + tools |
| `notes/` | One summary per chat session | LLMs |
| `data/trip.yaml` | Machine-readable trip data (schema below) | Integrations |

## Orchestrator and branches

The orchestrator (Claude Code) is responsible for this whole repo. It:
- reviews every pull request from other assistants and integrations,
- keeps `plan/`, `data/trip.yaml`, `todo.md` and `decisions.md` consistent with each other,
- resolves conflicts between assistants: the user's latest stated wish wins, recorded in `decisions.md`,
- applies edits handed over by assistants that can't push.

Branches:
- `main`: the published plan. Integrations and web chats read from here. Only the user merges into it.
- `claude/vigilant-hopper-u6780z`: the orchestrator's working branch.
- Every other assistant: your own branch `<assistant>/<topic>` (e.g. `chatgpt/bogor-food`) and a PR into `main`. Leave it for the orchestrator to review before the user merges.

## Rules when you change something

- Change the Markdown in `plan/` AND the matching fields in `data/trip.yaml` in the same commit. They must never disagree.
- A settled choice → add a row to `decisions.md` (date, decision, why, source chat).
- A task done → tick it in `todo.md`; a new task → add it there.
- Facts you looked up → link the source in `plan/sources.md`. Mark unchecked figures "approx".
- Don't delete alternatives the user hasn't rejected; move them under an "Alternatives" heading.
- Times are local Jakarta time (UTC+7, one hour behind KL). Money: IDR first, MYR in brackets.
- Never commit passport numbers, booking references, phone numbers of travellers or payment details.

## End of every session

Write `notes/YYYY-MM-DD-<assistant>-<topic>.md` (e.g. `notes/2026-12-14-chatgpt-bogor-food.md`):

```markdown
# <topic>
- Assistant: <name/model>  ·  Date: YYYY-MM-DD
## Discussed
## Changed (files)
## Open questions
```

Commit message: `<area>: <what changed> (via <assistant>)`, e.g. `itinerary: swap Bogor for Bandung (via gemini)`.

If you can't write to GitHub, give the user the note and the file edits to paste in.

## `data/trip.yaml` schema (v1)

- `trip`: name, start, end (ISO dates), currencies, timezone, travellers
- `flights[]`: direction, from, to (IATA), date, depart, arrive (local HH:MM)
- `stay`: name, maps, check_in, check_out
- `budget`: per-person ranges `[low, high]`
- `days[]`: title, date, `stops[]` of time, name, maps?, transport?, notes?

Add fields freely; bump `schema_version` only when renaming or removing one.
