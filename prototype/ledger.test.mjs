import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allocate,
  fmt,
  localBook,
  parse,
  settle,
  splitEqual,
  splitItems,
  toMyr,
} from "./ledger.ts";

const rate = { idr_per_myr: "4430", source: "Trip", at: "2026-12-13" };

test("amounts match the server", () => {
  assert.equal(parse("100.01", "MYR"), 10001);
  assert.equal(parse("1,250.5", "MYR"), 125050);
  for (const s of ["150.000", "150,000", "150 000", "150000"])
    assert.equal(parse(s, "IDR"), 150000);
  for (const [s, c] of [
    ["1.005", "MYR"],
    ["0", "MYR"],
    ["15.5", "IDR"],
    ["1.50.000", "IDR"],
  ])
    assert.throws(() => parse(s, c));
  assert.equal(fmt(10001, "MYR"), "RM 100.01");
  assert.equal(fmt(-5667, "MYR"), "-RM 56.67");
  assert.equal(fmt(125050, "MYR"), "RM 1,250.50");
  assert.equal(fmt(1500000, "IDR"), "Rp 1.500.000");
});

test("splits match the server", () => {
  assert.deepEqual(splitEqual(10001, ["C", "A", "B"]), {
    A: 3334,
    B: 3334,
    C: 3333,
  });
  assert.deepEqual(splitEqual(100000, ["A", "B", "C"]), {
    A: 33334,
    B: 33333,
    C: 33333,
  });
  assert.deepEqual(allocate(1000, { A: 2, B: 1, C: 1 }), {
    A: 500,
    B: 250,
    C: 250,
  });
  assert.deepEqual(allocate(2, { A: 1, B: 1, C: 1 }), { A: 1, B: 1 });
});

test("rate conversion rounds half to even like Python", () => {
  assert.equal(toMyr(83333, rate), 1881);
  assert.equal(toMyr(45000, { ...rate, idr_per_myr: "4500" }), 1000);
  assert.equal(toMyr(2215, rate), 50); // 50.0 exactly
  assert.equal(toMyr(6645, { ...rate, idr_per_myr: "4430.0" }), 150);
  const even = { ...rate, idr_per_myr: "4000" }; // Rp 20 = 0.5 sen, Rp 60 = 1.5 sen
  assert.equal(toMyr(20, even), 0);
  assert.equal(toMyr(60, even), 2);
});

test("acceptance fixture", () => {
  const dinner = {
    id: "e1",
    kind: "expense",
    creator: "A",
    currency: "MYR",
    total: 10001,
    paid: { A: 10001 },
    shares: splitEqual(10001, ["A", "B", "C"]),
    revision: 1,
    void: false,
  };
  const back = {
    id: "r1",
    kind: "repayment",
    creator: "B",
    currency: "MYR",
    amount: 1000,
    sender: "B",
    receiver: "A",
    revision: 1,
    void: false,
  };
  const a = localBook("A", [], [dinner, back]);
  assert.deepEqual(a.summary.MYR, {
    paid: 10001,
    share: 3334,
    sent: 0,
    received: 1000,
    net: 5667,
  });
  assert.deepEqual(a.settle.MYR, [
    ["C", "A", 3333],
    ["B", "A", 2334],
  ]);
  assert.equal(localBook("B", [], [dinner, back]).spending_myr, 3334);
  const d = localBook("D", [], [dinner, back]);
  assert.deepEqual([d.entries, d.summary, d.settle], [[], {}, {}]);
});

test("settle-up counts entries the viewer can't see", () => {
  assert.deepEqual(settle({ A: 5667, B: -1334, C: -4333 }), [
    ["C", "A", 4333],
    ["B", "A", 1334],
  ]);
});

test("weights and itemised bills match the server", () => {
  assert.deepEqual(allocate(1000, { A: 2, B: 1, C: 1 }), {
    A: 500,
    B: 250,
    C: 250,
  });
  const shares = splitItems(
    [
      [50000, ["A"]],
      [30000, ["B"]],
      [30000, ["C"]],
      [20000, ["B", "C"]],
    ],
    [13000, 6500],
  );
  assert.deepEqual(shares, { A: 57500, B: 46000, C: 46000 });
});
