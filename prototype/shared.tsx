import type { GroupMember } from "./group";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { GitBranch, History, Plus, Trash2, X } from "lucide-react";
import { api } from "./members";
import { offline } from "./offline";
import { PlaceField } from "./place";
import type { Counts } from "./stopVote";
import {
  after,
  apply,
  Clash,
  compare,
  describe,
  same,
  type Entry,
  type Op,
} from "./stops";
export type { Entry, Op } from "./stops";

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
  group?: GroupMember[];
  proposals: Proposal[];
};
export function usePlan(enabled: boolean) {
  const [data, set] = useState<Plan | null>(null),
    [error, warn] = useState("");
  const seq = useRef(0);
  async function sync() {
    const n = ++seq.current;
    try {
      const r = await api("plan");
      if (n === seq.current) {
        offline.update(r.days);
        set((old) => (JSON.stringify(old) === JSON.stringify(r) ? old : r));
        warn("");
      }
    } catch (e) {
      if ((e as { status?: number }).status === 401 && offline.copy())
        void offline.clear();
      if (n === seq.current)
        warn(
          e instanceof TypeError
            ? "No signal. Showing the last plan loaded."
            : "Shared plan unavailable. Showing the last loaded itinerary. " +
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
  return { data, error, sync };
}
type Shared = ReturnType<typeof usePlan>;
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function Members({
  shared,
  removable,
}: {
  shared: Shared;
  removable: boolean;
}) {
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  if (!shared.data?.people.length) return null;
  async function run(path: string, data: object) {
    wait(true);
    warn("");
    try {
      await api(path, data);
      await shared.sync();
    } catch (e) {
      warn(text(e));
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <h2>Members</h2>
      <small>Editors change the itinerary. Everyone else suggests.</small>
      {shared.data.people.map((p) => (
        <div key={p.id} className="row">
          <b className="grow">{p.name}</b>
          <label className="inline">
            Editor
            <input
              type="checkbox"
              role="switch"
              aria-label={p.name + " is an editor"}
              disabled={busy}
              checked={p.edit}
              onChange={() => run("editor", { id: p.id, enabled: !p.edit })}
            />
          </label>
          {removable && (
            <button
              aria-label={"Remove " + p.name}
              disabled={busy}
              onClick={() =>
                confirm(
                  `Remove ${p.name} from the trip? They’re signed out everywhere and need a new invitation to come back. Their ideas, comments and shared costs stay under their name.`,
                ) && run("members/remove", { id: p.id })
              }
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

/**
 * Save one change on top of whatever the day is now. Returns false if the
 * owner backed out of a protected change.
 */
export async function saveStop(
  day: number,
  op: Op,
  o: { owner: boolean; suggest?: boolean; agreed?: boolean },
): Promise<{ idea?: number } | false> {
  let agreed = !!o.agreed;
  for (let tries = 0; ; tries++) {
    const current = ((await api("plan")) as Plan).days[day];
    const stops = apply(current.stops, op);
    const locked = compare(current.stops, stops).some((x) => x.locked);
    if (locked && !o.suggest) {
      if (!o.owner)
        throw Error("This affects a protected stop. Only the owner can do it.");
      if (
        !agreed &&
        !confirm("This affects a protected stop. Check flights and lodging.")
      )
        return false;
      agreed = true;
    }
    try {
      return await api("plan", {
        day,
        version: current.version,
        stops,
        reason: describe(op, o.suggest),
        suggest: !!o.suggest,
        confirm: locked && !o.suggest,
      });
    } catch (e) {
      // Someone saved in between: take their version and try again.
      if ((e as { status?: number }).status !== 409 || tries > 1) throw e;
    }
  }
}

/** A dialog that rises from the bottom on phones. */
export function Sheet({
  title,
  leave,
  children,
}: {
  title: string;
  leave: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== ref.current) return;
        e.preventDefault();
        leave();
      }}
    >
      <div className="between">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={leave}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export type Target = { day: number; stop?: Entry; suggest: boolean };
const blank = (): Entry => ({
  id: crypto.randomUUID(),
  name: "",
  time: "",
  transport: "",
  notes: "",
  fixed: false,
});

type StopProps = {
  target: Target;
  label: string;
  shared: Shared;
  owner: boolean;
  close: () => void;
  saved?: (op: Op) => void;
  suggested?: (problem?: string) => void;
};
/** What a form holds, so its sheet knows whether closing loses anything. */
export type Held = { busy: boolean; dirty: boolean };
const EMPTY: Held = { busy: false, dirty: false };
export const mayLeave = (h: Held) =>
  !h.busy && (!h.dirty || confirm("Discard what you typed?"));

/** Add, edit or suggest one stop. */
export function StopSheet(p: StopProps) {
  const held = useRef(EMPTY);
  const { stop, suggest } = p.target;
  const title = suggest
    ? stop
      ? "Suggest a change"
      : "Suggest a stop · " + p.label
    : stop
      ? "Edit stop"
      : "New stop · " + p.label;
  return (
    <Sheet title={title} leave={() => mayLeave(held.current) && p.close()}>
      <StopForm {...p} held={held} />
    </Sheet>
  );
}

/** Give a place from Ideas its day and time. */
export function PlanSheet({
  start,
  dates,
  first,
  ...p
}: Pick<StopProps, "shared" | "owner" | "close"> & {
  start: Partial<Entry>;
  dates: string[];
  first: number;
  saved: (day: number, op: Op) => void;
}) {
  const held = useRef(EMPTY);
  const [day, pick] = useState(first);
  return (
    <Sheet
      title="Add to plan"
      leave={() => mayLeave(held.current) && p.close()}
    >
      <span className="fieldLabel">Day</span>
      <div className="tabs" role="group" aria-label="Day">
        {dates.map((d, i) => (
          <button
            key={d}
            aria-pressed={i === day}
            onClick={() => held.current.busy || pick(i)}
          >
            {d}
          </button>
        ))}
      </div>
      <StopForm
        shared={p.shared}
        owner={p.owner}
        close={p.close}
        target={{ day, suggest: false }}
        label={dates[day]}
        start={start}
        held={held}
        saved={(op) => p.saved(day, op)}
      />
    </Sheet>
  );
}

/** The fields and saving for one stop, the same in every sheet that has one. */
function StopForm({
  target,
  label,
  shared,
  owner,
  close,
  saved,
  suggested,
  held,
  start,
}: StopProps & { held: RefObject<Held>; start?: Partial<Entry> }) {
  const { day, suggest } = target;
  const [was, rebase] = useState(target.stop),
    [f, set] = useState<Entry>(() => target.stop ?? { ...blank(), ...start }),
    [why, explain] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [clash, meet] = useState<{ theirs?: Entry; by: string } | null>(null);
  const stops = shared.data?.days[day].stops ?? [];
  const now: Entry = {
    ...f,
    name: f.name.trim(),
    transport: f.transport.trim(),
    notes: f.notes.trim(),
  };
  const [initial] = useState(f);
  const dirty = !same(was ?? initial, now);
  const taken = stops.find((s) => s.id !== f.id && s.time === f.time);
  const before = after(stops, f.time, f.id);
  const ready = now.name && now.time && dirty && !taken && !busy && !clash;
  const patch = (x: Partial<Entry>) => set({ ...f, ...x });
  held.current = {
    busy,
    dirty: dirty || !!why.trim(),
  };
  async function send(op: Op) {
    wait(true);
    warn("");
    try {
      const r = await saveStop(day, op, { owner, suggest });
      if (!r) return;
      await shared.sync();
      if (!suggest) return saved?.(op);
      let problem: string | undefined;
      if (why.trim() && r.idea)
        await api(`ideas/${r.idea}/comment`, { body: why.trim() }).catch(
          () =>
            (problem =
              "Suggestion shared, but your reason didn’t save. Add it as a comment."),
        );
      suggested?.(problem);
    } catch (e) {
      if (e instanceof Clash) {
        await shared.sync();
        const by = await api("history/" + day)
          .then((rows: Revision[]) => rows[0]?.author)
          .catch(() => "");
        meet({ theirs: e.theirs, by: by || "Someone" });
      } else warn(text(e));
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <PlaceField name={f.name} id={f.placeId} change={patch} />
      <div className="pair">
        <label>
          Time
          <input
            type="time"
            value={f.time}
            onChange={(e) => patch({ time: e.target.value })}
          />
        </label>
        <label>
          Getting there
          <input
            value={f.transport}
            maxLength={160}
            placeholder="Walk, Grab…"
            onChange={(e) => patch({ transport: e.target.value })}
          />
        </label>
      </div>
      {taken ? (
        <small role="alert">
          {taken.name} is already at {taken.time}. Pick another time.
        </small>
      ) : (
        f.time && (
          <small>{before ? "After " + before.name : "First stop"}</small>
        )
      )}
      <label>
        Note
        <textarea
          rows={2}
          value={f.notes}
          maxLength={600}
          placeholder="Optional"
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      {suggest && (
        <label>
          Why
          <input
            value={why}
            maxLength={300}
            placeholder="Optional"
            onChange={(e) => explain(e.target.value)}
          />
        </label>
      )}
      {was && owner && !suggest && (
        <label className="row">
          <span className="grow">
            Protected
            <small>Only you can change it</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Protected"
            checked={f.fixed}
            onChange={() => patch({ fixed: !f.fixed })}
          />
        </label>
      )}
      {suggest && (
        <p className="notice lilac">
          Goes to Ideas for a vote. An editor adds it.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {clash && (
        <div className="notice peach" role="alert">
          {clash.theirs ? (
            <>
              <b>{clash.by} just changed this day.</b> This stop is now{" "}
              {clash.theirs.time} · {clash.theirs.name}
              {clash.theirs.transport && " · " + clash.theirs.transport}
              {clash.theirs.notes && " · " + clash.theirs.notes}
              <div className="tools">
                <button
                  onClick={() => {
                    rebase(clash.theirs);
                    meet(null);
                  }}
                >
                  Keep mine
                </button>
                <button
                  onClick={() => {
                    rebase(clash.theirs);
                    set(clash.theirs!);
                    meet(null);
                  }}
                >
                  Use theirs
                </button>
              </div>
            </>
          ) : (
            <>
              <b>{clash.by} just changed this day.</b> This stop was removed.
              <div className="tools">
                <button
                  onClick={() => {
                    rebase(undefined);
                    meet(null);
                  }}
                >
                  Add it back
                </button>
                <button onClick={close}>Leave it out</button>
              </div>
            </>
          )}
        </div>
      )}
      <div className="actions">
        {was && (
          <button
            className="danger"
            disabled={busy || !!clash || stops.length < 2}
            onClick={() => send({ kind: "remove", was })}
          >
            <Trash2 size={16} /> {suggest ? "Suggest removing" : "Remove"}
          </button>
        )}
        <button
          className="primary"
          disabled={!ready}
          onClick={() =>
            send(was ? { kind: "edit", was, now } : { kind: "add", now })
          }
        >
          {busy
            ? "Saving…"
            : suggest
              ? "Suggest"
              : was
                ? "Save"
                : "Add to " + label}
        </button>
      </div>
    </fieldset>
  );
}

type Review = { title: string; stops: Entry[]; reason: string; idea?: number };

/** A whole-day change, from a suggestion or from History, shown before saving. */
function ReviewSheet({
  review,
  day,
  shared,
  owner,
  close,
  done,
  ideas,
}: {
  review: Review;
  day: number;
  shared: Shared;
  owner: boolean;
  close: () => void;
  done: (text: string) => void;
  ideas: () => void;
}) {
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  const plan = shared.data!,
    current = plan.days[day];
  // A suggestion follows the live day, so it stays right while this is open.
  const stops = review.idea
    ? plan.proposals.find((p) => p.idea === review.idea)?.stops
    : review.stops;
  const changes = compare(current.stops, stops ?? current.stops);
  const locked = changes.some((x) => x.locked);
  async function send(suggest: boolean) {
    if (
      !suggest &&
      locked &&
      !confirm("This affects a protected stop. Check flights and lodging.")
    )
      return;
    wait(true);
    warn("");
    try {
      await api("plan", {
        day,
        version: current.version,
        stops,
        reason: review.reason,
        suggest,
        confirm: !suggest && locked,
        ...(suggest ? {} : { idea: review.idea }),
      });
      await shared.sync();
      if (suggest) ideas();
      else done(review.idea ? "Added to the itinerary" : "Day restored");
    } catch (e) {
      warn(text(e));
      await shared.sync();
    } finally {
      wait(false);
    }
  }
  return (
    <Sheet title={review.title} leave={close}>
      <p>What changes:</p>
      <ul className="changes">
        {changes.map((x, i) => (
          <li key={i}>
            {x.locked ? "Protected · " : ""}
            {x.text}
          </li>
        ))}
        {!changes.length && (
          <li>
            {stops
              ? "Nothing. The day already looks like this."
              : "This no longer fits. The stop has changed since."}
          </li>
        )}
      </ul>
      {locked && plan.edit && !owner && (
        <p>Only the trip owner can change protected stops.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {review.idea && (
          <button disabled={busy} onClick={ideas}>
            Votes & comments
          </button>
        )}
        {plan.edit ? (
          <button
            className="primary"
            disabled={busy || !changes.length || (locked && !owner)}
            onClick={() => send(false)}
          >
            {review.idea ? "Add to itinerary" : "Restore"}
          </button>
        ) : (
          !review.idea && (
            <button
              className="primary"
              disabled={busy || !changes.length}
              onClick={() => send(true)}
            >
              Suggest to group
            </button>
          )
        )}
      </div>
    </Sheet>
  );
}

/** The shared day: open suggestions, its stops (children), then its actions. */
export function DayPlan({
  shared,
  day,
  owner,
  add,
  done,
  ideas,
  children,
}: {
  shared: Shared;
  day: number;
  owner: boolean;
  add: () => void;
  done: (text: string) => void;
  ideas: () => void;
  children: ReactNode;
}) {
  const [history, show] = useState<Revision[] | null>(null),
    [review, open] = useState<Review | null>(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const plan = shared.data;
  const version = plan?.days[day].version;
  async function versions(before = 2147483647) {
    wait(true);
    warn("");
    try {
      const rows = await api("history/" + day + "?before=" + before);
      show((old) => (before === 2147483647 ? rows : [...(old ?? []), ...rows]));
    } catch (e) {
      warn(text(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (history) void versions();
  }, [version]);
  if (!plan)
    return shared.error ? (
      <>{children}</>
    ) : (
      <p role="status">Loading the shared day…</p>
    );
  return (
    <div className="planner">
      {plan.proposals
        .filter((p) => p.day === day)
        .map((p) => (
          <button
            key={p.idea}
            className="proposal lilac"
            onClick={() =>
              open({
                title: p.title,
                stops: p.stops,
                reason: p.title.slice(0, 95),
                idea: p.idea,
              })
            }
          >
            <GitBranch size={16} />
            <span className="grow">
              {p.title.replace(/^Day \d · /, "")}
              <small>{p.author} suggests</small>
            </span>
            Review
          </button>
        ))}
      {children}
      <div className="tools">
        <button disabled={plan.days[day].stops.length >= 32} onClick={add}>
          <Plus size={16} /> {plan.edit ? "Add stop" : "Suggest a stop"}
        </button>
        <button
          disabled={busy}
          aria-expanded={!!history}
          onClick={() => (history ? show(null) : versions())}
        >
          <History size={16} /> History
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {history && (
        <section aria-label="History">
          {history.map((r) => (
            <div key={r.version} className="row">
              <div className="grow">
                <b>{r.reason}</b>
                <small>
                  {r.author} · {new Date(r.stamp * 1000).toLocaleString()}
                </small>
                <details>
                  <summary>{r.stops.length} stops</summary>
                  {r.stops.map((s) => (
                    <small key={s.id}>
                      {s.time} {s.name}
                    </small>
                  ))}
                </details>
              </div>
              {r.version < version! ? (
                <button
                  aria-label={"Restore revision " + r.version}
                  onClick={() =>
                    open({
                      title: "Restore this day",
                      stops: r.stops,
                      reason: "Restored revision " + r.version,
                    })
                  }
                >
                  Restore
                </button>
              ) : (
                <small>Now</small>
              )}
            </div>
          ))}
          {history.length > 0 && history[history.length - 1].version > 1 && (
            <button
              disabled={busy}
              onClick={() => versions(history[history.length - 1].version)}
            >
              Older
            </button>
          )}
        </section>
      )}
      {review && (
        <ReviewSheet
          review={review}
          day={day}
          shared={shared}
          owner={owner}
          close={() => open(null)}
          done={(t) => {
            open(null);
            done(t);
          }}
          ideas={ideas}
        />
      )}
    </div>
  );
}

/** Catalogue states for changing a stop. Static: nothing here saves. */
export function StopSamples() {
  const [on, flip] = useState(true);
  return (
    <>
      <h2>Changing a stop</h2>
      <button className="proposal lilac">
        <GitBranch size={16} />
        <span className="grow">
          Add Sate Khas Senayan, 21:45
          <small>Hakim suggests</small>
        </span>
        Review
      </button>
      <label className="row">
        <span className="grow">
          Protected
          <small>Only you can change it</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Protected"
          checked={on}
          onChange={() => flip(!on)}
        />
      </label>
      <small role="alert">
        BNI City station is already at 20:00. Pick another time.
      </small>
      <div className="notice peach">
        <b>Hakim just changed this day.</b> This stop is now 20:10 · BNI City
        station
        <div className="tools">
          <button>Keep mine</button>
          <button>Use theirs</button>
        </div>
      </div>
      <div className="actions">
        <button className="danger">
          <Trash2 size={16} /> Remove
        </button>
        <button className="primary">Save</button>
      </div>
    </>
  );
}
