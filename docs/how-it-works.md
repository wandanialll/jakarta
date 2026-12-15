# How this repo works

**Static AI trial:** The public chatbot contribution flow now uses the [trial review page](ai-trial.md), not GitHub issues. The GitHub handoff workflow below is retained as a legacy maintainer process. Trial proposals are local only.

This repo is the single shared trip plan for people and AI assistants. Everything is plain text in Git, so every change is visible, attributed and reversible. The website is generated from the same files.

## Where the plan lives

| Layer | Files | Purpose |
| --- | --- | --- |
| Plan (people) | `plan/*.md` | Itinerary, overview, money, transport, checks, sources |
| Data (tools) | `data/trip.yaml` | Same plan in structured form: flights, stay, exchange rate, budget, days and stops |
| Tracking | `todo.md`, `decisions.md`, `notes/` | Open tasks, settled decisions, one summary per assistant session |
| Documentation | `docs/` | This guide, research logs, changelog |
| Rules | `AGENTS.md`, `PROMPT.md` | Instructions for coding assistants and for chat assistants |
| Generated | `CONTEXT.md`, the website | Built automatically; never edited by hand |

`plan/*.md` and `data/trip.yaml` must always agree. Any change to one is made to the other in the same commit.

## Who does what

| Role | Who | Can |
| --- | --- | --- |
| Owner | The repo owner | Merge to `main`, change settings, decide |
| Orchestrator | Claude Code, on branch `claude/intelligent-faraday-04z8xy` | Review all proposals, keep files consistent, apply handoffs, open pull requests |
| Coding assistants | Codex, Gemini CLI, Copilot, Cursor, other Claude Code sessions | Read `AGENTS.md`; work on a branch `<assistant>/<topic>`; open a pull request into `main` |
| Chat assistants | ChatGPT, Gemini, Claude.ai, any app that reads links | Read the site or `CONTEXT.md`; produce a HANDOFF block or a pre-filled issue link |
| Friends | Anyone with the site link | Read; suggest changes through their assistant and a GitHub issue |

Only the owner merges to `main`. Branch protection for `main` is recommended but not yet set.

## How a change flows

```
Chat assistant ──HANDOFF──► GitHub issue (label: handoff)
Coding assistant ──branch──► pull request
                                  │
                     orchestrator reviews and applies
                                  │
                         pull request into main
                                  │
                         owner merges
                                  │
            GitHub Actions rebuild CONTEXT.md and the website
```

1. **Chat assistant**: reads https://wandanialll.github.io/jakarta/ or `CONTEXT.md`; at the end the user types "handoff"; the assistant returns a HANDOFF block and a pre-filled issue link (format in `PROMPT.md`).
2. **Issue**: the user submits it. Issues need a free GitHub account.
3. **Orchestrator**: edits the plan and data, logs decisions, writes a note in `notes/`, opens a pull request that closes the issue. Asks in the issue when something is unclear or conflicts with an earlier decision; the user's latest stated wish wins.
4. **Owner**: reviews and merges.
5. **Actions**: rebuild `CONTEXT.md` and redeploy the site.

The orchestrator runs only when a Claude Code session is open. It doesn't watch issues by itself.

## Builds

| Workflow | Trigger | Does |
| --- | --- | --- |
| `.github/workflows/context.yml` | Push to `main` | Runs `scripts/build_context.py`, commits `CONTEXT.md` if changed |
| `.github/workflows/pages.yml` | Push to `main`, or run by hand | Runs `scripts/build_site.py`, deploys `site/` to GitHub Pages |

`scripts/build_site.py`:

- writes `site/data.json` from `data/trip.yaml` and `todo.md` (used by the interactive itinerary);
- pre-renders the itinerary as plain HTML into `site/index.html`, so readers without JavaScript, including AI link readers, see it;
- renders every Markdown file in the repo to a page under `site/docs/`, with a contents page;
- copies the raw source files to `site/raw/`, unchanged;
- writes `site/llms.txt`, a starting point for AI assistants.

Pages settings: Source is "GitHub Actions"; the `github-pages` environment allows deploys from `main`.

Run locally (needs Python with `pyyaml` and `markdown`): `python3 scripts/build_site.py`, then serve `site/`. The script refuses to run twice on the same checkout because it fills a marker in `site/index.html`; restore that file with `git checkout site/index.html`.

## `data/trip.yaml` schema (version 1)

| Field | Type | Meaning |
| --- | --- | --- |
| `trip` | object | `name`, `start`, `end` (ISO dates), `home_currency`, `local_currency`, `timezone`, `travellers` |
| `flights[]` | list | `direction`, `from`, `to` (IATA), `date`, `depart`, `arrive` (local HH:MM) |
| `stay` | object | `name`, `maps`, `check_in`, `check_out` |
| `fx` | object | `idr_per_myr`, `as_of` |
| `budget` | object | `per_person_myr`, `per_person_idr`, `cash_per_person_idr`: each `[low, high]` |
| `days[]` | list | `title`, `date`, `stops[]` |
| `stops[]` | list | `time`, `name`, `maps`?, `transport`?, `notes`?, `check`? |
| `check` | object | `status` (`ok`, `fix`, `check`), `note`, `source` (URL): the verification result for that stop |

New fields can be added freely; `schema_version` goes up only when a field is renamed or removed.

## Transparency rules

- Every fact in the plan links to a source in `plan/sources.md` or `plan/checks.md`.
- Every research session leaves a log in `docs/research/` with the searches run, what each source said, conflicts and confidence.
- Every assistant session leaves a note in `notes/`.
- Mistakes are recorded in `docs/changelog.md`, not hidden.
- Git history is the full record of who changed what and when.
