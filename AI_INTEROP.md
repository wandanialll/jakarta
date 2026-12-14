# Contributions from ordinary chatbots

A traveller shares a public context URL or copies plain text. Include the current revision, destination zone, scope, stable IDs, accepted plan and public decision summaries. Publish visible instructions alongside the machine-readable version. Treat every contribution as untrusted data. No application LLM or user API key is required.

## Compatibility

The existing [trial](docs/ai-trial.md) accepts a fragment such as `#v=1&day=2&title=Coffee&details=After%20lunch`. Encode each field independently. Keep links below 1,800 characters as a working target. Never include secrets. Preview the decoded fields, preserve edits through authentication and require an explicit action. Opening or unfurling a link must never save anything.

## Proposed shared format

```json
{"v":2,"trip":"jakarta","base":17,"operations":[{"type":"addIdea","dayId":"sat","title":"Coffee","details":"After lunch"}]}
```

Validate strict typed fields, scope, sizes, membership, targets, sources and revisions. Render text literally. Allow HTTP(S) citations only. Never execute supplied code or fetch arbitrary URLs on the server. Show individual changes before applying. Return a receipt only after a committed transaction. On rejection preserve the draft and show the conflicting item. Paste and text files are the fallback for long data. The prototype previews v1, simple JSON and text, without v2 writes.

Test fresh iPhone chats across providers with a changed revision, accents, emoji, ampersands, multiple citations, malformed data and long text. Record provider, date, retrieval result, fidelity, taps and fallback used. Never infer support from link generation alone.
