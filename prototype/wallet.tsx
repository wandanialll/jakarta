import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import { Sheet } from "./shared";
import { walletQueue } from "./offline";
import { api, type Member } from "./members";
import { fx, budget } from "./trip.json";
import {
  CURRENCIES,
  fmt,
  localBook,
  parse,
  allocate,
  splitEqual,
  splitItems,
  type Book,
  type Cur,
  type Entry,
} from "./ledger";

/*
 * Wallet (docs/wallet-contract.md). Members share one through the API. Guests
 * get a labelled sample on the same arithmetic (ledger.ts mirrors
 * backend/ledger.py).
 */

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
const newId = () => crypto.randomUUID();
const TRIP_RATE = String(fx.idr_per_myr);

const SAMPLE_PEOPLE = [
  { id: "me", name: "You" },
  { id: "s-aisyah", name: "Aisyah" },
  { id: "s-hakim", name: "Hakim" },
  { id: "s-nur", name: "Nur" },
];
const sampleRate = {
  idr_per_myr: TRIP_RATE,
  source: "Trip reference rate",
  at: fx.as_of,
};
const SAMPLE: Entry[] = [
  {
    id: "sample-grab",
    kind: "expense",
    creator: "s-aisyah",
    currency: "IDR",
    total: 87000,
    paid: { "s-aisyah": 87000 },
    shares: splitEqual(
      87000,
      SAMPLE_PEOPLE.map((p) => p.id),
    ),
    label: "Grab to Monas · sample",
    date: "2027-01-09",
    rate: sampleRate,
    revision: 1,
    void: false,
  },
  {
    id: "sample-train",
    kind: "expense",
    creator: "me",
    currency: "IDR",
    total: 280000,
    paid: { me: 280000 },
    shares: splitEqual(
      280000,
      SAMPLE_PEOPLE.map((p) => p.id),
    ),
    label: "Airport train ×4 · sample",
    date: "2027-01-08",
    rate: sampleRate,
    revision: 1,
    void: false,
  },
];

export type Wallet = ReturnType<typeof useWallet>;

