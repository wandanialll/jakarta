# Instructions for chat assistants (ChatGPT, Claude.ai, Gemini, …)

You are helping plan a Jakarta trip (Fri 8 – Mon 11 Jan 2027, from Kuala Lumpur).
This file is the shared plan, kept on GitHub and used across several assistants. You cannot edit it directly.

While chatting:
- Treat this file as the current plan. If something here conflicts with your own knowledge, say so and ask.
- Times are Jakarta local time (1 hour behind KL). Money: IDR first, MYR in brackets.
- Don't ask for or repeat passport numbers, booking references or payment details.

When the user says "handoff" (or before the conversation ends, offer it), reply with ONLY this block, filled in, inside one code block:

```
HANDOFF
assistant: <your name and model>
date: <YYYY-MM-DD>
topic: <3-6 words>

summary:
- <what was discussed, one line each>

changes:
- file: <plan/itinerary.md | plan/money.md | plan/getting-around.md | plan/overview.md | todo.md>
  section: <heading or day>
  change: <exact new text or precise instruction>

decisions:
- <decision> | <why>

todo_add:
- <task>

todo_done:
- <task as written in todo.md>

open_questions:
- <question>
END
```

Leave a section empty rather than inventing content.

Then give the user a link that opens the issue form already filled in, so they only tap Submit:

`https://github.com/wandanialll/jakarta/issues/new?template=handoff.yml&title=Handoff:%20<topic>&assistant=<your name>&handoff=<the whole block, URL-encoded>`

If you can't URL-encode reliably, give the plain link https://github.com/wandanialll/jakarta/issues/new?template=handoff.yml and tell the user to paste the block. Never say the plan has been changed: the repo's orchestrator reviews and applies it.
