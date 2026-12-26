import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { offline, useOffline, when } from "./offline";
import type { Entry } from "./stops";
import { clock, hhmm, leaveBy, minutes, position, span } from "./clock";

/** The time now, kept fresh while the app is on screen. */
export function useNow() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) set(Date.now());
    };
    const id = setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

type Stop = { name: string; time: string; transport?: string };

/** Home during the trip: what's next, when to leave, then the rest of today. */
export function Today<S extends Stop>({
  stops,
  minute,
  date,
  title,
  color,
  rows,
  maps,
  open,
  tomorrow,
  late,
}: {
  stops: S[];
  minute: number;
  date: string;
  title: string;
  color: string;
  rows: (stops: S[]) => ReactNode;
  maps: (stop: S) => string;
  open: (stop: S) => void;
  tomorrow?: S;
  /** Editors: move the rest of today later for everyone. */
  late?: (by: number) => void;
}) {
  const { now, next } = position(stops, minute);
  const stop = stops[next];
  const leave = leaveBy(stops, next);
  return (
    <section aria-label="Today">
      <small>
        {date} · {clock(minute)} WIB
      </small>
      <h1>{title}</h1>
      {stop ? (
        <div className={"upNext " + color}>
          <span className="label">
            Next · in {span(minutes(stop.time) - minute)}
          </span>
          <h2>
            {hhmm(stop.time)} {stop.name}
          </h2>
          {(leave !== null || stop.transport) && (
            <p>
              {leave !== null && (
                <b>
                  {leave <= minute ? "Leave now" : "Leave by " + clock(leave)}
                </b>
              )}
              {leave !== null && stop.transport && " · "}
              {stop.transport}
            </p>
          )}
          <div className="actions">
            <button onClick={() => open(stop)}>Details</button>
            <a
              className="primary"
              href={maps(stop)}
              target="_blank"
              rel="noreferrer"
            >
              Google Maps <ExternalLink size={16} />
            </a>
          </div>
          {late && (
            <div className="late">
              <small>Running late?</small>
              {[15, 30, 60].map((by) => (
                <button key={by} onClick={() => late(by)}>
                  +{span(by)}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p>Nothing else planned today.</p>
      )}
      {now >= 0 && (
        <article>
          <h2 className="label">{stop ? "Now" : "Last stop"}</h2>
          {rows([stops[now]])}
        </article>
      )}
      {next >= 0 && next + 1 < stops.length && (
        <article>
          <h2 className="label">Later today</h2>
          {rows(stops.slice(next + 1))}
        </article>
      )}
      {!stop && tomorrow && (
        <p>
          Tomorrow starts at {hhmm(tomorrow.time)}, {tomorrow.name}.
        </p>
      )}
    </section>
  );
}

/** Turn the copy on this device on or off, and say whether it is ready. */
export function OfflineSwitch({ days }: { days?: { stops: Entry[] }[] }) {
  const { copy, ready } = useOffline();
  return (
    <OfflineRow
      on={!!copy}
      disabled={!copy && !days}
      status={
        ready === "no"
          ? copy
            ? "Not ready yet. Trying again."
            : "This browser can’t save it."
          : !copy
            ? "Read the plan without signal"
            : ready === "saving"
              ? "Saving…"
              : "Saved " + when(copy.at)
      }
      flip={() => (copy ? void offline.clear() : days && offline.turnOn(days))}
    />
  );
}
function OfflineRow({
  on,
  status,
  disabled,
  flip,
}: {
  on: boolean;
  status: string;
  disabled?: boolean;
  flip: () => void;
}) {
  return (
    <label className="row">
      <span className="grow">
        Keep plan on this device
        <small role="status">{status}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label="Keep plan on this device"
        disabled={disabled}
        checked={on}
        onChange={flip}
      />
    </label>
  );
}

/** Catalogue states. Nothing here is saved. */
export function TodaySamples<S extends Stop>(p: {
  stops: S[];
  rows: (stops: S[]) => ReactNode;
  maps: (stop: S) => string;
  open: (stop: S) => void;
}) {
  const [at, move] = useState("17:10"),
    [on, flip] = useState(true);
  return (
    <>
      <h2>Today</h2>
      <div className="tabs" role="group" aria-label="Time of day">
        {["07:30", "17:10", "18:10", "22:00"].map((t) => (
          <button key={t} aria-pressed={t === at} onClick={() => move(t)}>
            {t}
          </button>
        ))}
      </div>
      <Today
        {...p}
        minute={minutes(at)}
        date="Sat 9 Jan"
        title="Merdeka Square"
        color="peach"
        tomorrow={p.stops[0]}
      />
      <p className="notice lilac" role="status">
        No signal · Plan saved 14:10
      </p>
      <OfflineRow
        on={on}
        status={on ? "Saved 14:10" : "Read the plan without signal"}
        flip={() => flip(!on)}
      />
    </>
  );
}
