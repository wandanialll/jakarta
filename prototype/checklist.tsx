import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "./members";
import type { GroupMember } from "./group";

/*
 * The group's checklist before the trip. Members share one list in the
 * database; anyone ticks, adds or assigns, and whoever added an item (or an
 * editor) can remove it. Guests get a sample that resets on refresh.
 */
export type Todo = {
  id: number;
  text: string;
  who: string | null;
  whoName?: string | null;
  done: boolean;
  doneBy?: string | null;
  creator: string | null;
};

const SAMPLE: Todo[] = [
  "All Indonesia arrival card, within 3 days before landing",
  "Passports valid 6+ months from 8 January",
  "eSIM bought; Grab and Gojek set up",
  "Rupiah cash for Friday night",
].map((text, i) => ({
  id: i + 1,
  text,
  who: null,
  done: i === 1,
  doneBy: i === 1 ? "You" : null,
  creator: null,
}));

export function Checklist({
  signedIn,
  group,
  editor,
}: {
  signedIn: boolean;
  group?: GroupMember[];
  editor: boolean;
}) {
  const [items, set] = useState<Todo[] | null>(signedIn ? null : SAMPLE),
    [text, type] = useState(""),
    [showDone, toggle] = useState(false),
    [error, warn] = useState("");
  const me = group?.find((g) => g.me)?.id;
  useEffect(() => {
    if (signedIn)
      api("todos")
        .then(set)
        .catch(() => warn("Checklist needs signal."));
  }, [signedIn]);
  async function send(
    path: string,
    body: object,
    local: (t: Todo[]) => Todo[],
  ) {
    warn("");
    if (!signedIn) return set((t) => local(t ?? []));
    try {
      set(await api(path, body));
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
    }
  }
  if (!items) return error ? <p role="status">{error}</p> : null;
  const open = items.filter((t) => !t.done),
    done = items.filter((t) => t.done);
  const row = (t: Todo) => (
    <div className="row todo" key={t.id}>
      <input
        type="checkbox"
        aria-label={t.text}
        checked={t.done}
        onChange={() =>
          send("todos/" + t.id, { op: t.done ? "undo" : "done" }, (all) =>
            all.map((x) =>
              x.id === t.id ? { ...x, done: !t.done, doneBy: "You" } : x,
            ),
          )
        }
      />
      <span className="grow">
        {t.text}
        <small>
          {t.done
            ? "Done" + (t.doneBy ? " by " + t.doneBy : "")
            : t.whoName
              ? t.whoName
              : ""}
        </small>
      </span>
      {!t.done && group && (
        <select
          aria-label={"Who does " + t.text}
          value={t.who ?? ""}
          onChange={(e) =>
            send(
              "todos/" + t.id,
              { op: "assign", who: e.target.value || null },
              (all) =>
                all.map((x) =>
                  x.id === t.id
                    ? {
                        ...x,
                        who: e.target.value || null,
                        whoName: group.find((g) => g.id === e.target.value)
                          ?.name,
                      }
                    : x,
                ),
            )
          }
        >
          <option value="">Anyone</option>
          {group.map((g) => (
            <option key={g.id} value={g.id}>
              {g.me ? "Me" : g.name}
            </option>
          ))}
        </select>
      )}
      {(!signedIn || editor || (me && t.creator === me)) && (
        <button
          aria-label={"Remove " + t.text}
          onClick={() =>
            send("todos/" + t.id, { op: "remove" }, (all) =>
              all.filter((x) => x.id !== t.id),
            )
          }
        >
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
  return (
    <article className="checklist">
      <div className="between section">
        <h2 className="label">
          Before we go · {done.length} of {items.length} done
        </h2>
      </div>
      {!signedIn && (
        <p className="notice lilac">Sample checklist · resets on refresh</p>
      )}
      {open.map(row)}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t) return;
          type("");
          void send("todos", { text: t }, (all) => [
            ...all,
            {
              id: Date.now(),
              text: t,
              who: null,
              done: false,
              creator: null,
            },
          ]);
        }}
      >
        <input
          aria-label="Add to the checklist"
          placeholder="Add something to do"
          maxLength={200}
          value={text}
          onChange={(e) => type(e.target.value)}
        />
        <button type="submit" aria-label="Add" disabled={!text.trim()}>
          <Plus size={18} />
        </button>
      </form>
      {done.length > 0 && (
        <button onClick={() => toggle(!showDone)}>
          {showDone ? "Hide done" : `Show done (${done.length})`}
        </button>
      )}
      {showDone && done.map(row)}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
