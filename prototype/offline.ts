import { useSyncExternalStore } from "react";
import type { Entry } from "./stops";

/*
 * A copy of the plan on this device, for reading without signal. Off until the
 * member turns it on here. It holds the days and nothing else: no names, ideas,
 * wallet or profile. Signing out, being removed or turning it off deletes it.
 */
export type Copy = { days: { stops: Entry[] }[]; at: number };
type State = { copy: Copy | null; ready: "" | "saving" | "yes" | "no" };
const KEY = "jakarta:plan";

function stored(): Copy | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(c?.days) && c.days.length === 4 ? c : null;
  } catch {
    return null;
  }
}
let state: State = { copy: stored(), ready: "" };
const seen = new Set<() => void>();
function set(next: Partial<State>) {
  state = { ...state, ...next };
  seen.forEach((f) => f());
}

/** Ask the worker to keep or drop the app itself. False if it can't. */
function worker(message: "keep" | "forget"): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return Promise.resolve(false);
  return new Promise((done) => {
    const id = setTimeout(() => done(false), message === "keep" ? 60000 : 3000);
    const port = new MessageChannel();
    port.port1.onmessage = (e) => {
      clearTimeout(id);
      done(!!e.data);
    };
    void navigator.serviceWorker.ready.then((r) =>
      r.active?.postMessage(message, [port.port2]),
    );
  });
}
async function shell() {
  set({ ready: "saving" });
  const ok = await worker("keep");
  if (state.copy) set({ ready: ok ? "yes" : "no" });
}

function write(days: { stops: Entry[] }[]) {
  const copy = { days: days.map(({ stops }) => ({ stops })), at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(copy));
    set({ copy });
    return true;
  } catch {
    return false;
  }
}
export const offline = {
  copy: () => state.copy,
  turnOn(days: { stops: Entry[] }[]) {
    if (!write(days)) return set({ ready: "no" });
    void navigator.storage?.persist?.().catch(() => {});
    void shell();
  },
  /** Every successful sync refreshes the copy, if there is one. */
  update(days: { stops: Entry[] }[]) {
    if (!state.copy) return;
    write(days);
    if (!state.ready || state.ready === "no") void shell();
  },
  async clear() {
    if (!state.copy) return;
    localStorage.removeItem(KEY);
    set({ copy: null, ready: "" });
    await worker("forget");
  },
};
export const useOffline = () =>
  useSyncExternalStore(
    (f) => {
      seen.add(f);
      return () => seen.delete(f);
    },
    () => state,
  );

/** "14:10", or "Sat 14:10" when it isn't from today. */
export function when(at: number) {
  const part = (o: Intl.DateTimeFormatOptions, t = at) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", ...o }).format(
      t,
    );
  const time = part({ hour: "2-digit", minute: "2-digit" });
  const date = { day: "numeric", month: "short" } as const;
  return part(date) === part(date, Date.now())
    ? time
    : part(date) + ", " + time;
}

/*
 * Wallet writes made without signal, waiting to be sent. Each keeps its
 * submission ID, so sending it twice still records it once. Signing out
 * deletes them with the plan copy.
 */
export type Queued = { id: string; body: Record<string, unknown>; at: number };
const QUEUE = "jakarta:wallet-queue";
export const walletQueue = {
  list(): Queued[] {
    try {
      const q = JSON.parse(localStorage.getItem(QUEUE) ?? "[]");
      return Array.isArray(q) ? q : [];
    } catch {
      return [];
    }
  },
  save(q: Queued[]) {
    try {
      if (q.length) localStorage.setItem(QUEUE, JSON.stringify(q));
      else localStorage.removeItem(QUEUE);
      return true;
    } catch {
      return false;
    }
  },
  forget: () => localStorage.removeItem(QUEUE),
};
