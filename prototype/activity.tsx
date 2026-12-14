import { createPortal } from "react-dom";
import { useState, useEffect } from "react";
import { Bell, RefreshCw } from "lucide-react";
import { api } from "./members";
const home = new URL("./", document.baseURI);
const registration =
  "serviceWorker" in navigator
    ? navigator.serviceWorker
        .register(new URL("sw.js", home), {
          scope: home.pathname,
          updateViaCache: "none",
        })
        .catch(() => null)
    : Promise.resolve(null);
export function Updates() {
  const [ready, set] = useState(false),
    [msg, say] = useState("");
  async function check(manual = false) {
    try {
      const url = new URL("./", home);
      url.searchParams.set("check", String(Date.now()));
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw Error();
      const html = await response.text();
      const script = document
        .querySelector<HTMLScriptElement>("script[type=module][src]")
        ?.getAttribute("src");
      if (!script || !html.includes('type="module"')) throw Error();
      const css = document
        .querySelector('link[rel=stylesheet][href*="assets/"]')
        ?.getAttribute("href");
      const changed =
        !html.includes('src="' + script + '"') ||
        !!(css && !html.includes('href="' + css + '"'));
      set(changed);
      if (manual) say(changed ? "" : "You're up to date.");
      void registration.then((r) => r?.update()).catch(() => {});
    } catch {
      if (manual) say("Couldn’t check for updates. Try again online.");
    }
  }
  useEffect(() => {
    function resume() {
      if (!document.hidden) void check();
    }
    resume();
    const id = setInterval(resume, 180000);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(id);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  return ready ? (
    <div role="status" className="updateBar mint">
      New version available · Save drafts first.
      <button
        className="primary"
        onClick={() => {
          if (
            confirm(
              "Reload Jakarta? Unsaved drafts and temporary wallet entries will be lost.",
            )
          ) {
            const next = new URL(location.href);
            next.searchParams.set("v", String(Date.now()));
            location.replace(next);
          }
        }}
      >
        Update now
      </button>
    </div>
  ) : (
    <div className="checkBuild">
      <button onClick={() => check(true)}>
        <RefreshCw size={15} />
        Check for updates
      </button>
      <small role="status">{msg}</small>
    </div>
  );
}
type EventRow = {
  id: number;
  kind: string;
  text: string;
  author: string;
  mine: boolean;
  day: number | null;
  idea: number | null;
  stamp: number;
};
type Feed = {
  events: EventRow[];
  publicKey: string;
  enabled: boolean;
  seen: number;
};
export function Activity({
  open,
  go,
  visit,
}: {
  open: boolean;
  go: () => void;
  visit: (day: number | null) => void;
}) {
  const [mount, target] = useState<HTMLElement | null>(null);
  useEffect(() => target(document.getElementById("feed")), []);
  const [feed, set] = useState<Feed>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [local, detected] = useState(false);
  async function load() {
    try {
      const f: Feed = await api("activity");
      set(f);
      if (open && f.events.some((x) => x.id > f.seen))
        await api("activity/read", {});
    } catch {
      say("Couldn’t load activity. Check your sign-in and connection.");
    }
  }
  useEffect(() => {
    void load();
    function sync() {
      if (!document.hidden) void load();
    }
    function message(e: MessageEvent) {
      if (e.data === "activity") go();
    }
    const id = setInterval(sync, 15000);
    navigator.serviceWorker?.addEventListener("message", message);
    document.addEventListener("visibilitychange", sync);
    void registration
      .then((r) => r?.pushManager?.getSubscription())
      .then((s) => detected(!!s))
      .catch(() => {});
    return () => {
      clearInterval(id);
      navigator.serviceWorker?.removeEventListener("message", message);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [open]);
  const enabled = !!(local && feed?.enabled);
  async function toggle() {
    wait(true);
    say("");
    try {
      if (!enabled && (await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications for Jakarta in your device settings.");
      const reg = await registration;
      if (!reg || !feed?.publicKey) throw Error("Web Push is unavailable.");
      const existing = await reg.pushManager.getSubscription();
      if (enabled) {
        await api("push/off", {});
        await existing?.unsubscribe();
        detected(false);
      } else {
        const sub =
          existing ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: feed.publicKey,
          }));
        await api("push", { endpoint: sub.endpoint, keys: sub.toJSON().keys });
        detected(true);
      }
      await load();
      say(enabled ? "Notifications off" : "Notifications on for this browser");
    } catch (e) {
      say(String(e));
    } finally {
      wait(false);
    }
  }
  const unread =
    feed?.events.filter((e) => !e.mine && e.id > feed.seen).length || 0;
  if (!open)
    return (
      <button
        aria-label={"Activity" + (unread ? " · " + unread + " new" : "")}
        onClick={go}
        className="bell"
      >
        <Bell size={20} />
        {unread > 0 && <b>{unread}</b>}
      </button>
    );
  return (
    <>
      <button aria-label="Close activity" onClick={() => visit(-1)}>
        Close
      </button>
      {mount &&
        createPortal(
          <section className="activityPanel">
            <article className="mint">
              <h2>Trip activity</h2>
              <p>
                Optional alerts for other members’ changes, suggestions,
                comments and votes. Lock screens show a generic message.
              </p>
              {feed?.publicKey &&
              "PushManager" in window &&
              "Notification" in window &&
              "serviceWorker" in navigator ? (
                <button disabled={busy} className="primary" onClick={toggle}>
                  {enabled ? "Turn off notifications" : "Enable notifications"}
                </button>
              ) : (
                <p>
                  On iPhone with iOS 16.4 or later, use Safari → Share → Add to
                  Home Screen. Open Jakarta from its icon and sign in to enable
                  notifications.
                </p>
              )}
              <button onClick={load}>Refresh activity</button>
              <p role="status">{msg}</p>
            </article>
            {feed && !feed.events.length && (
              <article>New group activity will appear here.</article>
            )}
            {feed?.events.map((x) => (
              <article key={x.id}>
                <small>
                  {x.author} · {new Date(x.stamp * 1000).toLocaleString()}
                </small>
                <h3>{x.kind}</h3>
                <p>{x.text}</p>
                <button
                  className="lilac"
                  onClick={() => visit(x.idea ? null : x.day)}
                >
                  {x.idea
                    ? "View ideas"
                    : "View day " + Number((x.day ?? 0) + 1)}
                </button>
              </article>
            ))}
          </section>,
          mount,
        )}
    </>
  );
}
