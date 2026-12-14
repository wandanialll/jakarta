# Static AI interoperability trial

This is a zero-configuration, iPhone-first experiment, not a shared write service. Ordinary chatbots read the published itinerary and return a clickable contribution link. Friends can review and save proposals on their device, copy them, or download JSON. No GitHub account, connector, API key or LLM backend is needed.

## Test after merging and deploying

1. Open a fresh ordinary chatbot conversation on iPhone.
2. Paste https://wandanialll.github.io/jakarta/ and ask: "Suggest one activity that fits our plan and give me the contribution link documented on the page."
3. Tap the generated link. Check title, day, details and sources against the answer.
4. Edit, save, reload and export. Confirm that visiting the link alone never saves anything.
5. Repeat with ChatGPT, Claude, Gemini and Grok where browsing is available. Try a plain link without an explicit request to follow the protocol, too.
6. Try a long answer via manual paste, malformed data, Unicode, and a source URL with query parameters.

Example (fictional proposal):
https://wandanialll.github.io/jakarta/contribute.html#v=1&title=Coffee%20break&day=2&details=Consider%20a%20short%20coffee%20break

Record chatbot, app/browser, account tier, whether context was read, whether URL opened, whether fields matched, and any user friction.

## Limits

Local storage is browser-context dependent and may be cleared. Export before relying on it. URL fragments are not sent to the hosting server but may be visible in chat, browser history or link-sharing software; never include sensitive data. Treat imported text as untrusted. No shared persistence or group update happens. Existing GitHub orchestration remains available for repository maintainers but is not part of this experiment. After validation, add an authenticated shared proposal store rather than exposing GitHub credentials.
