/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import { api } from "./members";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

/*
 * Optional Google Places lookup, adapted from Mana's Search by Google
 * (wandanialll/maps, apps/web/src/lib/googlePlaces.ts):
 * - search runs only when the traveller submits, not on every keystroke;
 * - Google's own result list and place card stay unmodified, with attribution,
 *   dressed in our pastel tokens through the custom properties Google offers;
 * - only the place ID is kept, next to the traveller's own label;
 * - a failure says why (key, API, billing, quota, page policy, network).
 */

let lib: Promise<google.maps.PlacesLibrary> | undefined;
let key = "";
let authFailed = false;

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

async function places() {
  if (lib) return lib;
  ({ key } = await api("maps"));
  if (!key)
    throw Error(
      "Google lookup isn’t configured yet. Enter the place manually.",
    );
  // Google calls this when it rejects the key for this page.
  window.gm_authFailure = () => {
    authFailed = true;
    window.dispatchEvent(new Event("jakarta-google-auth"));
  };
  setOptions({ key, v: "weekly", region: "ID", language: "en" });
  lib = importLibrary("places");
  // A failed load can be retried by tapping the button again.
  lib.catch(() => (lib = undefined));
  return lib;
}

const reasons: Record<string, string> = {
  API_KEY_HTTP_REFERRER_BLOCKED: `Google’s key doesn’t allow ${location.host}. The owner needs a Jakarta key restricted to this site.`,
  API_KEY_SERVICE_BLOCKED:
    "This Google key isn’t allowed to use Places API (New). The owner can add it in the key’s API restrictions.",
  SERVICE_DISABLED:
    "Places API (New) isn’t enabled in the Google project. The owner can enable it in Google Cloud.",
  BILLING_DISABLED:
    "Billing isn’t enabled on the Google project, so Google refuses lookups.",
  API_KEY_INVALID: "Google doesn’t recognise this key.",
  RATE_LIMIT_EXCEEDED: "Google’s quota for this key is used up for now.",
};

let diagnosis: Promise<string> | undefined;
/**
 * After a widget error, ask Google directly why. Text Search with only the
 * place ID field is the free "IDs only" tier, so the check costs nothing.
 * Run at most once per page load.
 */
export function diagnose(): Promise<string> {
  diagnosis ??= (async () => {
    if (authFailed) return reasons.API_KEY_HTTP_REFERRER_BLOCKED;
    try {
      const r = await fetch(
        "https://places.googleapis.com/v1/places:searchText",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "places.id",
          },
          body: JSON.stringify({ textQuery: "Monas Jakarta", pageSize: 1 }),
        },
      );
      if (r.ok)
        return "Google accepted the key, so this listing or search is unavailable right now. Try again or use manual entry.";
      const { error } = await r.json().catch(() => ({ error: {} }));
      const reason = (error?.details ?? []).find(
        (d: { reason?: string }) => d.reason,
      )?.reason;
      return (
        reasons[reason] ??
        (error?.status === "RESOURCE_EXHAUSTED"
          ? reasons.RATE_LIMIT_EXCEEDED
          : `Google refused the request (${error?.status || r.status}).`)
      );
    } catch {
      return "Couldn’t reach Google. Check the connection, or the page’s security policy may block Google.";
    }
  })();
  return diagnosis;
}

// What each result row shows, in Google's order.
const ROW = [
  '<gmp-place-media preferred-size="SMALL"></gmp-place-media>',
  "<gmp-place-name></gmp-place-name>",
  "<gmp-place-address></gmp-place-address>",
  "<gmp-place-rating></gmp-place-rating>",
  "<gmp-place-open-now-status></gmp-place-open-now-status>",
].join("");

const JAKARTA = { center: { lat: -6.2, lng: 106.82 }, radius: 45000 };

/** Watches for page-level failures while Google is in use; `fail` explains a widget error. */
function useGoogleStatus(active: boolean) {
  const [msg, say] = useState("");
  const fail = useRef<() => void>(() => {});
  useEffect(() => {
    if (!active) return;
    let live = true;
    fail.current = () => {
      say("Google couldn’t load this. Checking why…");
      diagnose().then((why) => live && say(why));
    };
    const blocked = (e: SecurityPolicyViolationEvent) => {
      if (live && /google|gstatic/.test(e.blockedURI))
        say(
          `The page’s security policy blocked Google (${e.effectiveDirective}). Use manual entry.`,
        );
    };
    const rejected = () => live && fail.current();
    document.addEventListener("securitypolicyviolation", blocked);
    window.addEventListener("jakarta-google-auth", rejected);
    return () => {
      live = false;
      document.removeEventListener("securitypolicyviolation", blocked);
      window.removeEventListener("jakarta-google-auth", rejected);
    };
  }, [active]);
  return { msg, say, fail };
}

