# Access and privacy

Never request, store, import, cache or export passports or legal documents. Disable arbitrary uploads until an allowed-content policy and review process exist. Never put credentials or private trip data in this repository, including branches and agent notes. Both existing publishers expose raw files. Removing a URL from navigation does not make it private.

| Actor | Allowed actions |
| --- | --- |
| Visitor | Read explicit public fields, prepare a local draft |
| Invited member | Submit suggestions, comments and votes, manage their own drafts |
| Editor | Apply ordinary changes after review |
| Trip owner | Manage invitations, roles and protected flight or lodging changes |
| Financial participant | Read only shared entries involving them. Personal data belongs to the individual even when someone else owns the trip. |

Before persistent writes, verify WebAuthn challenge, RP ID, origin and user verification. Require a current credential to add another device. Support a second passkey and single-use recovery codes with session revocation. Hash invite and recovery tokens. Expire and rate-limit attempts. Use Secure HttpOnly SameSite cookies, origin checks and CSRF protection. Enforce trip and field permissions server-side on every operation.

Public APIs use an explicit projection. Omit member identity, private notes, exact lodging access details, location traces, actual spending, receipts and constraint details by default. Explain that existing public trip history remains public. Scrub logs, push previews and exports. Use private no-store responses, encrypted backups and a tested restore procedure. Keep sensitive caches opt-in and device-scoped. Test cross-trip ID substitution and logout with a pending offline queue.

## First member release

One trip and one discoverable passkey per member. Use a synced passkey. Additional credentials and recovery codes remain pending. Run jakarta-owner privately before first enrollment. A repeat invalidates the previous unused owner invitation. Members see authors and group contributions. Profile preferences and budgets stay private to the member through the API. A device keeps an offline copy of the plan only if its member turns that on. It holds stop details, never names, ideas, wallet or profile, and is deleted on sign-out. A removed member's copy goes when that device is next online. The database is readable by the service and server administrators. Seven AES-GCM snapshots are kept locally with the key on the same host. Losing the host can lose both. No offline writes.

## Phone approval
Use only a code shown on a browser you control. A remote attacker can relay a QR image or code and device labels can be spoofed. Review the matching digits and device, then use the passkey for the account you intend to share with that browser. Codes expire after 120 seconds. Both start and review are rate limited. A separate HttpOnly cookie binds the pending request to the requesting browser. Approval requires a fresh user-verified assertion bound to the request. Claim consumes the request transactionally. Revocation stops future authenticated API access. Previously rendered data can remain visible until refresh.

## Shared days
Only members read shared schedules and revision history. The owner manages editor access from Profile. Members can propose complete day alternatives. The server verifies current editor permissions and the base version on every save. Changing protected stops or moving them across retained stops requires explicit owner confirmation. Votes have no authorization effect. Shared entries are text only. Never include credentials or documents. Map URLs come from the bundled public seed or an encoded Google Maps search.

## Activity and notifications
Only signed-in members can read activity and stop reactions. A reaction is advisory and cleared on stop changes. Push is per session, opt-in, excludes the actor and uses generic lock screen copy. Subscriptions cascade on session deletion. Restrict delivery to supported HTTPS push hosts without redirects. Coalesce activity and retry transient failures. Do not log endpoints, keys or private activity. Restoring a database requires clearing subscriptions when clearing sessions. The browser-visible Google key must remain restricted. Loading Google Places shares requests with Google, so retain manual entry and never preload its script.