export function useWallet(user: Member | null, open: boolean) {
  // Members always use the shared wallet; the sample is for guests only.
  const shared = !!user;
  const [book, set] = useState<Book>(),
    [local, keep] = useState<Entry[]>(SAMPLE),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [offline, failed] = useState(false),
    [queued, waiting] = useState(() => (user ? walletQueue.list().length : 0));
  const seq = useRef(0);
  async function load() {
    if (!shared) return;
    const n = ++seq.current;
    try {
      const b = await api("wallet");
      if (n !== seq.current) return;
      set(b);
      failed(false);
      void flush();
    } catch {
      if (n === seq.current) failed(true);
    }
  }
  // Keep up with everyone else's entries while the page is open.
  useEffect(() => {
    void load();
    if (!shared || !open) return;
    const again = () => {
      if (!document.hidden) void load();
    };
    const id = setInterval(again, 12000);
    window.addEventListener("focus", again);
    window.addEventListener("online", again);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", again);
      window.removeEventListener("online", again);
    };
  }, [open]);
  const sample = useMemo(
    () =>
      localBook(
        "me",
        SAMPLE_PEOPLE.map((p) =>
          p.id === "me" && user ? { ...p, name: user.name } : p,
        ),
        local,
      ),
    [local],
  );
  // One write. Until it succeeds, retrying the same thing reuses the same
  // submission and entry IDs, so a dropped connection can never record twice.
  const pending = useRef<{ key: string; id: string; entry: string } | null>(
    null,
  );
  async function write(op: Record<string, unknown>) {
    const key = JSON.stringify(op);
    if (pending.current?.key !== key)
      pending.current = { key, id: newId(), entry: newId() };
    const p = pending.current;
    const body = op.entry
      ? { ...op, entry: { ...(op.entry as object), id: p.entry } }
      : op;
    wait(true);
    warn("");
    try {
      if (shared) {
        try {
          await api("wallet", { submission: p.id, ...body });
        } catch (e) {
          // No signal: keep it on this phone and send it later, same IDs.
          if (!(e instanceof TypeError)) throw e;
          if (
            !walletQueue.save([
              ...walletQueue.list(),
              { id: p.id, body, at: Date.now() },
            ])
          )
            throw Error(
              "No signal, and this phone couldn’t keep it. Try again later.",
            );
          waiting(walletQueue.list().length);
          pending.current = null;
          failed(true);
          return true;
        }
        await load();
      } else applyLocal(body);
      pending.current = null;
      return true;
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      wait(false);
    }
  }
  // Send what was kept without signal, oldest first. A refusal (say the entry
  // changed meanwhile) is dropped with a message; no signal stops and waits.
  const flushing = useRef(false);
  async function flush() {
    if (!shared || flushing.current) return;
    flushing.current = true;
    let sent = false;
    try {
      for (const q of walletQueue.list()) {
        try {
          await api("wallet", { submission: q.id, ...q.body });
        } catch (e) {
          if (e instanceof TypeError) break;
          warn(
            "Couldn’t record an expense saved offline: " +
              (e instanceof Error ? e.message : String(e)),
          );
        }
        walletQueue.save(walletQueue.list().filter((x) => x.id !== q.id));
        sent = true;
      }
    } finally {
      flushing.current = false;
      waiting(walletQueue.list().length);
    }
    if (sent) void load();
  }
  function applyLocal(op: Record<string, unknown>) {
    if (op.op === "void")
      return keep(
        local.map((e) => (e.id === op.id ? { ...e, void: true } : e)),
      );
    const e = op.entry as Entry & { total: number };
    keep([
      ...local,
      e.kind === "repayment"
        ? { ...e, amount: e.total, creator: "me", revision: 1, void: false }
        : { ...e, creator: "me", revision: 1, void: false },
    ]);
  }
  return {
    shared,
    book: shared ? book : sample,
    error,
    offline,
    queued,
    busy,
    write,
  };
}

const name = (b: Book, id: string) =>
  id === b.me ? "You" : (b.people.find((p) => p.id === id)?.name ?? "Someone");
/** The same, mid-sentence. */
const them = (b: Book, id: string) => (id === b.me ? "you" : name(b, id));
const together = (b: Book, ids: string[]) =>
  ids
    .map((id, i) => (i ? them(b, id) : name(b, id)))
    .join(ids.length > 2 ? ", " : " and ");

export function WalletPage({
  w,
  limit,
  go,
}: {
  w: Wallet;
  limit: number;
  go: (page: string) => void;
}) {
  const b = w.book;
  const [adding, add] = useState(false);
  if (!b)
    return (
      <article>
        <p role="status">
          {w.offline
            ? "Couldn’t load the wallet. Trying again…"
            : "Loading wallet…"}
        </p>
      </article>
    );
  const spent = b.spending_myr / 100;
  return (
    <>
      {!w.shared && (
        <p className="notice lilac">Sample wallet · resets on refresh</p>
      )}
      {w.offline && <p role="alert">Offline. Amounts may be out of date.</p>}
      {w.queued > 0 && (
        <p className="notice lilac" role="status">
          {w.queued === 1 ? "1 entry" : w.queued + " entries"} saved on this
          phone · sends when you’re back online
        </p>
      )}
      <Positions b={b} />
      <button className="primary wide" onClick={() => add(true)}>
        <Plus size={18} /> Add expense
      </button>
      {adding && (
        <Sheet title="Add expense" leave={() => add(false)}>
          <AddExpense w={w} done={() => add(false)} />
        </Sheet>
      )}
      <SettleUp w={w} />
      <History w={w} />
      <article>
        <h2 className="label section">Your spending</h2>
        <div className="between">
          <b className="money">{fmt(b.spending_myr, "MYR")}</b>
          {limit > 0 && <small>of RM {limit}</small>}
        </div>
        {limit > 0 && <progress value={Math.min(spent, limit)} max={limit} />}
        <small>
          Estimate RM {budget.per_person_myr.join("–")} each · RM 1 ≈ Rp{" "}
          {TRIP_RATE} ({fx.as_of})
        </small>
        {!limit && <button onClick={() => go("Profile")}>Set a budget</button>}
      </article>
    </>
  );
}

