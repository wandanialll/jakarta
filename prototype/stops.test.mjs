import test from "node:test";
import assert from "node:assert/strict";
import { after, apply, Clash, compare, describe, inverse } from "./stops.ts";

const stop = (id, time, extra = {}) => ({
  id,
  time,
  name: id.toUpperCase(),
  notes: "",
  transport: "",
  fixed: false,
  ...extra,
});
const day = [
  stop("a", "18:10", { fixed: true }),
  stop("b", "20:00"),
  stop("c", "21:15"),
];
const ids = (list) => list.map((s) => s.id).join("");

test("a new stop lands by its time", () => {
  const now = stop("n", "20:30");
  assert.equal(ids(apply(day, { kind: "add", now })), "abnc");
  assert.equal(after(day, "20:30").id, "b");
  assert.equal(after(day, "09:00"), undefined);
  assert.equal(after(day, "20:30", "b").id, "a");
});

test("a new time reorders the day; a taken time is refused by name", () => {
  const edit = (time) => ({
    kind: "edit",
    was: day[1],
    now: { ...day[1], time },
  });
  assert.equal(ids(apply(day, edit("22:00"))), "acb");
  assert.throws(() => apply(day, edit("21:15")), /C is already at 21:15/);
});

test("other people's changes survive; the same stop clashes", () => {
  const theirs = [
    day[0],
    { ...day[1], notes: "cash" },
    day[2],
    stop("d", "23:00"),
  ];
  const c = { kind: "edit", was: day[2], now: { ...day[2], name: "New" } };
  const merged = apply(theirs, c);
  assert.equal(ids(merged), "abcd");
  assert.equal(merged[1].notes, "cash");
  assert.throws(
    () => apply(theirs, { kind: "edit", was: day[1], now: stop("b", "20:05") }),
    (e) => e instanceof Clash && e.theirs.notes === "cash",
  );
  assert.throws(
    () => apply([day[0]], { kind: "remove", was: day[1] }),
    (e) => e instanceof Clash && !e.theirs,
  );
});

test("undo takes back each kind of change", () => {
  for (const op of [
    { kind: "add", now: stop("n", "20:30") },
    { kind: "edit", was: day[1], now: { ...day[1], time: "22:00" } },
    { kind: "remove", was: day[1] },
  ])
    assert.deepEqual(apply(apply(day, op), inverse(op)), day);
});

test("a day keeps at least one stop", () => {
  assert.throws(
    () => apply([day[0]], { kind: "remove", was: day[0] }),
    /at least one/,
  );
});

test("reasons are written for the traveller and fit the API", () => {
  const now = stop("n", "21:45", { name: "x".repeat(100) });
  assert.ok(describe({ kind: "add", now }).length <= 95);
  const moved = {
    kind: "edit",
    was: day[1],
    now: { ...day[1], time: "20:10" },
  };
  assert.equal(describe(moved), "Moved B to 20:10");
  assert.equal(describe(moved, true), "Move B to 20:10");
  assert.equal(describe({ kind: "remove", was: day[1] }), "Removed B, 20:00");
  const lock = { kind: "edit", was: day[1], now: { ...day[1], fixed: true } };
  assert.equal(describe(lock), "Protected B");
});

test("crossing a protected stop needs the owner", () => {
  const before = {
    kind: "edit",
    was: day[1],
    now: { ...day[1], time: "17:00" },
  };
  assert.ok(compare(day, apply(day, before)).some((x) => x.locked));
  const later = {
    kind: "edit",
    was: day[1],
    now: { ...day[1], time: "22:00" },
  };
  assert.ok(!compare(day, apply(day, later)).some((x) => x.locked));
});

test("shift moves upcoming stops and stops at a protected one", async () => {
  const { shift } = await import("./stops.ts");
  const d = [
    stop("a", "08:00", { fixed: true }),
    stop("b", "09:00"),
    stop("c", "12:00"),
    stop("d", "16:30", { fixed: true }),
    stop("e", "18:00"),
  ];
  const out = shift(d, 8 * 60 + 30, 30);
  assert.deepEqual(
    out.map((s) => s.time),
    ["08:00", "09:30", "12:30", "16:30", "18:00"],
  );
  assert.equal(d[1].time, "09:00");
  assert.throws(() => shift(d, 8 * 60 + 30, 5 * 60), /runs into D/);
  assert.throws(() => shift(d, 23 * 60, 30), /Nothing left/);
  assert.throws(() => shift([stop("x", "23:50")], 0, 30), /midnight/);
});
