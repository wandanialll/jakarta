import { useState } from "react";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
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
  id?: number;
  author?: string;
  title: string;
  details: string;
  vote: boolean;
  count?: number;
  comments: { author: string; body: string }[];
};
export const invite =
  new URLSearchParams(location.hash.slice(1)).get("invite") || "";
if (invite) history.replaceState(null, "", location.pathname);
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
  if (!r.ok) throw Error(result.detail || "Please try again.");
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
  async function enter(join: boolean) {
    const { ticket, options } = await api(
      "begin",
      join ? { invite: code.trim().split("#invite=").pop(), name } : {},
    );
    const credential = join
      ? await startRegistration({ optionsJSON: options })
      : await startAuthentication({ optionsJSON: options });
    await api("finish", { ticket, credential });
    location.reload();
  }
  return (
    <article>
      <h2>
        {user
          ? user.role === "owner"
            ? "Trip owner"
            : "Trip member"
          : "Join Jakarta"}
      </h2>
      {user ? (
        <>
          {user.role === "owner" && (
            <>
              <p>Each private link works once and expires after 24 hours.</p>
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
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          {code && (
            <>
              <label>
                Group display name
                <input
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={busy || !name.trim()}
                onClick={() => run(() => enter(true))}
              >
                Create passkey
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
