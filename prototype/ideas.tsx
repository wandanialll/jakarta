import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  GitBranch,
  Heart,
  MessageCircle,
  Trash2,
} from "lucide-react";
import type { Idea } from "./members";
import { interpret } from "./interpret";
import { Sheet } from "./shared";

const SHOWN = 2;

/** The API's decision line, in the traveller's words. */
function status(decision: string) {
  if (decision.startsWith("Applied"))
    return { tone: "mint", Icon: Check, text: "Added to the plan" };
  if (decision.startsWith("Open"))
    return { tone: "lilac", Icon: GitBranch, text: "Suggested change" };
  return { tone: "", Icon: GitBranch, text: "Day has changed" };
}

/**
 * One idea, one card. The idea speaks first; comments are small bubbles
 * nested under it, newest two unless opened.
 */
export function IdeaCard({
  idea,
  dates,
  busy,
  vote,
  comment,
  remove,
  review,
}: {
  idea: Idea;
  dates: string[];
  busy: boolean;
  vote: () => void;
  comment: (body: string, done: () => void) => void;
  remove?: () => void;
  review?: () => void;
}) {
  const [writing, write] = useState(false),
    [all, expand] = useState(false),
    [body, type] = useState("");
  // Suggested changes are titled "Day 2 · …" and list the whole day.
  const [, n, rest] =
    (idea.decision && idea.title.match(/^Day (\d) · (.+)$/s)) || [];
  const title = rest ?? idea.title;
  const by = [idea.author, n && dates[Number(n) - 1]]
    .filter(Boolean)
    .join(" · ");
  const state = idea.decision ? status(idea.decision) : null;
  const total = idea.comments.length;
  const shown = all ? idea.comments : idea.comments.slice(-SHOWN);
  return (
    <article className="idea card" aria-label={title}>
      <div className="ideaHead">
        <div className="grow">
          <h2>{title}</h2>
          {by && <small>{by}</small>}
        </div>
        {remove && (
          <button
            aria-label={"Delete " + idea.title}
            disabled={busy}
            onClick={remove}
          >
            <Trash2 size={17} />
          </button>
        )}
      </div>
      {state && (
        <span className={"pill " + state.tone}>
          <state.Icon size={14} /> {state.text}
        </span>
      )}
      {idea.details &&
        (n ? (
          <details>
            <summary>Full day</summary>
            <p>{idea.details}</p>
          </details>
        ) : (
          <p>{idea.details}</p>
        ))}
      <div className="tools">
        <button
          className={idea.vote ? "peach" : ""}
          aria-pressed={idea.vote}
          disabled={busy}
          onClick={vote}
        >
          <Heart size={16} fill={idea.vote ? "currentColor" : "none"} />
          {idea.vote ? "Voted" : "Vote"} · {idea.count ?? Number(idea.vote)}
        </button>
        <button aria-expanded={writing} onClick={() => write(!writing)}>
          <MessageCircle size={16} /> Comment
        </button>
        {review && (
          <button className="lilac" onClick={review}>
            Review <ArrowRight size={16} />
          </button>
        )}
      </div>
      {(total > 0 || writing) && (
        <section className="comments" aria-label={"Comments on " + title}>
          {total > SHOWN && (
            <button className="more" onClick={() => expand(!all)}>
              {all ? "Show fewer" : `Show all ${total} comments`}
            </button>
          )}
          {shown.map((c, i) => (
            <div className="comment" key={total - shown.length + i}>
              <span className="face" aria-hidden="true">
                {c.author.slice(0, 1).toUpperCase()}
              </span>
              <p>
                <b>{c.author}</b>
                {c.body}
              </p>
            </div>
          ))}
          {writing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (body.trim())
                  comment(body.trim(), () => {
                    type("");
                    write(false);
                  });
              }}
            >
              <input
                autoFocus
                aria-label="Your comment"
                placeholder="Add a comment"
                value={body}
                onChange={(e) => type(e.target.value)}
              />
              <button disabled={busy || !body.trim()}>Post</button>
            </form>
          )}
        </section>
      )}
    </article>
  );
}

/**
 * Share an idea. One line is enough. Pasting a chatbot's answer, a trial link
 * or JSON into the first field fills in both.
 */
export function IdeaSheet({
  guest,
  close,
  send,
}: {
  guest: boolean;
  close: () => void;
  send: (
    idea: { title: string; details: string },
    nonce: string,
  ) => Promise<void>;
}) {
  const [f, set] = useState({ title: "", details: "" }),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  // The same words retried after a dropped connection stay one idea.
  const last = useRef({ key: "", nonce: "" });
  const idea = { title: f.title.trim(), details: f.details.trim() };
  function leave() {
    if (busy) return;
    if (!(idea.title || idea.details) || confirm("Discard what you typed?"))
      close();
  }
  async function submit() {
    if (!idea.title || busy) return;
    const key = JSON.stringify(idea);
    if (last.current.key !== key)
      last.current = { key, nonce: crypto.randomUUID() };
    wait(true);
    warn("");
    try {
      await send(idea, last.current.nonce);
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
      wait(false);
    }
  }
  return (
    <Sheet title="New idea" leave={leave}>
      <fieldset disabled={busy}>
        <label>
          What’s the idea?
          <input
            value={f.title}
            maxLength={120}
            placeholder="Coffee near Monas"
            onChange={(e) => set({ ...f, title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void submit();
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text").trim();
              if (idea.title || idea.details) return;
              if (!/\n|^\{|^#v=|contribute\.html#/.test(text)) return;
              try {
                const read = interpret(text);
                e.preventDefault();
                set({
                  title: read.title,
                  details: read.details.slice(0, 12000),
                });
              } catch {
                // Not something we can read: paste it as it is.
              }
            }}
          />
        </label>
        <label>
          Details
          <textarea
            rows={3}
            value={f.details}
            maxLength={12000}
            placeholder="Optional: a link, price or why"
            onChange={(e) => set({ ...f, details: e.target.value })}
          />
        </label>
        <p className="notice lilac">
          {guest
            ? "Sample only. Nothing is shared."
            : "Everyone can vote and comment. The plan doesn’t change."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button
            className="primary"
            disabled={!idea.title || busy}
            onClick={submit}
          >
            {busy ? "Sharing…" : guest ? "Add to preview" : "Share with group"}
          </button>
        </div>
      </fieldset>
    </Sheet>
  );
}

/** Catalogue examples. Nothing here saves. */
export function IdeaSamples({ dates }: { dates: string[] }) {
  const none = () => {};
  const base = { vote: false, details: "", comments: [] };
  const say = (author: string, body: string) => ({ author, body });
  return (
    <>
      {(
        [
          {
            ...base,
            title: "Nasi padang after the museum?",
            author: "Hakim",
            details: "Somewhere near Merdeka Square.",
            vote: true,
            count: 3,
            comments: [
              say("Nur", "Yes please"),
              say("Aisyah", "Is there one with air-con?"),
              say("Hakim", "Pagi Sore on Sabang has it. Walkable too."),
            ],
          },
          {
            ...base,
            title: "Day 2 · Add Sate Khas Senayan, 21:45",
            author: "Aisyah",
            details: "18:15 · Dinner\n21:45 · Sate Khas Senayan",
            decision: "Open alternative",
            count: 0,
          },
        ] as Idea[]
      ).map((idea) => (
        <IdeaCard
          key={idea.title}
          idea={idea}
          dates={dates}
          busy={false}
          vote={none}
          comment={none}
          remove={none}
          review={idea.decision ? none : undefined}
        />
      ))}
    </>
  );
}
