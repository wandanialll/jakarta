"""Run from the repo root: python -m unittest discover -s backend -p 'test_*.py'"""

import unittest

from ledger import (
    Ledger,
    LedgerError,
    Rate,
    Repayment,
    allocate,
    expense,
    fmt,
    parse,
    settle,
    split_equal,
    split_items,
    to_myr,
)

RATE = Rate("4430", "Trip reference rate", "2026-12-13")


class Amounts(unittest.TestCase):
    def test_parse_and_format(self):
        self.assertEqual(parse("100.01", "MYR"), 10001)
        self.assertEqual(parse("1,250.5", "MYR"), 125050)
        self.assertEqual(parse("7", "MYR"), 700)
        for idr in ("150.000", "150,000", "150 000", "150000"):
            self.assertEqual(parse(idr, "IDR"), 150000)
        self.assertEqual(fmt(10001, "MYR"), "RM 100.01")
        self.assertEqual(fmt(-5667, "MYR"), "-RM 56.67")
        self.assertEqual(fmt(1500000, "IDR"), "Rp 1.500.000")

    def test_refuses_bad_amounts(self):
        for text, cur in [
            ("1.005", "MYR"),
            ("-3", "MYR"),
            ("0", "MYR"),
            ("abc", "MYR"),
            ("15.5", "IDR"),
            ("1.50.000", "IDR"),
            ("10", "USD"),
        ]:
            with self.assertRaises(LedgerError, msg=(text, cur)):
                parse(text, cur)


class Splits(unittest.TestCase):
    def test_remainder_by_stable_id(self):
        self.assertEqual(split_equal(10001, ["C", "A", "B"]), dict(A=3334, B=3334, C=3333))
        self.assertEqual(split_equal(100000, list("ABC")), dict(A=33334, B=33333, C=33333))

    def test_weights_and_tiny_amounts(self):
        self.assertEqual(allocate(1000, dict(A=2, B=1, C=1)), dict(A=500, B=250, C=250))
        self.assertEqual(allocate(2, dict(A=1, B=1, C=1)), dict(A=1, B=1))
        with self.assertRaises(LedgerError):
            allocate(100, {})

    def test_itemised_bill_with_tax_and_service(self):
        # Nasi padang: A 50k, B 30k, C 30k, dessert 20k shared by B and C,
        # then 10% tax 13k and 5% service 6.5k on the 130k subtotal.
        shares = split_items(
            [(50000, ["A"]), (30000, ["B"]), (30000, ["C"]), (20000, ["B", "C"])],
            [13000, 6500],
        )
        self.assertEqual(shares, dict(A=57500, B=46000, C=46000))
        self.assertEqual(sum(shares.values()), 149500)


def acceptance(currency="MYR", total=10001, repaid=1000):
    ledger = Ledger()
    ledger.submit(
        "A", "s1", "add",
        entry=expense("e1", "A", currency, total, ["A"], ["A", "B", "C"],
                      label="Dinner", rate=RATE if currency == "IDR" else None),
    )
    ledger.submit(
        "B", "s2", "add",
        entry=Repayment("r1", "B", currency, repaid, sender="B", receiver="A").check(),
    )
    return ledger


class Acceptance(unittest.TestCase):
    def test_owed_after_partial_repayment(self):
        ledger = acceptance()
        e = ledger.records["e1"].entry
        self.assertEqual(e.shares, dict(A=3334, B=3334, C=3333))
        self.assertEqual(ledger.balances()["MYR"], dict(A=5667, B=-2334, C=-3333))
        self.assertEqual(
            ledger.summary("A")["MYR"],
            dict(paid=10001, share=3334, sent=0, received=1000, net=5667),
        )

    def test_repayment_is_not_spending(self):
        ledger = acceptance()
        self.assertEqual(ledger.spending_myr("B"), 3334)
        self.assertEqual(ledger.spending_myr("A"), 3334)

    def test_outsider_and_owner_see_nothing(self):
        ledger = acceptance()
        for outsider in ("D", "owner"):
            self.assertEqual(ledger.visible(outsider), [])
            self.assertEqual(ledger.summary(outsider), {})
            self.assertEqual(ledger.settle_up(outsider), {})
        # B sees the dinner and their repayment; C only the dinner.
        self.assertEqual([r.entry.id for r in ledger.visible("C")], ["e1"])

    def test_rupiah(self):
        ledger = acceptance("IDR", 250000, 20000)
        self.assertEqual(
            ledger.balances()["IDR"], dict(A=146666, B=-63333, C=-83333)
        )
        self.assertEqual(ledger.spending_myr("C"), to_myr(83333, ledger.records["e1"].entry))
        self.assertEqual(ledger.spending_myr("C"), 1881)  # Rp 83.333 / 4430

    def test_later_rate_changes_nothing(self):
        ledger = acceptance("IDR", 250000, 20000)
        before = ledger.spending_myr("A")
        ledger.submit(
            "A", "s3", "add",
            entry=expense("e2", "A", "IDR", 45000, ["A"], ["A"], label="Kopi",
                          rate=Rate("4500", "Money changer", "2027-01-09")),
        )
        self.assertEqual(ledger.spending_myr("A"), before + round(45000 * 100 / 4500))
        self.assertEqual(to_myr(83334, ledger.records["e1"].entry), 1881)

    def test_multiple_payers(self):
        e = expense("e9", "A", "IDR", 100000, dict(A=60000, B=40000), list("ABCD"), rate=RATE)
        ledger = Ledger()
        ledger.submit("A", "s", "add", entry=e)
        self.assertEqual(ledger.balances()["IDR"], dict(A=35000, B=15000, C=-25000, D=-25000))

    def test_recorder_must_take_part(self):
        with self.assertRaises(LedgerError) as c:
            expense("x", "D", "MYR", 1000, ["A"], ["A", "B"])
        self.assertEqual(c.exception.code, 403)

    def test_rupiah_needs_a_rate(self):
        with self.assertRaises(LedgerError):
            expense("x", "A", "IDR", 1000, ["A"], ["A"])
        with self.assertRaises(LedgerError):
            expense("x", "A", "IDR", 1000, ["A"], ["A"], rate=Rate("0", "x", "y"))

    def test_totals_must_balance(self):
        with self.assertRaises(LedgerError):
            expense("x", "A", "MYR", 1000, dict(A=900), ["A", "B"])
        with self.assertRaises(LedgerError):
            expense("x", "A", "MYR", 1000, ["A"], dict(A=500, B=400))


