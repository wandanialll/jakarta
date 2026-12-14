"""Wallet ledger: the reference arithmetic for expenses, splits and repayments.

Pure Python, no I/O. The member API will store what this module validates;
the UI will mirror its rounding. See docs/wallet-contract.md.

Rules
- Money is an integer in the currency's minor unit: MYR in sen, IDR in rupiah.
- An expense's payers and shares each sum to its total.
- Remainders go one unit at a time, by stable member ID order.
- A repayment moves money between two people. It is never spending.
- Each entry keeps the exchange rate it was recorded with; later rates never
  change it.
- Only participants (payers, sharers, the creator) can see an entry.
"""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from fractions import Fraction

CURRENCIES = {"MYR": 2, "IDR": 0}
SYMBOL = {"MYR": "RM", "IDR": "Rp"}


class LedgerError(ValueError):
    """A request the ledger refuses. `code` maps to an HTTP status."""

    def __init__(self, message: str, code: int = 422):
        super().__init__(message)
        self.code = code


# ---------- Amounts ----------


def parse(text: str, currency: str) -> int:
    """'100.01' MYR -> 10001 sen. '150.000' or '150,000' IDR -> 150000.

    MYR accepts at most two decimals and comma thousands. IDR has no decimals
    and accepts dot, comma or space thousands. Zero and negatives are refused.
    """
    exp = _exponent(currency)
    s = text.strip().replace(" ", "")
    if exp == 0:
        if not re.fullmatch(r"\d{1,3}([.,]?\d{3})*", s):
            raise LedgerError(f"Enter whole rupiah, like 150.000: {text!r}")
        value = int(re.sub(r"[.,]", "", s))
    else:
        m = re.fullmatch(r"(\d{1,3}(,?\d{3})*)(\.(\d{1,2}))?", s)
        if not m:
            raise LedgerError(f"Enter ringgit with up to 2 decimals: {text!r}")
        value = int(m.group(1).replace(",", "")) * 100 + int(
            (m.group(4) or "0").ljust(2, "0")
        )
    if value <= 0:
        raise LedgerError("Amount must be more than zero.")
    return value


def fmt(minor: int, currency: str) -> str:
    """10001 MYR -> 'RM 100.01'. 150000 IDR -> 'Rp 150.000'."""
    exp = _exponent(currency)
    sign = "-" if minor < 0 else ""
    minor = abs(minor)
    if exp == 0:
        return f"{sign}Rp {minor:,}".replace(",", ".")
    return f"{sign}RM {minor // 100:,}.{minor % 100:02d}"


def _exponent(currency: str) -> int:
    if currency not in CURRENCIES:
        raise LedgerError(f"Unsupported currency {currency!r}.")
    return CURRENCIES[currency]


# ---------- Splitting ----------


