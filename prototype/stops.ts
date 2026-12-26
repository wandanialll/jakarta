/** One-stop changes to a shared day. Pure, so the rules can be tested alone. */
export type Entry = {
  placeId?: string;
  id: string;
  name: string;
  time: string;
  notes: string;
  transport: string;
  fixed: boolean;
};
/** `was` is the stop as the traveller saw it; `now` is what they want. */
export type Op =
  | { kind: "add"; now: Entry }
  | { kind: "edit"; was: Entry; now: Entry }
  | { kind: "remove"; was: Entry };

/** Someone else changed or removed the same stop since it was opened. */
export class Clash extends Error {
  theirs?: Entry;
  constructor(theirs?: Entry) {
    super("This stop changed while you were editing.");
    this.theirs = theirs;
  }
}

export const same = (a: Entry, b: Entry) =>
  a.name === b.name &&
  (a.placeId || "") === (b.placeId || "") &&
  a.time === b.time &&
  a.notes === b.notes &&
  a.transport === b.transport &&
  a.fixed === b.fixed;

const byTime = (a: Entry, b: Entry) => a.time.localeCompare(b.time);

/**
 * Put one change on top of the latest day. Other people's changes to other
 * stops stay. A change to the same stop throws Clash instead of overwriting.
 */
export function apply(latest: Entry[], op: Op): Entry[] {
  const id = op.kind === "add" ? op.now.id : op.was.id;
  const theirs = latest.find((s) => s.id === id);
  if (op.kind === "add") {
    if (theirs) throw new Clash(theirs);
  } else if (!theirs || !same(theirs, op.was)) throw new Clash(theirs);
  const rest = latest.filter((s) => s.id !== id);
  if (op.kind === "remove") {
    if (!rest.length) throw Error("A day needs at least one stop.");
    return rest;
  }
  const taken = rest.find((s) => s.time === op.now.time);
  if (taken)
    throw Error(
      `${taken.name} is already at ${taken.time}. Pick another time.`,
    );
  return [...rest, op.now].sort(byTime);
}

/** The change that takes `op` back. */
export const inverse = (op: Op): Op =>
  op.kind === "add"
    ? { kind: "remove", was: op.now }
    : op.kind === "remove"
      ? { kind: "add", now: op.was }
      : { kind: "edit", was: op.now, now: op.was };

/** The stop a given time falls after, for the hint under the time field. */
export const after = (stops: Entry[], time: string, id?: string) =>
  stops
    .filter((s) => s.id !== id && s.time < time)
    .sort(byTime)
    .pop();

/** History's reason line, written for the traveller. The API allows 95. */
export function describe(op: Op, suggesting = false): string {
  const clip = (s: string) => (s.length > 55 ? s.slice(0, 54) + "…" : s);
  const past = !suggesting;
  if (op.kind === "add")
    return `${past ? "Added" : "Add"} ${clip(op.now.name)}, ${op.now.time}`;
  if (op.kind === "remove")
    return `${past ? "Removed" : "Remove"} ${clip(op.was.name)}, ${op.was.time}`;
  const { was, now } = op;
  if (was.time !== now.time && same({ ...was, time: now.time }, now))
    return `${past ? "Moved" : "Move"} ${clip(now.name)} to ${now.time}`;
  if (was.fixed !== now.fixed && same({ ...was, fixed: now.fixed }, now))
    return `${now.fixed ? "Protected" : "Unprotected"} ${clip(now.name)}`;
  return `${past ? "Changed" : "Change"} ${clip(now.name)}, ${now.time}`;
}

export function compare(old: Entry[], next: Entry[]) {
  const changes: { text: string; locked: boolean }[] = [];
  const find = (list: Entry[], s: Entry) =>
    list.findIndex((x) => x.id === s.id);
  for (const s of old) {
    const i = find(next, s),
      x = next[i];
    if (!x) {
      changes.push({
        text: "Remove " + s.time + " " + s.name,
        locked: s.fixed,
      });
      continue;
    }
    const moved =
      s.fixed &&
      old.some(
        (t, j) => find(next, t) >= 0 && j < find(old, s) !== find(next, t) < i,
      );
    if (!same(s, x) || moved) {
      const diff = (["time", "name", "transport", "notes", "fixed"] as const)
        .filter((k) => s[k] !== x[k])
        .map((k) =>
          k === "fixed"
            ? x.fixed
              ? "Protect"
              : "Unprotect"
            : k + " · " + (s[k] || "—") + " → " + (x[k] || "—"),
        );
      changes.push({
        text:
          s.name +
          " · " +
          [
            ...diff,
            ...((s.placeId || "") !== (x.placeId || "")
              ? ["Google Maps link changed"]
              : []),
            ...(moved ? ["Reordered"] : []),
          ].join(" · "),
        locked: s.fixed || x.fixed,
      });
    }
  }
  for (const x of next)
    if (find(old, x) < 0)
      changes.push({
        text:
          "Add " +
          [x.time + " " + x.name, x.transport, x.notes]
            .filter(Boolean)
            .join(" · "),
        locked: x.fixed,
      });
  return changes;
}

/**
 * Running late: move every upcoming stop `by` minutes later, up to the next
 * protected stop (a flight or the stay), which never moves. Throws when the
 * shifted stops would run into it or past midnight.
 */
export function shift(stops: Entry[], minute: number, by: number): Entry[] {
  const mins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const out = stops.map((s) => ({ ...s }));
  let moved = 0;
  for (let i = 0; i < out.length; i++) {
    const s = out[i];
    if (mins(s.time) <= minute) continue;
    if (s.fixed) {
      const last = out[i - 1];
      if (moved && mins(last.time) >= mins(s.time))
        throw Error(
          `That runs into ${s.name} at ${s.time}. Change stops one by one.`,
        );
      break;
    }
    const t = mins(s.time) + by;
    if (t >= 24 * 60)
      throw Error("That runs past midnight. Change stops one by one.");
    s.time =
      String(Math.floor(t / 60)).padStart(2, "0") +
      ":" +
      String(t % 60).padStart(2, "0");
    moved++;
  }
  if (!moved) throw Error("Nothing left to move today.");
  return out;
}
