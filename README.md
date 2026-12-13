# Jakarta trip · 8–11 January 2027

Four days in Jakarta from KL, staying at Thamrin Residence: arrive Friday night, church and Merdeka Square Saturday, Bogor Sunday, PIK Monday before the 7:25 pm flight home.

| Day | Plan |
| --- | --- |
| Fri 8 Jan | Land 6:10 pm, airport train, late supper on Kebon Sirih |
| Sat 9 Jan | Church at Pacific Place, National Museum, Istiqlal, Cathedral, Monas |
| Sun 10 Jan | KRL to Bogor Botanical Gardens and Suryakencana food street |
| Mon 11 Jan | Mangroves, Pagi Sore, Pantjoran at PIK; fly 7:25 pm |

- **Site: https://wandanialll.github.io/jakarta/** (day-by-day itinerary, phone-friendly)
- Plan: [overview](plan/overview.md) · [itinerary](plan/itinerary.md) · [money](plan/money.md) · [getting around](plan/getting-around.md) · [sources](plan/sources.md)
- Tracking: [to-do](todo.md) · [decisions](decisions.md) · [chat notes](notes/)
- Data: [`data/trip.yaml`](data/trip.yaml) for apps and integrations
- Documentation: [index](docs/README.md) · [checks](plan/checks.md) · [research log](docs/research/2026-12-13-verification.md) · [how it works](docs/how-it-works.md) · [changelog](docs/changelog.md)

## Using this repo with an AI assistant

**Sharing with friends:** send them https://wandanialll.github.io/jakarta/ and tell them to paste it into their AI chat. The page shows the plan as plain text and points the assistant to the full context. When they want a change, their assistant gives them a pre-filled issue link: they tap Submit (needs a free GitHub account) and the orchestrator reviews it.

**Chat apps (ChatGPT, Claude.ai, Gemini web, phone apps)**
1. Start the chat with:
   > Read https://raw.githubusercontent.com/wandanialll/jakarta/main/CONTEXT.md and follow the instructions at the top. Then help me with: …

   If the app can't open links, attach or paste [`CONTEXT.md`](CONTEXT.md) instead.
2. At the end, type **handoff**. The assistant replies with a HANDOFF block.
3. Open a [new Chat handoff issue](https://github.com/wandanialll/jakarta/issues/new?template=handoff.yml) and paste the block. The orchestrator (Claude Code) applies it to the plan and closes the issue.

`CONTEXT.md` is the whole plan in one file, rebuilt automatically whenever `main` changes.

**Coding tools (Claude Code, Codex, Gemini CLI, Copilot, Cursor)** pick up [AGENTS.md](AGENTS.md) automatically when they open the repo.
