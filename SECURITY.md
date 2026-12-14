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