function Positions({ b }: { b: Book }) {
  const rows = CURRENCIES.filter((c) => b.summary[c]);
  if (!rows.length)
    return (
      <div className="positions">
        <p className="balance">
          <small>Your balance</small>
          <strong>Nothing shared yet</strong>
        </p>
      </div>
    );
  return (
    <div className="positions">
      {rows.map((c) => {
        const net = b.summary[c]!.net;
        return (
          <p
            key={c}
            className={"balance " + (net > 0 ? "mint" : net < 0 ? "peach" : "")}
          >
            <small>
              {net > 0
                ? "You're owed"
                : net < 0
                  ? "You owe"
                  : (c === "IDR" ? "Rupiah" : "Ringgit") + " settled"}
            </small>
            <strong className="money">
              {net > 0 ? "+" : net < 0 ? "−" : ""}
              {fmt(Math.abs(net), c)}
            </strong>
          </p>
        );
      })}
    </div>
  );
}

function SettleUp({ w }: { w: Wallet }) {
  const b = w.book!;
  const items = CURRENCIES.flatMap((c) =>
    (b.settle[c] ?? []).map((s) => ({ c, s })),
  );
  if (!items.length) return null;
  return (
    <article>
      <h2 className="label section">Settle up</h2>
      {items.map(({ c, s: [from, to, amount] }) => (
        <div className="row" key={c + from + to}>
          <span className="grow">
            {from === b.me
              ? `You pay ${name(b, to)}`
              : `${name(b, from)} pays you`}
          </span>
          <b className="money">{fmt(amount, c)}</b>
          <button
            aria-label={"Mark paid: " + name(b, from) + " to " + them(b, to)}
            disabled={w.busy}
            onClick={() =>
              confirm(
                `Record that ${name(b, from)} paid ${them(b, to)} ${fmt(amount, c)}?`,
              ) &&
              w.write({
                op: "add",
                entry: {
                  kind: "repayment",
                  currency: c,
                  total: amount,
                  sender: from,
                  receiver: to,
                  date: today(),
                },
              })
            }
          >
            <Check size={16} /> Paid
          </button>
        </div>
      ))}
    </article>
  );
}

type Mode = "equal" | "me" | "weights" | "custom" | "items";
type Item = { amount: string; people: string[] };
const SEVERAL = "several";

/** Sum typed amounts; blank fields count as nothing. */
function amounts(typed: Record<string, string>, cur: Cur) {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(typed))
    if (v.trim()) out[k] = parse(v, cur);
  return out;
}
const sum = (o: Record<string, number>) =>
  Object.values(o).reduce((a, v) => a + v, 0);
function balance(got: number, total: number, cur: Cur, what: string) {
  if (got !== total)
    throw Error(
      got < total
        ? `${fmt(total - got, cur)} ${what} left to assign`
        : `${fmt(got - total, cur)} too much ${what}`,
    );
}

