import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { offline, walletQueue } from "./offline";
export type Member = {
  name: string;
  avatar: string;
  limit: number | null;
  needs: string;
  diet: string;
  role: string;
  version: number;
  invites: { ref: string; expires: number }[];
};
export type Idea = {
  decision?: string;
  id?: number;
  author?: string;
  mine?: boolean;
  title: string;
  details: string;
  /** Set for a place: Google's ID, or empty when typed by hand. */
  place?: string | null;
  vote: boolean;
  count?: number;
  comments: { author: string; body: string }[];
};
export const invite =
  new URLSearchParams(location.hash.slice(1)).get("invite") || "";
export const pairing =
  new URLSearchParams(location.hash.slice(1)).get("pair") || "";
if (invite || pairing) history.replaceState(null, "", location.pathname);
export async function api(path: string, data?: object) {
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    ...(data
      ? {
          method: "POST",
          headers: { "content-type": "application/json", "X-Jakarta": "1" },
          body: JSON.stringify(data),
        }
      : {}),
  });
  if (r.status === 401 && path === "me") return null;
  const result = await r.json().catch(() => {
    throw Error("Member service unavailable. Try again later.");
  });
  if (!r.ok)
    throw Object.assign(Error(result.detail || "Please try again."), {
      status: r.status,
    });
  return result;
}
export function Access({ user }: { user: Member | null }) {
  const [code, setCode] = useState(invite),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, message] = useState(""),
    [link, setLink] = useState(""),
    [pending, update] = useState(user?.invites || []);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    message("");
    try {
      await fn();
    } catch (e) {
      message(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const [ready, prepare] = useState<{
    ticket: string;
    options: Parameters<typeof startRegistration>[0]["optionsJSON"];
    until: number;
  } | null>(null);
  async function enter(join: boolean) {
    if (!window.PublicKeyCredential)
      throw Error(
        "Open the original link directly in Safari or Chrome to use passkeys.",
      );
    if (join && ready && ready.until > Date.now()) {
      prepare(null);
      try {
        const credential = await startRegistration({
          optionsJSON: ready.options,
        });
        return finish(ready.ticket, credential);
      } catch (e) {
        throw Error(
          "Your device didn’t complete passkey creation. Open the original link in Safari or Chrome and check your passkey provider. " +
            (e instanceof Error ? e.message : ""),
        );
      }
    }
    const { ticket, options } = await api(
      "begin",
      join ? { invite: code.trim().split("#invite=").pop(), name } : {},
    ).catch((e) => {
      if (e instanceof TypeError)
        throw Error(
          "Couldn’t reach Jakarta to start. Check your connection and try again.",
        );
      throw e;
    });
    if (join) {
      prepare({ ticket, options, until: Date.now() + 120000 });
      message("Invitation verified. Tap Create passkey to continue.");
      return;
    }
    await finish(ticket, await startAuthentication({ optionsJSON: options }));
  }
  async function finish(ticket: string, credential: object) {
    try {
      await api("finish", { ticket, credential });
    } catch (e) {
      if (e instanceof TypeError)
        throw Error(
          "Couldn’t confirm the passkey with Jakarta. Try signing in before registering again.",
        );
      throw e;
    }
    location.reload();
  }
  return (
    <article>
      <h2>
        {user
          ? user.role === "owner"
            ? "Trip owner"
            : "Trip member"
          : "Sign in"}
      </h2>
      {user ? (
        <>
          {user.role === "owner" && (
            <>
              <p>Links work once, for 24 hours.</p>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api("invite", {});
                    setLink(location.origin + "/preview/#invite=" + r.invite);
                    update((await api("me")).invites);
                  })
                }
              >
                Create invitation
              </button>
              {link && (
                <>
                  <input
                    aria-label="Private invitation"
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={link}
                  />
                  <button
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(link);
                        message("Copied");
                      })
                    }
                  >
                    Copy link
                  </button>
                </>
              )}
              {pending.map((i) => (
                <p key={i.ref}>
                  Expires {new Date(i.expires * 1000).toLocaleString()}{" "}
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api("revoke", { ref: i.ref });
                        setLink("");
                        update(pending.filter((x) => x !== i));
                      })
                    }
                  >
                    Revoke
                  </button>
                </p>
              ))}
            </>
          )}
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("logout", {});
                await offline.clear();
                walletQueue.forget();
                location.reload();
              })
            }
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          {!code && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => run(() => enter(false))}
            >
              Sign in with passkey
            </button>
          )}
          <label>
            Invitation link or code
            <input
              type="password"
              autoComplete="off"
              disabled={busy}
              value={code}
              onChange={(e) => {
                prepare(null);
                message("");
                setCode(e.target.value);
              }}
            />
          </label>
          {code && (
            <>
              <label>
                Group display name
                <input
                  maxLength={60}
                  disabled={busy}
                  value={name}
                  onChange={(e) => {
                    prepare(null);
                    message("");
                    setName(e.target.value);
                  }}
                />
              </label>
              <button
                className="primary"
                disabled={busy || !name.trim() || !code.trim()}
                onClick={() => run(() => enter(true))}
              >
                {ready ? "Create passkey" : "Verify invitation"}
              </button>
            </>
          )}
        </>
      )}
      <p role="status" className="wrap">
        {busy ? "Working…" : msg}
      </p>
    </article>
  );
}

