import { useState } from "react";
import {
  ArrowRight,
  Check,
  GitBranch,
  Heart,
  MessageCircle,
  Trash2,
} from "lucide-react";
import type { Idea } from "./members";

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
