# Wallet contract (draft)

Status: agreed by the owner on 14 December 2026 (all six answers as proposed). Reference arithmetic in [backend/ledger.py](../backend/ledger.py), tests in [backend/test_ledger.py](../backend/test_ledger.py). Nothing here is stored or deployed yet.

## What it is for

Four friends in Jakarta, paying for each other in rupiah and ringgit, cash and card. The wallet answers three questions per person: what did I spend, who do I owe, who owes me. It never moves money, has no group kitty and takes no receipt photos.

## Money rules

- Amounts are integers in the minor unit: **MYR in sen, IDR in whole rupiah**. No floats anywhere.
- Typing accepts `100.01` for ringgit and `150.000`, `150,000` or `150000` for rupiah. Decimals in rupiah are refused.
- Display: `RM 100.01`, `Rp 150.000`.
- Each expense records who **paid** and who **shares** it. Both must add up to the total, or the entry is refused.
- Splitting leaves remainders. They go one unit at a time to members in stable ID order, so the same bill always splits the same way: RM 100.01 over A, B, C is 33.34, 33.34, 33.33.
- Balances are kept **per currency**. A rupiah debt is settled in rupiah, a ringgit debt in ringgit.
- Rupiah expenses carry an **exchange-rate snapshot** (rupiah per ringgit, source, date). Personal totals in ringgit convert each entry at its own snapshot, so a later rate never changes past spending.

## Entry types

| Type | Example | Counts as spending |
| --- | --- | --- |
| Shared expense | A pays the Grab, Rp 120.000, split by four | Each person's share |
| Itemised bill | Nasi padang: each pays their dishes, tax and service shared in proportion | Each person's share |
| Multiple payers | A pays Rp 60.000 cash, B Rp 40.000 card for a Rp 100.000 meal | Each person's share |
| Personal expense | My own kopi | Mine only, visible only to me |
| Repayment | B gives A RM 10 | **Never** spending. Settles debt |

Splits: equal, by weight (e.g. 2:1:1), exact amounts, or itemised with tax, service and fees spread in proportion to each person's items.

## Privacy

- An entry is visible only to its participants: payers, sharers and whoever recorded it. **The trip owner gets no exception.**
- Personal expenses are visible only to their owner.
- Wallet events never appear in the group activity feed or push notifications.
- Exports and every read are filtered by the same rule.
- Balances are computed on the server from every entry, so they are right even when you can't see an entry between two others. You see only your own position and the suggested repayments that involve you, such as "Nur pays you Rp 160.750". That suggestion hints at Nur's overall position; see question 6.

## Changes, retries and offline

- Every write carries a **submission ID**. Sending it again returns the first result; reusing it for different content is refused. A phone can resend its whole queue after reconnecting without creating duplicates.
- Edits and voids name the **revision** they started from. If someone changed it in between, the write is refused, so nothing is silently overwritten.
- Only the person who recorded an entry can edit or void it. Voided entries stay in history but leave all totals.
- Settling up shows **suggested repayments** (largest first, deterministic). Nothing is recorded until someone confirms a repayment that actually happened.

## Storage and API (live since 14 December 2026)

Schema 5 adds two tables to the member SQLite database: `wallet_entries` (id, creator, kind, currency, total, payload JSON with payers, shares, label, date and rate, revision, void) and `wallet_submissions` (submission ID, actor, fingerprint, result). One migration, no change to existing tables.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/wallet` | Visible entries, your per-currency summary, and suggested repayments involving you |
| `POST /api/wallet` | One operation: add, edit or void, with submission ID and base revision |

Rollback: the old API ignores the new tables; restore the previous `api.py`. The `/api/health` feature list gains `wallet` so the UI shows the shared wallet only once deployed.

## Owner decisions (all as proposed)

1. **Who can record an expense that includes other people?** Proposed: anyone in it. Alternative: everyone named must confirm before it counts.
2. **Who can edit or void?** Proposed: only the person who recorded it.
3. **Which rate do rupiah entries use?** Proposed: prefilled with the trip reference rate (`data/trip.yaml`, now Rp 4.430), editable per entry, e.g. from a money changer's receipt.
4. **Home currency for personal totals:** ringgit for everyone?
5. **Cash exchange:** should changing ringgit to rupiah at a money changer be recorded? Proposed: optional, personal, not spending; it supplies a rate for later entries.
6. **Settle-up visibility:** is it fine that a suggestion like "Nur pays you Rp 160.750" reveals roughly where Nur stands overall? The alternative is settling only what each pair can see between themselves, which needs more repayments.

## Acceptance fixture

A pays RM 100.01 for A, B and C. Shares are 33.34, 33.34 and 33.33. B repays RM 10. A is owed RM 56.67; B owes 23.34; C owes 33.33. D, even as trip owner, sees nothing. The tests repeat this in rupiah, with a later rate, retries, edits, voids and an offline replay.