type Device = {
  device: string;
  ref: string;
  current: boolean;
  expires: number;
};
type Review = {
  device: string;
  ticket: string;
  options: Parameters<typeof startAuthentication>[0]["optionsJSON"];
};
export function PhoneAccess({ user }: { user: Member | null }) {
  const [code, setCode] = useState(pairing),
    [review, show] = useState<Review | null>(null),
    [devices, list] = useState<Device[]>([]),
    [msg, say] = useState(""),
    [busy, setBusy] = useState(false);
  const [request, setRequest] = useState<{
      ref: string;
      code: string;
      end: number;
    } | null>(null),
    [seconds, tick] = useState(120);
  const [open, toggle] = useState(!!pairing);
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (user)
      api("devices")
        .then(list)
        .catch(() => say("Couldn’t load sessions."));
  }, [user]);
  useEffect(() => {
    if (!request) return;
    let stopped = false,
      timer: number;
    const clock = window.setInterval(
      () => tick(Math.max(0, Math.ceil((request.end - Date.now()) / 1000))),
      500,
    );
    async function poll() {
      if (stopped || !request) return;
      if (Date.now() >= request.end) {
        setRequest(null);
        say("Code expired. Start again.");
        return;
      }
      try {
        const r = await api("pair/claim", { ref: request.ref });
        if (stopped) return;
        if (r.ok) {
          location.reload();
          return;
        }
      } catch (e) {
        if (!stopped) {
          setRequest(null);
          say("Request ended. Reload to check your sign-in.");
        }
        return;
      }
      timer = window.setTimeout(poll, 2500);
    }
    timer = window.setTimeout(poll, 1800);
    return () => {
      stopped = true;
      clearInterval(clock);
      clearTimeout(timer);
    };
  }, [request]);
  return (
    <article>
      <h2>
        {request
          ? "Use your phone"
          : open
            ? "Approve a sign-in"
            : user
              ? "Trusted devices"
              : "On a laptop?"}
      </h2>
      {request ? (
        <>
          <p>
            Scan with your phone camera or open Jakarta on your phone and choose
            Profile → Approve a sign-in.
          </p>
          <div style={{ textAlign: "center" }}>
            <QRCodeSVG
              size={180}
              marginSize={4}
              title="Scan to review sign-in"
              value={location.origin + "/preview/#pair=" + request.code}
            />
            <h2 style={{ letterSpacing: 4 }} data-testid="pair-code">
              {request.code}
            </h2>
            <p>Expires in {seconds}s · Keep this code private</p>
          </div>
          <button
            disabled={busy}
            onClick={() =>
              act(async () => {
                await api("pair/cancel", { ref: request.ref });
                setRequest(null);
                say("Cancelled");
              })
            }
          >
            Cancel request
          </button>
        </>
      ) : open ? (
        <>
          <label>
            Six-digit code
            <input
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              disabled={busy}
              value={code}
              onChange={(e) => {
                show(null);
                setCode(e.target.value.replace(/[^0-9]/g, ""));
              }}
            />
          </label>
          {review ? (
            <>
              <h3>{review.device}</h3>
              <p>
                Only approve if you started this sign-in yourself on a device in
                front of you. Check that the code matches. Anyone using that
                browser will have access to your account for up to 14 days.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const credential = await startAuthentication({
                      optionsJSON: review.options,
                    });
                    show(null);
                    await api("finish", { ticket: review.ticket, credential });
                    setCode("");
                    toggle(false);
                    say(
                      "Approved. Check the other device. Refresh to see its session.",
                    );
                  })
                }
              >
                Approve with passkey
              </button>
            </>
          ) : (
            <button
              disabled={busy || code.length !== 6}
              onClick={() =>
                act(async () => show(await api("pair/review", { code })))
              }
            >
              Review request
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => {
              toggle(false);
              show(null);
              setCode("");
              say("");
            }}
          >
            Back
          </button>
        </>
      ) : (
        <>
          {!user && (
            <button
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const r = await api("pair/start", {});
                  tick(120);
                  setRequest({ ...r, end: Date.now() + 120000 });
                })
              }
            >
              Sign in with phone
            </button>
          )}
          <button
            onClick={() => {
              toggle(true);
              say("");
            }}
          >
            Approve a sign-in
          </button>
          {user && (
            <>
              <p>Where you’re signed in</p>
              {devices.map((d) => (
                <div key={d.ref}>
                  <b>
                    {d.device}
                    {d.current ? " · This device" : ""}
                  </b>
                  <p>Expires {new Date(d.expires * 1000).toLocaleString()}</p>
                  {!d.current && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          await api("devices/revoke", { ref: d.ref });
                          list(devices.filter((x) => x.ref !== d.ref));
                          say("Session revoked.");
                        })
                      }
                    >
                      Revoke session
                    </button>
                  )}
                </div>
              ))}
              <button
                disabled={busy}
                onClick={() => act(async () => list(await api("devices")))}
              >
                Refresh sessions
              </button>
            </>
          )}
        </>
      )}
      <p role="status" className="wrap">
        {busy ? "Working…" : msg}
      </p>
    </article>
  );
}
