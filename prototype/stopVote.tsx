import { useState } from "react";
import { api } from "./members";
export type Counts = { yes: number; no: number; mine: number };
export function StopVote({
  day,
  id,
  version,
  counts,
  sync,
}: {
  day: number;
  id: string;
  version: number;
  counts?: Counts;
  sync: () => Promise<void>;
}) {
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  async function cast(value: number) {
    wait(true);
    say("");
    try {
      await api("reaction", {
        day,
        stop: id,
        version,
        value: counts?.mine === value ? 0 : value,
      });
      await sync();
    } catch (e) {
      say(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      <h3>How does this stop work for you?</h3>
      <div className="tools">
        <button
          className="mint"
          aria-pressed={counts?.mine === 1}
          disabled={busy}
          onClick={() => cast(1)}
        >
          Support · {counts?.yes || 0}
        </button>
        <button
          className="peach"
          aria-pressed={counts?.mine === -1}
          disabled={busy}
          onClick={() => cast(-1)}
        >
          Concern · {counts?.no || 0}
        </button>
      </div>
      <p>
        Advisory only. Tap again to withdraw. Changes to this stop reset votes.
      </p>
      <p role="status">{msg}</p>
    </div>
  );
}