const problem = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Google's result list for a submitted query. Picking one gives its place ID. */
function Results({
  query,
  pick,
  say,
  fail,
}: {
  query: string;
  pick: (id: string) => void;
  say: (m: string) => void;
  fail: { current: () => void };
}) {
  const host = useRef<HTMLDivElement>(null);
  const chosen = useRef(pick);
  chosen.current = pick;
  useEffect(() => {
    let cancelled = false;
    say("Asking Google…");
    places()
      .then((g) => {
        if (cancelled || !host.current) return;
        const search = new g.PlaceSearchElement({
          selectable: true,
          truncationPreferred: true,
          attributionPosition: "BOTTOM",
        });
        const template = document.createElement("template");
        template.setAttribute("slot", "details-item");
        template.innerHTML = ROW;
        search.append(
          template,
          new g.PlaceTextSearchRequestElement({
            textQuery: query,
            locationBias: JAKARTA,
            maxResultCount: 6,
          }),
        );
        search.addEventListener("gmp-load", () => {
          if (!cancelled)
            say(
              search.places?.length === 0
                ? `Nothing on Google for “${query}”. Keep it as typed or try other words.`
                : "Pick the right place, or keep it as typed.",
            );
        });
        search.addEventListener("gmp-error", () => fail.current());
        search.addEventListener("gmp-select", (e) => {
          const id = (e as google.maps.places.PlaceSelectEvent).place?.id;
          if (!cancelled && id) chosen.current(id);
        });
        host.current.replaceChildren(search);
      })
      .catch((e) => !cancelled && say(problem(e)));
    return () => {
      cancelled = true;
      host.current?.replaceChildren();
    };
  }, [query]);
  return <div ref={host} />;
}

/** Google's live card for a place ID. Shown, never stored. */
function Details({
  id,
  say,
  fail,
}: {
  id: string;
  say: (m: string) => void;
  fail: { current: () => void };
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    places()
      .then((g) => {
        if (cancelled || !host.current) return;
        const details = new g.PlaceDetailsElement();
        const request = document.createElement(
          "gmp-place-details-place-request",
        );
        request.setAttribute("place", id);
        details.append(
          request,
          document.createElement("gmp-place-all-content"),
        );
        details.addEventListener("gmp-error", () => fail.current());
        host.current.replaceChildren(details);
        say("");
      })
      .catch((e) => !cancelled && say(problem(e)));
    return () => {
      cancelled = true;
      host.current?.replaceChildren();
    };
  }, [id]);
  return <div ref={host} />;
}

/**
 * The stop's place: one field. Typed words are the stop's name. Search Google
 * (opt-in, per tap) shows results for those words; picking one keeps the words
 * as the name and stores only Google's place ID, so Google Maps opens the exact
 * place. Nothing Google wrote is stored.
 */
export function PlaceField({
  name,
  id,
  change,
}: {
  name: string;
  id?: string;
  change: (fields: { name?: string; placeId?: string }) => void;
}) {
  const [asked, ask] = useState(""),
    [card, show] = useState(false);
  const { msg, say, fail } = useGoogleStatus(!!asked || card);
  const query = name.trim();
  return (
    <div className="lookup">
      <form
        className="placeSearch"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (query) {
            ask(query === asked ? query + " " : query);
            show(false);
          }
        }}
      >
        <label className="grow">
          Place
          <input
            value={name}
            maxLength={100}
            enterKeyHint="search"
            placeholder="Name or address"
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <button className="blue" type="submit" disabled={!query}>
          <Search size={16} /> Search Google
        </button>
      </form>
      {id ? (
        <p className="chip mint">
          <MapPin size={16} />
          <span className="grow">Exact place on Google Maps</span>
          <button
            aria-label="Remove the Google Maps place"
            onClick={() => {
              change({ placeId: undefined });
              show(false);
            }}
          >
            <X size={16} />
          </button>
        </p>
      ) : (
        !asked && (
          <p>
            Saved as typed. Search Google to open the exact place in Google
            Maps; your words go to Google only when you search.
          </p>
        )
      )}
      {id && !card && !asked && (
        <button onClick={() => show(true)}>Show Google listing</button>
      )}
      {(asked || card) && msg && <p role="status">{msg}</p>}
      {asked && (
        <>
          <Results
            query={asked.trim()}
            say={say}
            fail={fail}
            pick={(placeId) => {
              change({ placeId });
              ask("");
              show(true);
              say("Name it the way your group says it.");
            }}
          />
          <button onClick={() => ask("")}>Keep as typed</button>
        </>
      )}
      {id && card && <Details id={id} say={say} fail={fail} />}
    </div>
  );
}