function AddExpense({ w, done }: { w: Wallet; done: () => void }) {
  const b = w.book!;
  // People taken off the trip keep their old entries but join no new ones.
  const people = b.people.filter((p) => !p.removed);
  const everyone = people.map((p) => p.id);
  const [label, setLabel] = useState(""),
    [amount, setAmount] = useState(""),
    [cur, setCur] = useState<Cur>("IDR"),
    [payer, setPayer] = useState(b.me),
    [payers, setPayers] = useState<Record<string, string>>({}),
    [mode, setMode] = useState<Mode>("equal"),
    [chosen, choose] = useState<string[]>(everyone),
    [custom, setCustom] = useState<Record<string, string>>({}),
    [weights, setWeights] = useState<Record<string, number>>({}),
    [items, setItems] = useState<Item[]>([{ amount: "", people: [] }]),
    [extra, setExtra] = useState(""),
    [rate, setRate] = useState(TRIP_RATE);
  useEffect(() => choose(everyone), [everyone.join()]);
  const weightOf = (id: string) => weights[id] ?? 1;
  let total = 0,
    paid: Record<string, number> = {},
    shares: Record<string, number> = {},
    problem = "";
  try {
    if (!label.trim()) throw Error("Add what it was for");
    total = parse(amount || "0", cur);
    if (payer === SEVERAL) {
      paid = amounts(payers, cur);
      balance(sum(paid), total, cur, "paid");
    } else paid = { [payer]: total };
    if (mode === "me") shares = { [b.me]: total };
    else if (mode === "equal") shares = splitEqual(total, chosen);
    else if (mode === "weights")
      shares = allocate(
        total,
        Object.fromEntries(everyone.map((id) => [id, weightOf(id)])),
      );
    else if (mode === "custom") {
      shares = amounts(custom, cur);
      balance(sum(shares), total, cur, "");
    } else {
      const parts: [number, string[]][] = [];
      for (const [i, it] of items.entries()) {
        if (!it.amount.trim()) continue;
        if (!it.people.length) throw Error(`Choose who had item ${i + 1}`);
        parts.push([parse(it.amount, cur), it.people]);
      }
      if (!parts.length) throw Error("Add an item");
      const fees = extra.trim() ? [parse(extra, cur)] : [];
      shares = splitItems(parts, fees);
      balance(sum(shares), total, cur, "");
    }
    if (!paid[b.me] && !shares[b.me])
      throw Error("Include yourself, as payer or in the split");
    if (cur === "IDR" && !/^\d{1,6}(\.\d{1,4})?$/.test(rate))
      throw Error("Enter the rupiah per ringgit rate, like 4430");
  } catch (e) {
    problem = (e as Error).message;
  }
  const each = Object.values(shares);
  const shown = (id: string) => (shares[id] ? fmt(shares[id], cur) : "");
  const setItem = (i: number, it: Item) =>
    setItems(items.map((x, j) => (j === i ? it : x)));
  return (
    <form
      className="walletForm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (problem) return;
        const ok = await w.write({
          op: "add",
          entry: {
            kind: "expense",
            currency: cur,
            total,
            paid,
            shares,
            label: label.trim(),
            date: today(),
            ...(cur === "IDR" && {
              rate: {
                idr_per_myr: rate,
                source:
                  rate === TRIP_RATE
                    ? "Trip reference rate"
                    : "Entered by traveller",
                at: today(),
              },
            }),
          },
        });
        if (ok) {
          setLabel("");
          setAmount("");
          setCustom({});
          setPayers({});
          setItems([{ amount: "", people: [] }]);
          setExtra("");
          done();
        }
      }}
    >
      <label>
        What for
        <input
          value={label}
          maxLength={80}
          placeholder="Grab to Monas"
          onChange={(e) => setLabel(e.target.value)}
        />
      </label>
      <div className="amountRow">
        <label className="grow">
          Amount
          <input
            value={amount}
            inputMode="decimal"
            placeholder={cur === "IDR" ? "87.000" : "25.50"}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <div className="tabs" role="group" aria-label="Currency">
          {CURRENCIES.map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={cur === c}
              onClick={() => setCur(c)}
            >
              {c === "IDR" ? "Rp" : "RM"}
            </button>
          ))}
        </div>
      </div>
      <label>
        Paid by
        <select value={payer} onChange={(e) => setPayer(e.target.value)}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {name(b, p.id)}
            </option>
          ))}
          <option value={SEVERAL}>Several people</option>
        </select>
      </label>
      {payer === SEVERAL && (
        <fieldset>
          <legend>How much each paid</legend>
          {people.map((p) => (
            <label className="row" key={p.id}>
              <span className="grow">{name(b, p.id)}</span>
              <input
                className="share"
                inputMode="decimal"
                aria-label={name(b, p.id) + " paid"}
                value={payers[p.id] ?? ""}
                onChange={(e) =>
                  setPayers({ ...payers, [p.id]: e.target.value })
                }
              />
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>Split</legend>
        <div className="tabs wrap" role="group" aria-label="Split">
          {(
            [
              ["equal", "Equally"],
              ["me", "Just me"],
              ["weights", "Shares"],
              ["custom", "Amounts"],
              ["items", "Items"],
            ] as [Mode, string][]
          ).map(([m, text]) => (
            <button
              type="button"
              key={m}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {text}
            </button>
          ))}
        </div>
        {mode === "equal" &&
          people.map((p) => (
            <label className="row" key={p.id}>
              <input
                type="checkbox"
                checked={chosen.includes(p.id)}
                onChange={() =>
                  choose(
                    chosen.includes(p.id)
                      ? chosen.filter((x) => x !== p.id)
                      : [...chosen, p.id],
                  )
                }
              />
              <span className="grow">{name(b, p.id)}</span>
              {shown(p.id)}
            </label>
          ))}
        {mode === "weights" && (
          <>
            {people.map((p) => (
              <div className="row" key={p.id}>
                <span className="grow">
                  {name(b, p.id)}
                  <small className="money"> {shown(p.id)}</small>
                </span>
                <div
                  className="stepper"
                  role="group"
                  aria-label={"Shares for " + name(b, p.id)}
                >
                  <button
                    type="button"
                    aria-label="Fewer"
                    disabled={weightOf(p.id) === 0}
                    onClick={() =>
                      setWeights({ ...weights, [p.id]: weightOf(p.id) - 1 })
                    }
                  >
                    −
                  </button>
                  <output>{weightOf(p.id)}</output>
                  <button
                    type="button"
                    aria-label="More"
                    disabled={weightOf(p.id) >= 20}
                    onClick={() =>
                      setWeights({ ...weights, [p.id]: weightOf(p.id) + 1 })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
            <small>
              Two shares pay twice as much as one. Zero is left out.
            </small>
          </>
        )}
        {mode === "custom" &&
          people.map((p) => (
            <label className="row" key={p.id}>
              <span className="grow">{name(b, p.id)}</span>
              <input
                className="share"
                inputMode="decimal"
                aria-label={"Share for " + name(b, p.id)}
                value={custom[p.id] ?? ""}
                onChange={(e) =>
                  setCustom({ ...custom, [p.id]: e.target.value })
                }
              />
            </label>
          ))}
        {mode === "items" && (
          <>
            {items.map((it, i) => (
              <div className="item" key={i}>
                <div className="row">
                  <label className="grow">
                    Item {i + 1}
                    <input
                      inputMode="decimal"
                      value={it.amount}
                      placeholder={cur === "IDR" ? "35.000" : "12.00"}
                      onChange={(e) =>
                        setItem(i, { ...it, amount: e.target.value })
                      }
                    />
                  </label>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="icon"
                      aria-label={`Remove item ${i + 1}`}
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                    >
                      <Trash2 size={18} aria-hidden />
                    </button>
                  )}
                </div>
                <div
                  className="chips"
                  role="group"
                  aria-label={`Who had item ${i + 1}`}
                >
                  {people.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      aria-pressed={it.people.includes(p.id)}
                      onClick={() =>
                        setItem(i, {
                          ...it,
                          people: it.people.includes(p.id)
                            ? it.people.filter((x) => x !== p.id)
                            : [...it.people, p.id],
                        })
                      }
                    >
                      {name(b, p.id)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="secondary"
              onClick={() => setItems([...items, { amount: "", people: [] }])}
            >
              Add item
            </button>
            <label>
              Tax, service and fees
              <input
                inputMode="decimal"
                value={extra}
                placeholder="0"
                onChange={(e) => setExtra(e.target.value)}
              />
              <small>Shared in proportion to each person's items.</small>
            </label>
            {each.length > 0 &&
              people
                .filter((p) => shares[p.id])
                .map((p) => (
                  <div className="row" key={p.id}>
                    <span className="grow">{name(b, p.id)}</span>
                    {shown(p.id)}
                  </div>
                ))}
          </>
        )}
        {mode === "equal" && each.length > 1 && (
          <small>
            {new Set(each).size === 1
              ? `${fmt(each[0], cur)} each`
              : "Leftover rupiah or sen go to the first names in a fixed order"}
          </small>
        )}
      </fieldset>
      {cur === "IDR" && (
        <label>
          Rupiah per ringgit
          <input
            value={rate}
            inputMode="decimal"
            onChange={(e) => setRate(e.target.value.trim())}
          />
          <small>Trip rate. Change it if you got a different one.</small>
        </label>
      )}
      {amount && label && problem && <p role="alert">{problem}</p>}
      {w.error && <p role="alert">{w.error}</p>}
      <button className="primary" disabled={w.busy || !!problem}>
        Add expense
      </button>
    </form>
  );
}

function History({ w }: { w: Wallet }) {
  const b = w.book!;
  if (!b.entries.length) return null;
  return (
    <article>
      <h2 className="label section">Recent</h2>
      {[...b.entries].reverse().map((e) => {
        const cur = e.currency;
        return (
          <div className={"row" + (e.void ? " voided" : "")} key={e.id}>
            <span className="grow">
              <b>
                {e.kind === "repayment"
                  ? `${name(b, e.sender!)} paid ${them(b, e.receiver!)}`
                  : e.label}
              </b>
              <small>
                {e.void && "Voided · "}
                {e.date}
                {e.kind === "expense" &&
                  ` · ${together(b, Object.keys(e.paid!))} paid · your share ${fmt(e.shares![b.me] ?? 0, cur)}`}
              </small>
            </span>
            <b className="money">{fmt(e.total ?? e.amount ?? 0, cur)}</b>
            {e.creator === b.me && !e.void && (
              <button
                aria-label={"Void " + (e.label || "repayment")}
                disabled={w.busy}
                onClick={() =>
                  confirm(
                    "Void this entry? It stays in the list but leaves every total.",
                  ) && w.write({ op: "void", id: e.id, base: e.revision })
                }
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        );
      })}
      <small>
        Only people in an entry see it, the owner included. Never in activity.
      </small>
    </article>
  );
}

/** Catalogue states. Static: nothing here saves. */
export function WalletSamples() {
  const b = localBook("me", SAMPLE_PEOPLE, SAMPLE);
  return (
    <>
      <h2>Wallet</h2>
      <div className="positions">
        <p className="balance mint">
          <small>You're owed</small>
          <strong className="money">+Rp 188.250</strong>
        </p>
        <p className="balance peach">
          <small>You owe</small>
          <strong className="money">−RM 20.00</strong>
        </p>
        <p className="balance">
          <small>Ringgit settled</small>
          <strong className="money">RM 0.00</strong>
        </p>
      </div>
      <div className="row">
        <span className="grow">Hakim pays you</span>
        <b className="money">Rp 70.000</b>
        <button>
          <Check size={16} /> Paid
        </button>
      </div>
      <div className="row voided">
        <span className="grow">
          <b>Kopi Kenangan</b>
          <small>Voided · 2027-01-09 · You paid · your share RM 9.00</small>
        </span>
        <b className="money">RM 9.00</b>
      </div>
      <p role="alert">Rp 12.000 left to assign</p>
      <small>
        Sample book: you are owed {fmt(b.summary.IDR!.net, "IDR")}{" "}
        <ArrowRight size={12} /> settle-up suggests {b.settle.IDR?.length ?? 0}{" "}
        repayments.
      </small>
    </>
  );
}
