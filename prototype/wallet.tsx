import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Trash2 } from "lucide-react";
import { api, type Member } from "./members";
import { fx, budget } from "./trip.json";
import {
  CURRENCIES,
  fmt,
  localBook,
  parse,
  splitEqual,
  type Book,
  type Cur,
  type Entry,
} from "./ledger";

/*
 * Wallet (docs/wallet-contract.md). Shared mode once /api/health lists
 * "wallet"; until then, and for guests, a labelled sample on the same
 * arithmetic (ledger.ts mirrors backend/ledger.py).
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

export function useWallet(user: Member | null) {
  const [shared, enable] = useState(false),
    [book, set] = useState<Book>(),
    [local, keep] = useState<Entry[]>(SAMPLE),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!user) return;
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((h) => enable(!!h.features?.includes("wallet")))
      .catch(() => {});
  }, []);
  async function load() {
    if (!shared) return;
    try {
      set(await api("wallet"));
      warn("");
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
    }
  }
  useEffect(() => void load(), [shared]);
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
        await api("wallet", { submission: p.id, ...body });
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
  if (!b)
    return (
      <article>
        <p role="status">{w.error || "Loading wallet…"}</p>
      </article>
    );
  const spent = b.spending_myr / 100;
  return (
    <>
      {!w.shared && (
        <p className="notice lilac">
          Sample wallet · resets on refresh. The shared wallet turns on with the
          next server update.
        </p>
      )}
      <article>
        <h2>Your position</h2>
        <Positions b={b} />
        <p>
          Your spending ≈ <b>{fmt(b.spending_myr, "MYR")}</b>
          {limit > 0 && <> of RM {limit} budget</>}
        </p>
        {limit > 0 && <progress value={Math.min(spent, limit)} max={limit} />}
        <small>
          Trip estimate RM {budget.per_person_myr.join("–")} per person · RM 1 ≈
          Rp {TRIP_RATE} ({fx.as_of})
        </small>
        {!limit && <button onClick={() => go("Profile")}>Set a budget</button>}
      </article>
      <SettleUp w={w} />
      <AddExpense w={w} />
      <History w={w} />
    </>
  );
}

function Positions({ b }: { b: Book }) {
  const rows = CURRENCIES.filter((c) => b.summary[c]);
  if (!rows.length) return <p>No shared costs yet.</p>;
  return (
    <div className="positions">
      {rows.map((c) => {
        const net = b.summary[c]!.net;
        return (
          <p
            key={c}
            className={"pill " + (net > 0 ? "mint" : net < 0 ? "peach" : "")}
          >
            {net > 0
              ? `You're owed ${fmt(net, c)}`
              : net < 0
                ? `You owe ${fmt(-net, c)}`
                : `${c === "IDR" ? "Rupiah" : "Ringgit"} settled`}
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
      <h2>Settle up</h2>
      <p>
        Suggestions only. Record a repayment once the money has changed hands.
      </p>
      {items.map(({ c, s: [from, to, amount] }) => (
        <div className="row" key={c + from + to}>
          <span className="grow">
            {from === b.me
              ? `You pay ${name(b, to)}`
              : `${name(b, from)} pays you`}{" "}
            <b className="money">{fmt(amount, c)}</b>
          </span>
          <button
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
            <Check size={16} /> Mark paid
          </button>
        </div>
      ))}
    </article>
  );
}

type Mode = "equal" | "me" | "custom";

function AddExpense({ w }: { w: Wallet }) {
  const b = w.book!;
  const everyone = b.people.map((p) => p.id);
  const [label, setLabel] = useState(""),
    [amount, setAmount] = useState(""),
    [cur, setCur] = useState<Cur>("IDR"),
    [payer, setPayer] = useState(b.me),
    [mode, setMode] = useState<Mode>("equal"),
    [chosen, choose] = useState<string[]>(everyone),
    [custom, setCustom] = useState<Record<string, string>>({}),
    [rate, setRate] = useState(TRIP_RATE);
  useEffect(() => choose(everyone), [everyone.join()]);
  let total = 0,
    shares: Record<string, number> = {},
    problem = "";
  try {
    if (!label.trim()) throw Error("Add what it was for");
    total = parse(amount || "0", cur);
    if (mode === "me") shares = { [b.me]: total };
    else if (mode === "equal") shares = splitEqual(total, chosen);
    else {
      for (const [k, v] of Object.entries(custom))
        if (v.trim()) shares[k] = parse(v, cur);
      const sum = Object.values(shares).reduce((a, v) => a + v, 0);
      if (sum !== total)
        throw Error(
          sum < total
            ? `${fmt(total - sum, cur)} left to assign`
            : `${fmt(sum - total, cur)} too much assigned`,
        );
    }
    if (payer !== b.me && !shares[b.me])
      throw Error("Include yourself, as payer or in the split");
    if (cur === "IDR" && !/^\d{1,6}(\.\d{1,4})?$/.test(rate))
      throw Error("Enter the rupiah per ringgit rate, like 4430");
  } catch (e) {
    problem = (e as Error).message;
  }
  const each = Object.values(shares);
  return (
    <article>
      <h2>Add an expense</h2>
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
              paid: { [payer]: total },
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
            {b.people.map((p) => (
              <option key={p.id} value={p.id}>
                {name(b, p.id)}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Split</legend>
          <div className="tabs" role="group" aria-label="Split">
            {(
              [
                ["equal", "Equally"],
                ["me", "Just me"],
                ["custom", "Custom"],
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
            b.people.map((p) => (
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
                {shares[p.id] ? fmt(shares[p.id], cur) : ""}
              </label>
            ))}
          {mode === "custom" &&
            b.people.map((p) => (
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
            <small>
              Trip rate {TRIP_RATE} ({fx.as_of}). Change it if your money
              changer gave a different rate. Saved with this expense.
            </small>
          </label>
        )}
        {amount && label && problem && <p role="alert">{problem}</p>}
        {w.error && <p role="alert">{w.error}</p>}
        <button className="primary" disabled={w.busy || !!problem}>
          Add expense
        </button>
      </form>
    </article>
  );
}

function History({ w }: { w: Wallet }) {
  const b = w.book!;
  if (!b.entries.length) return null;
  return (
    <article>
      <h2>Entries</h2>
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
        Only people in an entry can see it, the trip owner included. Wallet
        entries never appear in trip activity.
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
        <p className="pill mint">You're owed Rp 188.250</p>
        <p className="pill peach">You owe RM 20.00</p>
        <p className="pill">Ringgit settled</p>
      </div>
      <div className="row">
        <span className="grow">
          Hakim pays you <b>Rp 70.000</b>
        </span>
        <button>
          <Check size={16} /> Mark paid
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
