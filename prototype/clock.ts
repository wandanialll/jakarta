/** Where the group is in the trip right now. Pure, so it can be tested alone. */
type Timed = { time: string; transport?: string };

const FIRST = Date.UTC(2027, 0, 8) / 864e5;
const DAYS = 4;

/** Show a stop time on the 24-hour clock ("6:10 pm" → "18:10"). */
export function hhmm(t: string) {
  const m = /^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i.exec(t.trim());
  if (!m) return t;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
  return String(h).padStart(2, "0") + ":" + m[2];
}
export const minutes = (t: string) => {
  const [h, m] = hhmm(t).split(":").map(Number);
  return h * 60 + m;
};
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
/** "45 min", "2 h", "2 h 5 min" */
export const span = (m: number) =>
  [m >= 60 && Math.floor(m / 60) + " h", (m % 60 || !m) && (m % 60) + " min"]
    .filter(Boolean)
    .join(" ");

/** Jakarta is UTC+7 all year, whatever the phone's clock is set to. */
export function wib(at: number) {
  const m = Math.floor(at / 6e4) + 7 * 60;
  return { day: Math.floor(m / 1440) - FIRST, minute: m % 1440 };
}
/** The trip day, or -1 before and after the trip. */
export const tripDay = (at: number) => {
  const { day } = wib(at);
  return day >= 0 && day < DAYS ? day : -1;
};

/** Longest travel time mentioned: "GrabCar, 20–30 min" → 30. */
export function travel(text = "") {
  if (/flight/i.test(text)) return 0;
  const found = [
    ...text.matchAll(/(\d+)\s*h(?:ours?|rs?)?(?![a-z])\s*(\d+)?|(\d+)\s*min/gi),
  ].map((m) => (m[3] ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2] || 0)));
  return Math.max(0, ...found);
}

/**
 * When to leave for stop `i`, or null when the notes can't say.
 *
 * "Getting there" is the way to a stop. But the first days were written with
 * the way onward on the morning stops, up to the first stop without a note.
 * A wrong time is worse than none, so nothing is worked out for those.
 */
export function leaveBy(stops: Timed[], i: number) {
  const opening = stops[0]?.transport ?? "";
  if (!i || !stops[i]) return null;
  if (opening && !/flight/i.test(opening)) {
    const gap = stops.findIndex((s) => !s.transport);
    if (gap < 0 || i < gap) return null;
  }
  const takes = travel(stops[i].transport);
  const at = minutes(stops[i].time) - takes;
  return takes && at > minutes(stops[i - 1].time) ? at : null;
}

/** Index of the stop the group is at (-1 before the first) and of the next. */
export function position(stops: Timed[], minute: number) {
  let now = -1;
  stops.forEach((s, i) => {
    if (minutes(s.time) <= minute) now = i;
  });
  return { now, next: now + 1 < stops.length ? now + 1 : -1 };
}
