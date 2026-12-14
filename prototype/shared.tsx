import { PlaceLookup } from "./place";
import type { Counts } from "./stopVote";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  LockKeyhole,
  History,
  Plus,
  Trash2,
} from "lucide-react";
import { api } from "./members";
export type Entry = {
  placeId?: string;
  id: string;
  name: string;
  time: string;
  notes: string;
  transport: string;
  fixed: boolean;
};
type Snapshot = {
  opinions?: Record<string, Counts>;
  stops: Entry[];
  version: number;
  reason: string;
  stamp: number;
};
type Revision = Snapshot & { author: string };
type Proposal = {
  idea: number;
  title: string;
  author: string;
  day: number;
  version: number;
  stops: Entry[];
};
type Plan = {
  days: Snapshot[];
  edit: boolean;
  people: { id: string; name: string; edit: boolean }[];
  proposals: Proposal[];
};
export function usePlan(enabled: boolean) {
  const [data, set] = useState<Plan | null>(null),
    [error, warn] = useState("");
  const seq = useRef(0);
  const [drafts, update] = useState<Record<number, Draft | null>>({});
  async function sync() {
    const n = ++seq.current;
    try {
      const r = await api("plan");
      if (n === seq.current) {
        set((old) => (JSON.stringify(old) === JSON.stringify(r) ? old : r));
        warn("");
      }
    } catch (e) {
      if (n === seq.current)
        warn(
          "Shared plan unavailable. Showing the last loaded itinerary. " +
            String(e),
        );
    }
  }
  useEffect(() => {
    if (!enabled) return;
    void sync();
    const id = setInterval(() => {
      if (!document.hidden) void sync();
    }, 12000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", sync);
    };
  }, [enabled]);
  return { data, error, sync, drafts, update };
}
type Shared = ReturnType<typeof usePlan>;
export function Editors({ shared }: { shared: Shared }) {
  const [error, warn] = useState("");
  if (!shared.data?.people.length) return null;
  return (
    <article>
      <h2>Itinerary editors</h2>
      <p>Everyone can suggest changes. Editors can publish ordinary stops.</p>
      {shared.data.people.map((p) => (
        <label key={p.id} className="row">
          <input
            type="checkbox"
            checked={p.edit}
            onChange={async () => {
              try {
                await api("editor", { id: p.id, enabled: !p.edit });
                await shared.sync();
                warn("");
              } catch (e) {
                warn(String(e));
              }
            }}
          />
          {p.name}
        </label>
      ))}
      <p role="alert">{error}</p>
    </article>
  );
}
function same(a: Entry, b: Entry) {
  return (
    a.name === b.name &&
    a.placeId === b.placeId &&
    a.time === b.time &&
    a.notes === b.notes &&
    a.transport === b.transport &&
    a.fixed === b.fixed
  );
}
function compare(old: Entry[], next: Entry[]) {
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
            ...(s.placeId !== x.placeId ? ["Google Maps link changed"] : []),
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
          "Add " + x.time + " " + x.name + " · " + x.transport + " " + x.notes,
        locked: x.fixed,
      });
  return changes;
}
type Draft = { version: number; stops: Entry[]; reason: string; idea?: number };
export function DayEditor({
  shared,
  day,
  owner,
  ideas,
}: {
  shared: Shared;
  day: number;
  owner: boolean;
  ideas: () => void;
}) {
  const draft = shared.drafts[day] ?? null,
    set = (next: Draft | null) =>
      shared.update((old) => ({ ...old, [day]: next })),
    [active, focus] = useState(""),
    [history, show] = useState<Revision[] | null>(null),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const plan = shared.data;
  if (!plan) return <p>Waiting for shared itinerary…</p>;
  const current = plan.days[day];
  const changes = draft ? compare(current.stops, draft.stops) : [];
  const locked = changes.some((x) => x.locked);
  const stale = draft && draft.version !== current.version;
  const conflict = draft?.stops.some(
    (s, i, a) => i > 0 && s.time <= a[i - 1].time,
  );
  const valid =
    draft &&
    draft.stops.length > 0 &&
    draft.stops.every((s) => s.name.trim() && s.time) &&
    draft.reason.trim() &&
    changes.length &&
    !stale &&
    !busy;
  function start(stops: Entry[], reason = "", idea?: number) {
    set({ stops, version: current.version, reason, idea });
    focus("");
    show(null);
    say("");
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(String(e));
      await shared.sync();
    } finally {
      wait(false);
    }
  }
  function publish(suggest: boolean) {
    if (!draft) return;
    if (
      !suggest &&
      locked &&
      !window.confirm(
        "Confirm the protected changes shown in the comparison? Check flights and lodging before continuing.",
      )
    )
      return;
    void run(async () => {
      await api("plan", {
        ...draft,
        day,
        suggest,
        confirm: !suggest && locked,
      });
      set(null);
      await shared.sync();
      if (suggest) ideas();
      else say("Day saved to the group itinerary.");
    });
  }
  function change(stops: Entry[]) {
    if (draft) set({ ...draft, stops, idea: undefined });
  }
  function versions(older = false) {
    void run(async () => {
      const before =
        older && history ? history[history.length - 1].version : 2147483647;
      const rows = await api("history/" + day + "?before=" + before);
      show(older ? [...(history || []), ...rows] : rows);
    });
  }
  return (
    <div className="planner">
      <small>Shared · Revision {current.version} · WIB</small>
      {message && <p role="status">{message}</p>}
      {!draft ? (
        <>
          <div className="tools">
            <button className="primary" onClick={() => start(current.stops)}>
              {plan.edit ? "Edit day" : "Suggest changes"}
            </button>
            <button
              disabled={busy}
              onClick={() => (history ? show(null) : versions())}
            >
              <History size={17} /> {history ? "Hide history" : "History"}
            </button>
            <button onClick={shared.sync}>Refresh</button>
          </div>
          {plan.proposals
            .filter((p) => p.day === day)
            .map((p) => (
              <div key={p.idea} className="variant lilac">
                <b>{p.title}</b>
                <p>Suggested by {p.author}</p>
                <button
                  onClick={() => start(p.stops, p.title.slice(0, 95), p.idea)}
                >
                  Compare
                </button>
                <button onClick={ideas}>Votes & comments</button>
              </div>
            ))}
          {history && (
            <>
              <h3>Revision history</h3>
              {history.map((r) => (
                <div key={r.version} className="variant">
                  <b>
                    v{r.version} · {r.reason}
                  </b>
                  <p>
                    {r.author} · {new Date(r.stamp * 1000).toLocaleString()}
                  </p>
                  <details>
                    <summary>View stops</summary>
                    {r.stops.map((s) => (
                      <p key={s.id}>
                        {s.time} {s.name} · {s.transport} {s.notes}
                      </p>
                    ))}
                  </details>
                  {r.version < current.version && (
                    <button
                      onClick={() =>
                        start(r.stops, "Restore revision " + r.version)
                      }
                    >
                      {r.version === current.version - 1
                        ? "Review undo"
                        : "Review restore"}
                    </button>
                  )}
                </div>
              ))}
              {history.length > 0 &&
                history[history.length - 1].version > 1 && (
                  <button disabled={busy} onClick={() => versions(true)}>
                    Older revisions
                  </button>
                )}
            </>
          )}
        </>
      ) : (
        <fieldset disabled={busy}>
          <p>
            Draft for day {day + 1} · Drafts stay in this tab until reload.
            Arrows swap time slots.
          </p>
          {draft.stops.map((s, i, all) => {
            function patch(fields: Partial<Entry>) {
              change(all.map((x) => (x === s ? { ...s, ...fields } : x)));
            }
            function move(j: number) {
              const next = all.slice();
              next[i] = { ...all[j], time: s.time };
              next[j] = { ...s, time: all[j].time };
              change(next);
            }
            return (
              <div className="variant" key={s.id}>
                <button
                  className="stopEdit"
                  onClick={() => focus(active === s.id ? "" : s.id)}
                  aria-expanded={active === s.id}
                >
                  {s.fixed && <LockKeyhole size={15} />}
                  {s.time} · {s.name || "New stop"}
                </button>
                <div className="tools">
                  <button onClick={() => focus(active === s.id ? "" : s.id)}>
                    {active === s.id ? "Done" : "Edit"}
                  </button>
                  <button
                    aria-label={"Move up " + s.name}
                    disabled={!i}
                    onClick={() => move(i - 1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    aria-label={"Move down " + s.name}
                    disabled={i === all.length - 1}
                    onClick={() => move(i + 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    aria-label={"Remove " + s.name}
                    onClick={() => change(all.filter((x) => x !== s))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                {active === s.id && (
                  <>
                    <label>
                      Place
                      <input
                        value={s.name}
                        maxLength={100}
                        onChange={(e) => patch({ name: e.target.value })}
                      />
                    </label>
                    <PlaceLookup
                      id={s.placeId}
                      choose={(placeId) => patch({ placeId })}
                    />
                    <label>
                      Time in Jakarta
                      <input
                        type="time"
                        value={s.time}
                        onChange={(e) => patch({ time: e.target.value })}
                      />
                    </label>
                    <label>
                      Transport
                      <input
                        value={s.transport}
                        maxLength={160}
                        onChange={(e) => patch({ transport: e.target.value })}
                      />
                    </label>
                    <label>
                      Notes
                      <textarea
                        value={s.notes}
                        maxLength={600}
                        onChange={(e) => patch({ notes: e.target.value })}
                      />
                    </label>
                    {owner && (
                      <label className="row">
                        <input
                          type="checkbox"
                          checked={s.fixed}
                          onChange={() => patch({ fixed: !s.fixed })}
                        />
                        Protect this stop
                      </label>
                    )}
                  </>
                )}
              </div>
            );
          })}
          <button
            className="mint"
            disabled={draft.stops.length >= 32}
            onClick={() => {
              const id = crypto.randomUUID();
              change([
                ...draft.stops,
                {
                  id,
                  name: "",
                  time: "",
                  transport: "",
                  notes: "",
                  fixed: false,
                },
              ]);
              focus(id);
            }}
          >
            <Plus size={16} />
            Add stop
          </button>
          <div className="variant blue">
            <b>Compared with revision {current.version}</b>
            {changes.map((x, i) => (
              <p key={i}>
                {x.locked ? "Protected · " : ""}
                {x.text}
              </p>
            ))}
            {!changes.length && <p>No changes yet</p>}
          </div>
          {stale && (
            <p role="alert">
              Someone changed this day. Your draft is still here. Review every
              difference before continuing.{" "}
              <button
                onClick={() =>
                  set({ ...draft, version: current.version, idea: undefined })
                }
              >
                Use latest comparison
              </button>
            </p>
          )}
          {conflict && (
            <p role="alert">
              Times overlap or run backwards. Fix the order before publishing.
            </p>
          )}
          {locked && <p>Only the trip owner can confirm protected changes.</p>}
          <label>
            Reason for change
            <input
              maxLength={95}
              placeholder="Why change the plan?"
              value={draft.reason}
              onChange={(e) => set({ ...draft, reason: e.target.value })}
            />
          </label>
          <p>
            Saving updates the itinerary immediately. Sharing a suggestion opens
            voting first. Both appear in trip activity.
          </p>
          <div className="tools">
            {plan.edit && (
              <button
                className="primary"
                disabled={!valid || conflict || (locked && !owner)}
                onClick={() => publish(false)}
              >
                {locked
                  ? "Confirm protected changes"
                  : draft.stops.length > current.stops.length
                    ? "Add to itinerary"
                    : "Save day"}
              </button>
            )}
            {!draft.idea && (
              <button
                className="lilac"
                disabled={!valid}
                onClick={() => publish(true)}
              >
                Suggest to group
              </button>
            )}
            <button
              onClick={() => {
                set(null);
                say("");
              }}
            >
              Discard draft
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