class Operations(unittest.TestCase):
    def test_retry_returns_the_same_result(self):
        ledger = acceptance()
        e = ledger.records["e1"].entry
        again = ledger.submit("A", "s1", "add", entry=e)
        self.assertEqual(again, {"id": "e1", "revision": 1})
        self.assertEqual(len(ledger.records), 2)

    def test_reused_submission_id_is_refused(self):
        ledger = acceptance()
        other = expense("e5", "A", "MYR", 500, ["A"], ["A"])
        with self.assertRaises(LedgerError) as c:
            ledger.submit("A", "s1", "add", entry=other)
        self.assertEqual(c.exception.code, 409)

    def test_edit_needs_current_revision_and_creator(self):
        ledger = acceptance()
        fixed = expense("e1", "A", "MYR", 9000, ["A"], ["A", "B", "C"], label="Dinner")
        with self.assertRaises(LedgerError) as c:
            ledger.submit("B", "s4", "edit", entry=fixed, base=1)
        self.assertEqual(c.exception.code, 403)
        self.assertEqual(ledger.submit("A", "s5", "edit", entry=fixed, base=1)["revision"], 2)
        with self.assertRaises(LedgerError) as c:
            ledger.submit("A", "s6", "edit", entry=fixed, base=1)
        self.assertEqual(c.exception.code, 409)
        self.assertEqual(ledger.balances()["MYR"], dict(A=5000, B=-2000, C=-3000))

    def test_void_keeps_history_and_drops_balances(self):
        ledger = acceptance()
        ledger.submit("A", "s7", "void", id="e1", base=1)
        self.assertTrue(ledger.records["e1"].void)
        self.assertEqual(ledger.balances()["MYR"], dict(A=-1000, B=1000))
        with self.assertRaises(LedgerError):
            ledger.submit("A", "s8", "void", id="e1", base=2)

    def test_outsider_cannot_touch_or_detect_an_entry(self):
        ledger = acceptance()
        with self.assertRaises(LedgerError) as c:
            ledger.submit("D", "s9", "void", id="e1", base=1)
        self.assertEqual(c.exception.code, 404)
        with self.assertRaises(LedgerError) as c:
            ledger.submit("D", "s10", "add",
                          entry=expense("e6", "A", "MYR", 100, ["A"], ["A"]))
        self.assertEqual(c.exception.code, 403)

    def test_offline_replay_is_idempotent(self):
        ops = [
            ("A", "o1", "add", dict(entry=expense("g1", "A", "IDR", 120000, ["A"], list("ABCD"), rate=RATE))),
            ("C", "o2", "add", dict(entry=Repayment("p1", "C", "IDR", 30000, "C", "A").check())),
        ]
        ledger = Ledger()
        for _ in range(2):  # the phone resends its queue after reconnecting
            for actor, sid, op, kw in ops:
                ledger.submit(actor, sid, op, **kw)
        self.assertEqual(ledger.balances()["IDR"], dict(A=60000, B=-30000, C=0, D=-30000))

    def test_repayment_rules(self):
        with self.assertRaises(LedgerError):
            Repayment("r", "A", "MYR", 100, "A", "A").check()
        with self.assertRaises(LedgerError):
            Repayment("r", "C", "MYR", 100, "A", "B").check()


class Settlement(unittest.TestCase):
    def test_group_balances_include_entries_the_viewer_cannot_see(self):
        ledger = acceptance()
        # B and C share a taxi without A; A's suggestions stay correct.
        ledger.submit("B", "t1", "add",
                      entry=expense("taxi", "B", "MYR", 2000, ["B"], ["B", "C"]))
        self.assertNotIn("taxi", [r.entry.id for r in ledger.visible("A")])
        self.assertEqual(ledger.balances()["MYR"], dict(A=5667, B=-1334, C=-4333))
        self.assertEqual(ledger.settle_up("A")["MYR"], [("C", "A", 4333), ("B", "A", 1334)])
        self.assertEqual(ledger.settle_up("B")["MYR"], [("B", "A", 1334)])

    def test_suggestions_clear_every_balance(self):
        balances = dict(A=5667, B=-2334, C=-3333)
        plan = settle(balances)
        self.assertEqual(plan, [("C", "A", 3333), ("B", "A", 2334)])
        for sender, receiver, amount in plan:
            balances[sender] += amount
            balances[receiver] -= amount
        self.assertTrue(all(v == 0 for v in balances.values()))

    def test_deterministic_with_ties(self):
        self.assertEqual(
            settle(dict(D=-500, A=500, C=-500, B=500)),
            [("C", "A", 500), ("D", "B", 500)],
        )


if __name__ == "__main__":
    unittest.main()
