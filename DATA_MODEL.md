# Data contracts

Use opaque IDs scoped to a trip. Store instants in UTC and scheduled local dates with an IANA zone. A Saturday commitment follows local wall time. Distinguish unknown time from midnight.

| Records | Invariant |
| --- | --- |
| Account, credential, invitation, membership | Unique account per trip membership. Store only a hash of each single-use invitation. |
| Profile, trip override, constraint | Missing override inherits. Explicit empty clears. Consent, recurrence and visibility belong to each constraint. |
| Trip, day, activity, participant, place | Stable activity identity across reorderings. Track duration, fixed window, priority, travel buffer, subgroup and source. |
| Suggestion, version, block, comment | Creator owns the draft. Blocks retain original source, verification date and uncertainty. |
| Alternative, operation, revision | Record base revision per touched object, author and before/after values. Applying a subset validates dependencies first. |
| Poll, option, ballot | Unique ballot per member per poll. Preserve the tally at decision time. Optional automation uses an idempotent decision ID. |
| Wallet, expense, payer, share, repayment | Integer minor units per currency. Shares and payments each sum to total. Allocate remainders deterministically by stable member ID. |
| Exchange, receipt | Record both currency amounts, rate source, precision and timestamp. A private receipt needs a separate explicit share grant. |

## Transaction example

Two friends edit Sunday. A comment on the gardens can coexist with a train change. Two edits to the same departure conflict. In one transaction verify membership, compare touched revisions, validate fixed events, append history, advance the trip revision and record the submission ID. Replay returns the prior result. Reusing an ID for different content fails. Undo creates a new revision after checking for subsequent edits.