def allocate(total: int, weights: dict[str, int]) -> dict[str, int]:
    """Split `total` by integer weights (largest remainder).

    Ties go to the lower member ID, so the same input always gives the same
    result: 10001 over A, B, C -> 3334, 3334, 3333.
    """
    if total < 0:
        raise LedgerError("Cannot split a negative amount.")
    weights = {k: w for k, w in weights.items() if w}
    if not weights or any(w < 0 for w in weights.values()):
        raise LedgerError("Choose at least one person with a positive share.")
    whole = sum(weights.values())
    base = {k: total * w // whole for k, w in weights.items()}
    left = total - sum(base.values())
    order = sorted(weights, key=lambda k: (-(total * weights[k] % whole), k))
    for k in order[:left]:
        base[k] += 1
    return {k: v for k, v in base.items() if v}


def split_equal(total: int, people: list[str]) -> dict[str, int]:
    return allocate(total, {p: 1 for p in people})


def split_items(
    items: list[tuple[int, list[str]]], extras: list[int] = ()
) -> dict[str, int]:
    """Itemised bill. Each item is shared equally by its people. Extras (tax,
    service, delivery) are shared in proportion to each person's items."""
    shares: dict[str, int] = {}
    for amount, people in items:
        for k, v in split_equal(amount, people).items():
            shares[k] = shares.get(k, 0) + v
    for extra in extras:
        for k, v in allocate(extra, dict(shares)).items():
            shares[k] = shares.get(k, 0) + v
    return shares


# ---------- Entries ----------


@dataclass(frozen=True)
class Rate:
    """Immutable conversion snapshot: rupiah per ringgit, as a decimal string."""

    idr_per_myr: str
    source: str
    at: str

    def value(self) -> Fraction:
        v = Fraction(self.idr_per_myr)
        if v <= 0:
            raise LedgerError("Exchange rate must be positive.")
        return v


@dataclass(frozen=True)
class Expense:
    id: str
    creator: str
    currency: str
    total: int
    paid: dict[str, int]
    shares: dict[str, int]
    label: str = ""
    date: str = ""
    rate: Rate | None = None
    kind: str = "expense"

    def check(self) -> Expense:
        _exponent(self.currency)
        if self.total <= 0:
            raise LedgerError("Amount must be more than zero.")
        for name, part in (("paid", self.paid), ("shares", self.shares)):
            if not part or any(v <= 0 for v in part.values()):
                raise LedgerError(f"Every {name} amount must be more than zero.")
            if sum(part.values()) != self.total:
                raise LedgerError(
                    f"{name.title()} add up to {fmt(sum(part.values()), self.currency)},"
                    f" not {fmt(self.total, self.currency)}."
                )
        if self.creator not in self.paid and self.creator not in self.shares:
            raise LedgerError("You can only record expenses you're part of.", 403)
        if self.currency == "IDR" and not self.rate:
            raise LedgerError("A rupiah expense needs its exchange rate.")
        if self.rate:
            self.rate.value()
        if len(self.label) > 80:
            raise LedgerError("Keep the label under 80 characters.")
        return self

    def people(self) -> set[str]:
        return {self.creator, *self.paid, *self.shares}

    @property
    def personal(self) -> bool:
        return set(self.paid) == set(self.shares) == {self.creator}


@dataclass(frozen=True)
class Repayment:
    """Money handed back. Settles debt; never counts as spending."""

    id: str
    creator: str
    currency: str
    amount: int
    sender: str
    receiver: str
    date: str = ""
    kind: str = "repayment"

    def check(self) -> Repayment:
        _exponent(self.currency)
        if self.amount <= 0:
            raise LedgerError("Amount must be more than zero.")
        if self.sender == self.receiver:
            raise LedgerError("Choose two different people.")
        if self.creator not in (self.sender, self.receiver):
            raise LedgerError("Only the sender or receiver can record a repayment.")
        return self

    def people(self) -> set[str]:
        return {self.sender, self.receiver}


Entry = Expense | Repayment


def expense(
    id, creator, currency, total, paid, shares, **kw
) -> Expense:
    """Build and validate. `paid` and `shares` may be dicts or a list of people
    (split equally)."""
    if isinstance(paid, list):
        paid = split_equal(total, paid)
    if isinstance(shares, list):
        shares = split_equal(total, shares)
    return Expense(id, creator, currency, total, dict(paid), dict(shares), **kw).check()


# ---------- Ledger with retries, edits and voids ----------


@dataclass
class Record:
    entry: Entry
    revision: int = 1
    void: bool = False


@dataclass
class Ledger:
    records: dict[str, Record] = field(default_factory=dict)
    submissions: dict[str, tuple[str, str, dict]] = field(default_factory=dict)

    def submit(self, actor: str, submission: str, op: str, **kw) -> dict:
        """Apply one operation once.

        op is 'add' (entry), 'edit' (entry, base) or 'void' (id, base).
        Repeating a submission ID with the same content returns the first
        result; with different content it is refused. Edits and voids need the
        current revision, so a stale phone can't overwrite a newer change.
        """
        seen_now = _fingerprint(op, kw)
        if submission in self.submissions:
            who, seen, result = self.submissions[submission]
            if who != actor or seen != seen_now:
                raise LedgerError("This submission ID was used for something else.", 409)
            return result
        result = getattr(self, "_" + op)(actor, **kw)
        self.submissions[submission] = (actor, seen_now, result)
        return result

    def _add(self, actor: str, entry: Entry) -> dict:
        entry.check()
        if entry.creator != actor:
            raise LedgerError("Record entries as yourself.", 403)
        if entry.id in self.records:
            raise LedgerError("An entry with this ID exists.", 409)
        self.records[entry.id] = Record(entry)
        return {"id": entry.id, "revision": 1}

    def _edit(self, actor: str, entry: Entry, base: int) -> dict:
        r = self._owned(actor, entry.id, base)
        entry.check()
        if entry.creator != r.entry.creator or entry.kind != r.entry.kind:
            raise LedgerError("Creator and type can't change.", 422)
        r.entry, r.revision = entry, r.revision + 1
        return {"id": entry.id, "revision": r.revision}

    def _void(self, actor: str, id: str, base: int) -> dict:
        r = self._owned(actor, id, base)
        r.void, r.revision = True, r.revision + 1
        return {"id": id, "revision": r.revision}

    def _owned(self, actor: str, id: str, base: int) -> Record:
        r = self.records.get(id)
        if not r or actor not in r.entry.people():
            raise LedgerError("Entry not found.", 404)
        if r.entry.creator != actor:
            raise LedgerError("Only the person who recorded it can change it.", 403)
        if r.void:
            raise LedgerError("This entry was voided.", 409)
        if r.revision != base:
            raise LedgerError("Changed elsewhere. Review the latest version.", 409)
        return r

    # ----- Reads, always for one viewer -----

    def visible(self, viewer: str) -> list[Record]:
        """Entries the viewer takes part in. The trip owner gets no exception."""
        return [r for r in self.records.values() if viewer in r.entry.people()]

    def balances(self) -> dict[str, dict[str, int]]:
        """Everyone's net position per currency, from every live entry.
        Positive: is owed money. Negative: owes money. Server-side only: show
        a viewer `summary` and `settle_up`, never this whole table."""
        net: dict[str, dict[str, int]] = {}
        for r in self.records.values():
            if r.void:
                continue
            e = r.entry
            book = net.setdefault(e.currency, {})
            if isinstance(e, Expense):
                for k, v in e.paid.items():
                    book[k] = book.get(k, 0) + v
                for k, v in e.shares.items():
                    book[k] = book.get(k, 0) - v
            else:
                book[e.sender] = book.get(e.sender, 0) + e.amount
                book[e.receiver] = book.get(e.receiver, 0) - e.amount
        return net

    def settle_up(self, viewer: str) -> dict[str, list[tuple[str, str, int]]]:
        """Suggested repayments involving the viewer, per currency. Computed
        over the whole group so balances are right, then filtered to the
        viewer: they see who to pay or who pays them, and how much."""
        out = {}
        for cur, book in self.balances().items():
            mine = [s for s in settle(book) if viewer in s[:2]]
            if mine:
                out[cur] = mine
        return out

    def summary(self, viewer: str) -> dict[str, dict[str, int]]:
        """What the viewer paid, their share, and where they stand, per currency."""
        out: dict[str, dict[str, int]] = {}
        for r in self.visible(viewer):
            if r.void:
                continue
            e = r.entry
            s = out.setdefault(
                e.currency, {"paid": 0, "share": 0, "sent": 0, "received": 0}
            )
            if isinstance(e, Expense):
                s["paid"] += e.paid.get(viewer, 0)
                s["share"] += e.shares.get(viewer, 0)
            elif e.sender == viewer:
                s["sent"] += e.amount
            elif e.receiver == viewer:
                s["received"] += e.amount
        for s in out.values():
            s["net"] = s["paid"] - s["share"] + s["sent"] - s["received"]
        return out

    def spending_myr(self, viewer: str) -> int:
        """The viewer's own spending (their shares) in sen. Rupiah converts at
        each entry's own snapshot, so later rates change nothing."""
        total = 0
        for r in self.visible(viewer):
            e = r.entry
            if r.void or not isinstance(e, Expense) or viewer not in e.shares:
                continue
            total += to_myr(e.shares[viewer], e) if e.currency == "IDR" else e.shares[viewer]
        return total


def to_myr(idr: int, entry: Expense) -> int:
    """Rupiah to sen at the entry's snapshot, half to even."""
    if not entry.rate:
        raise LedgerError("This rupiah entry has no exchange rate.")
    return round(Fraction(idr * 100) / entry.rate.value())


def settle(balances: dict[str, int]) -> list[tuple[str, str, int]]:
    """Suggested repayments (sender, receiver, amount) that clear one currency's
    balances. Largest first, ties by ID. Suggestions only: nothing is recorded
    until someone confirms a repayment."""
    owe = sorted(((-v, k) for k, v in balances.items() if v < 0), key=lambda x: (-x[0], x[1]))
    get = sorted(((v, k) for k, v in balances.items() if v > 0), key=lambda x: (-x[0], x[1]))
    owe, get = [list(x) for x in owe], [list(x) for x in get]
    out, i, j = [], 0, 0
    while i < len(owe) and j < len(get):
        amount = min(owe[i][0], get[j][0])
        out.append((owe[i][1], get[j][1], amount))
        owe[i][0] -= amount
        get[j][0] -= amount
        i += not owe[i][0]
        j += not get[j][0]
    return out


def _fingerprint(op: str, kw: dict) -> str:
    def plain(v):
        if hasattr(v, "__dataclass_fields__"):
            return {k: plain(getattr(v, k)) for k in v.__dataclass_fields__}
        if isinstance(v, dict):
            return {k: plain(x) for k, x in v.items()}
        return v

    return hashlib.sha256(
        json.dumps([op, plain(kw)], sort_keys=True).encode()
    ).hexdigest()
