import test from "node:test";
import assert from "node:assert/strict";
import { leaveBy, position, span, travel, tripDay, wib } from "./clock.ts";
const at = (s) => Date.parse(s);
const day = (...rows) => rows.map(([time, transport]) => ({ time, transport }));

test("the trip day follows Jakarta, not the phone", () => {
  assert.equal(tripDay(at("2027-01-07T23:59:00+07:00")), -1);
  assert.equal(tripDay(at("2027-01-08T00:00:00+07:00")), 0);
  // Still Friday in Kuala Lumpur's clock minus an hour.
  assert.equal(tripDay(at("2027-01-09T00:30:00+08:00")), 0);
  assert.equal(tripDay(at("2027-01-11T23:59:00+07:00")), 3);
  assert.equal(tripDay(at("2027-01-12T00:00:00+07:00")), -1);
  assert.equal(wib(at("2027-01-09T14:10:00+07:00")).minute, 14 * 60 + 10);
});
test("travel time uses the longest figure mentioned", () => {
  assert.equal(travel("GrabCar, 20–30 min"), 30);
  assert.equal(travel("Airport train, about 48 min"), 48);
  assert.equal(travel("About 1h15–1h30"), 90);
  assert.equal(travel("2 hours"), 120);
  assert.equal(travel("GrabBike or GrabCar, 3 km"), 0);
  assert.equal(travel("Flight from KLIA, 2 h"), 0);
  assert.equal(travel(undefined), 0);
});
test("leave by comes off the arrival time", () => {
  const friday = day(
    ["18:10", "Flight from KLIA"],
    ["20:00", "Airport train, about 48 min"],
    ["20:30", "GrabCar, 3 km"],
    ["21:15", "GrabBike, 10 min"],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => leaveBy(friday, i)),
    [null, 19 * 60 + 12, null, 21 * 60 + 5],
  );
});
test("no leave by where the note may describe the way onward", () => {
  const sunday = day(
    ["7:00 am", "GrabCar, about 10 min"],
    ["7:30 am", "KRL red line"],
    ["9:00 am", "Walk 10–15 min"], // onward: the train takes far longer
    ["9:15 am", undefined],
    ["12:30 pm", "Grab, 10 min"],
  );
  assert.deepEqual(
    [1, 2, 3, 4].map((i) => leaveBy(sunday, i)),
    [null, null, null, 12 * 60 + 20],
  );
});
test("no leave by that falls before the stop you are at", () => {
  assert.equal(leaveBy(day(["9:00", ""], ["9:20", "Grab, 40 min"]), 1), null);
});
test("position moves through the day", () => {
  const d = day(["8:45 am"], ["9:20 am"], ["2:00 pm"]);
  assert.deepEqual(position(d, 500), { now: -1, next: 0 });
  assert.deepEqual(position(d, 560), { now: 1, next: 2 });
  assert.deepEqual(position(d, 900), { now: 2, next: -1 });
});
test("spans read naturally", () => {
  assert.deepEqual([0, 45, 120, 125].map(span), [
    "0 min",
    "45 min",
    "2 h",
    "2 h 5 min",
  ]);
});