/** A saved stop's Google card, on request (each card is a billed request). */
export function PlaceLookup({ id }: { id: string }) {
  const [active, set] = useState(false);
  const { msg, say, fail } = useGoogleStatus(active);
  return (
    <div className="lookup">
      <button className="blue" onClick={() => set(!active)}>
        {active ? "Hide Google listing" : "Show Google listing"}
      </button>
      {active && msg && <p role="status">{msg}</p>}
      {active && <Details id={id} say={say} fail={fail} />}
    </div>
  );
}

/** Catalogue states for the place field. Static: nothing here calls Google. */
export function PlaceLookupSamples() {
  const [name, type] = useState("grand indonesia");
  const states = [
    ["Searching", "Asking Google…"],
    ["Results", "Pick the right place, or keep it as typed."],
    [
      "Empty",
      "Nothing on Google for “kopi kenangan sabang”. Keep it as typed or try other words.",
    ],
    ["Failure", reasons.API_KEY_HTTP_REFERRER_BLOCKED],
    [
      "Not configured",
      "Google lookup isn’t configured yet. Enter the place manually.",
    ],
  ];
  return (
    <div className="lookup">
      <h2>Place field</h2>
      <form className="placeSearch" onSubmit={(e) => e.preventDefault()}>
        <label className="grow">
          Place
          <input value={name} onChange={(e) => type(e.target.value)} />
        </label>
        <button className="blue" type="submit" disabled={!name.trim()}>
          <Search size={16} /> Search Google
        </button>
      </form>
      <p className="chip mint">
        <MapPin size={16} />
        <span className="grow">Exact place on Google Maps</span>
        <button aria-label="Remove the Google Maps place">
          <X size={16} />
        </button>
      </p>
      <form className="placeSearch" onSubmit={(e) => e.preventDefault()}>
        <label className="grow">
          Place · long text
          <input
            readOnly
            value="Jalan Haji Agus Salim, Kebon Sirih, Menteng, Central Jakarta City"
          />
        </label>
        <button className="blue" type="submit" disabled>
          <Search size={16} /> Search Google
        </button>
      </form>
      {states.map(([label, text]) => (
        <p key={label}>
          <b>{label}</b> · {text}
        </p>
      ))}
    </div>
  );
}

/**
 * A compact Google strip (photo, rating, open now) under a stop picked from
 * Google. The traveller's name stays the title, so Google's name is left out.
 * Loads when the row nears the screen; hides itself for guests and on errors.
 */
export function PlacePreview({ id }: { id: string }) {
  const host = useRef<HTMLDivElement>(null),
    [seen, see] = useState(false),
    [gone, hide] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el || seen) return;
    const watch = new IntersectionObserver(
      (e) => e.some((x) => x.isIntersecting) && see(true),
      { rootMargin: "200px" },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    let cancelled = false;
    places()
      .then((g) => {
        if (cancelled || !host.current) return;
        const card = new g.PlaceDetailsCompactElement({
          orientation: "HORIZONTAL",
          truncationPreferred: true,
        });
        const request = document.createElement(
          "gmp-place-details-place-request",
        );
        request.setAttribute("place", id);
        const content = document.createElement("gmp-place-content-config");
        content.innerHTML = [
          '<gmp-place-media lightbox-preferred="false"></gmp-place-media>',
          "<gmp-place-rating></gmp-place-rating>",
          "<gmp-place-open-now-status></gmp-place-open-now-status>",
          "<gmp-place-attribution></gmp-place-attribution>",
        ].join("");
        card.append(request, content);
        card.addEventListener("gmp-error", () => !cancelled && hide(true));
        host.current.replaceChildren(card);
      })
      .catch(() => !cancelled && hide(true));
    return () => {
      cancelled = true;
      host.current?.replaceChildren();
    };
  }, [seen, id]);
  if (gone) return null;
  return (
    <div ref={host} className="placePreview" aria-label="Google listing" />
  );
}
