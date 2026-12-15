// Mirror of backend/ledger.py for the browser: same integers, same rounding.
// ledger.test.mjs checks it against the Python acceptance numbers.

export type Cur = "MYR" | "IDR";
export const CURRENCIES: Cur[] = ["IDR", "MYR"];
const EXP: Record<Cur, number> = { MYR: 2, IDR: 0 };

export type Rate = { idr_per_myr: string; source: string; at: string };
export type Entry = {
  id: string;
  kind: "expense" | "repayment";
  creator: string;
  currency: Cur;
  total?: number;
  amount?: number;
  paid?: Record<string, number>;
  shares?: Record<string, number>;
  sender?: string;
  receiver?: string;
  label?: string;
  date?: string;
  rate?: Rate | null;
  revision: number;
  void: boolean;
};
export type Position = {
  paid: number;
  share: number;
  sent: number;
  received: number;
  net: number;
};
export type Book = {
  me: string;
  people: { id: string; name: string; removed?: boolean }[];
  entries: Entry[];
  summary: Partial<Record<Cur, Position>>;
  settle: Partial<Record<Cur, [string, string, number][]>>;
  spending_myr: number;
};

/** "100.01" MYR → 10001 sen; "150.000" IDR → 150000. Throws a readable Error. */
export function parse(text: string, cur: Cur): number {
  const s = text.trim().replace(/ /g, "");
  let value: number;
  if (EXP[cur] === 0) {
    if (!/^\d{1,3}([.,]?\d{3})*$/.test(s))
      throw Error("Enter whole rupiah, like 150.000");
    value = Number(s.replace(/[.,]/g, ""));
  } else {
    const m = /^(\d{1,3}(,?\d{3})*)(\.(\d{1,2}))?$/.exec(s);
    if (!m) throw Error("Enter ringgit with up to 2 decimals, like 12.50");
    value =
      Number(m[1].replace(/,/g, "")) * 100 +
      Number((m[4] || "0").padEnd(2, "0"));
  }
  if (!(value > 0)) throw Error("Amount must be more than zero");
  return value;
}

/** 10001 MYR → "RM 100.01"; 150000 IDR → "Rp 150.000". */
export function fmt(minor: number, cur: Cur): string {
  const sign = minor < 0 ? "-" : "";
  const n = Math.abs(minor);
  const group = (x: number, sep: string) =>
    String(x).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  if (EXP[cur] === 0) return `${sign}Rp ${group(n, ".")}`;
  return `${sign}RM ${group(Math.floor(n / 100), ",")}.${String(n % 100).padStart(2, "0")}`;
}

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Largest remainder; ties go to the lower ID, like the server. */
export function allocate(
  total: number,
  weights: Record<string, number>,
): Record<string, number> {
  const keys = Object.keys(weights).filter((k) => weights[k] > 0);
  if (!keys.length) throw Error("Choose at least one person");
  const whole = keys.reduce((a, k) => a + weights[k], 0);
  const out: Record<string, number> = {};
  for (const k of keys) out[k] = Math.floor((total * weights[k]) / whole);
  let left = total - keys.reduce((a, k) => a + out[k], 0);
  const order = [...keys].sort(
    (a, b) =>
      ((total * weights[b]) % whole) - ((total * weights[a]) % whole) ||
      byId(a, b),
  );
  for (const k of order) if (left-- > 0) out[k] += 1;
  for (const k of keys) if (!out[k]) delete out[k];
  return out;
}

export const splitEqual = (total: number, people: string[]) =>
  allocate(total, Object.fromEntries(people.map((p) => [p, 1])));

/** Itemised bill, like the server's split_items: each item is shared equally
 * by its people; extras (tax, service, fees) follow each person's items. */
export function splitItems(
  items: [number, string[]][],
  extras: number[] = [],
): Record<string, number> {
  const shares: Record<string, number> = {};
  for (const [amount, people] of items)
    for (const [k, v] of Object.entries(splitEqual(amount, people)))
      shares[k] = (shares[k] ?? 0) + v;
  for (const extra of extras)
    for (const [k, v] of Object.entries(allocate(extra, { ...shares })))
      shares[k] = (shares[k] ?? 0) + v;
  return shares;
}

/** Rupiah to sen at the entry's own rate, half to even (Python's round). */
export function toMyr(idr: number, rate: Rate): number {
  const [i, f = ""] = rate.idr_per_myr.split(".");
  const den = 10 ** f.length,
    per = Number(i + f); // rate = per / den
  const num = idr * 100 * den; // sen = num / per
  const q = Math.floor(num / per),
    r = num - q * per;
  return 2 * r > per || (2 * r === per && q % 2 === 1) ? q + 1 : q;
}

export function settle(
  book: Record<string, number>,
): [string, string, number][] {
  const sort = (xs: [number, string][]) =>
    xs.sort((a, b) => b[0] - a[0] || byId(a[1], b[1]));
  const owe = sort(
    Object.entries(book)
      .filter(([, v]) => v < 0)
      .map(([k, v]) => [-v, k]),
  );
  const get = sort(
    Object.entries(book)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => [v, k]),
  );
  const out: [string, string, number][] = [];
  let i = 0,
    j = 0;
  while (i < owe.length && j < get.length) {
    const x = Math.min(owe[i][0], get[j][0]);
    out.push([owe[i][1], get[j][1], x]);
    owe[i][0] -= x;
    get[j][0] -= x;
    if (!owe[i][0]) i++;
    if (!get[j][0]) j++;
  }
  return out;
}

const people = (e: Entry) =>
  e.kind === "repayment"
    ? [e.sender!, e.receiver!]
    : [e.creator, ...Object.keys(e.paid!), ...Object.keys(e.shares!)];

/** What GET /api/wallet returns, computed locally for samples and guests. */
export function localBook(
  me: string,
  names: { id: string; name: string }[],
  all: Entry[],
): Book {
  const balances: Partial<Record<Cur, Record<string, number>>> = {};
  const summary: Book["summary"] = {};
  let spending = 0;
  for (const e of all) {
    if (e.void) continue;
    const b = (balances[e.currency] ??= {});
    const add = (k: string, v: number) => (b[k] = (b[k] ?? 0) + v);
    if (e.kind === "repayment") {
      add(e.sender!, e.amount!);
      add(e.receiver!, -e.amount!);
    } else {
      for (const [k, v] of Object.entries(e.paid!)) add(k, v);
      for (const [k, v] of Object.entries(e.shares!)) add(k, -v);
    }
    if (!people(e).includes(me)) continue;
    const s = (summary[e.currency] ??= {
      paid: 0,
      share: 0,
      sent: 0,
      received: 0,
      net: 0,
    });
    if (e.kind === "repayment") {
      if (e.sender === me) s.sent += e.amount!;
      else s.received += e.amount!;
    } else {
      s.paid += e.paid![me] ?? 0;
      const share = e.shares![me] ?? 0;
      s.share += share;
      if (share)
        spending += e.currency === "IDR" ? toMyr(share, e.rate!) : share;
    }
  }
  for (const s of Object.values(summary))
    s!.net = s!.paid - s!.share + s!.sent - s!.received;
  const settled: Book["settle"] = {};
  for (const [cur, b] of Object.entries(balances) as [
    Cur,
    Record<string, number>,
  ][]) {
    const mine = settle(b).filter((s) => s[0] === me || s[1] === me);
    if (mine.length) settled[cur] = mine;
  }
  return {
    me,
    people: names,
    entries: all.filter((e) => people(e).includes(me)),
    summary,
    settle: settled,
    spending_myr: spending,
  };
}
