# Delivery gates

Each row describes a test to pass before expanding scope. The January trip is a field trial.

| Stage | Acceptance |
| --- | --- |
| 0 · Foundation | Review the seven specifications and AGENTS.md. Rebuild the legacy site and compare served revision to main. |
| 1 · Prototype | Open on an iPhone, switch four days, inspect a stop, open directions, review a pasted idea, vote, compare a variant and check a sample wallet. Refresh clears samples. |
| M0 · Interoperability | Run the [provider matrix](AI_INTEROP.md) on real phones. A preview causes zero writes. Document failures and a usable fallback per provider. |
| M1 · Shared loop | Invite two people on separate iPhones. Confirm the same revision after manual and assisted edits. Test revoked invites, replay, stale changes, cross-trip access, XSS, private-field exclusion and restore from backup. |
| M2 · Travel | In airplane mode read Today and queue an edit. Reconnect once, surface collisions, preserve fixed stops and rendezvous, and open Google Maps online. Test local time, delays and optional Home Screen push. |
| M3 · Finance and richer decisions | Reconcile split payments, rounded shares, historic FX and partial repayments. Verify receipt privacy. Test optional poll automation, charts and richer imports with real examples. |

Before cutover decide account recovery, backup ownership, map quotas and how to retire legacy raw URLs. No group kitty or general chat. Real-device results must be recorded separately from browser emulation.
