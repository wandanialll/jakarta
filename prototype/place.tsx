/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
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

export function PlaceLookup({
  id,
  choose,
}: {
  id?: string;
  choose?: (id?: string) => void;
}) {
  const results = useRef<HTMLDivElement>(null),
    card = useRef<HTMLDivElement>(null),
    [active, set] = useState(false),
    [query, type] = useState(""),
    [asked, ask] = useState(""),
    [msg, say] = useState("");
  const callback = useRef(choose);
  callback.current = choose;

  // Report a failure with its likely cause.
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

  // Results for the submitted search.
  useEffect(() => {
    if (!active || !asked || !callback.current) return;
    let cancelled = false;
    say("Asking Google…");
    places()
      .then((g) => {
        if (cancelled || !results.current) return;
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
            textQuery: asked,
            locationBias: JAKARTA,
            maxResultCount: 6,
          }),
        );
        search.addEventListener("gmp-load", () => {
          if (!cancelled)
            say(
              search.places?.length === 0
                ? `Nothing found for “${asked}”.`
                : "",
            );
        });
        search.addEventListener("gmp-error", () => fail.current());
        search.addEventListener("gmp-select", (e) => {
          const placeId = (e as google.maps.places.PlaceSelectEvent).place?.id;
          if (!cancelled && placeId) {
            ask("");
            callback.current?.(placeId);
          }
        });
        results.current.replaceChildren(search);
      })
      .catch(
        (e) => !cancelled && say(e instanceof Error ? e.message : String(e)),
      );
    return () => {
      cancelled = true;
      results.current?.replaceChildren();
    };
  }, [active, asked]);

  // Google's card for the linked place.
  useEffect(() => {
    if (!active || !id) return;
    let cancelled = false;
    places()
      .then((g) => {
        if (cancelled || !card.current) return;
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
        card.current.replaceChildren(details);
        say("");
      })
      .catch(
        (e) => !cancelled && say(e instanceof Error ? e.message : String(e)),
      );
    return () => {
      cancelled = true;
      card.current?.replaceChildren();
    };
  }, [active, id]);

  return (
    <div className="lookup">
      <button
        className="blue"
        onClick={() => {
          set(!active);
          ask("");
          say("");
        }}
      >
        {active
          ? "Hide Google Places"
          : id
            ? "View Google place"
            : "Find on Google Places"}
      </button>
      {id && choose && <button onClick={() => choose()}>Unlink place</button>}
      {choose && (
        <p>
          {id
            ? "Place ID linked. Check the listing and enter your own stop name."
            : "Manual entry · Optional search sends your words to Google when you tap Search. Keep your own label for the itinerary."}
        </p>
      )}
      {active && choose && (
        <SearchForm
          query={query}
          type={type}
          search={(q) => ask(q === asked ? q + " " : q)}
        />
      )}
      {active && <p role="status">{msg}</p>}
      <div ref={results} />
      <div ref={card} />
    </div>
  );
}

function SearchForm({
  query,
  type,
  search,
  disabled,
}: {
  query: string;
  type: (q: string) => void;
  search: (q: string) => void;
  disabled?: boolean;
}) {
  return (
    <form
      className="placeSearch"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (query.trim()) search(query.trim());
      }}
    >
      <input
        aria-label="Search Google Places"
        placeholder="Place name or address"
        value={query}
        maxLength={120}
        enterKeyHint="search"
        disabled={disabled}
        onChange={(e) => type(e.target.value)}
      />
      <button
        className="primary"
        type="submit"
        disabled={disabled || !query.trim()}
      >
        <Search size={16} /> Search
      </button>
    </form>
  );
}

/** Catalogue states for the lookup. Static: nothing here calls Google. */
export function PlaceLookupSamples() {
  const [query, type] = useState("Grand Indonesia");
  const states = [
    ["Loading", "Asking Google…"],
    ["Empty", "Nothing found for “Kopi Kenangan Sabang”."],
    ["Failure", reasons.API_KEY_HTTP_REFERRER_BLOCKED],
    [
      "Not configured",
      "Google lookup isn’t configured yet. Enter the place manually.",
    ],
  ];
  return (
    <div className="lookup">
      <h2>Place lookup</h2>
      <SearchForm query={query} type={type} search={() => {}} />
      <SearchForm
        query="Jalan Haji Agus Salim, Kebon Sirih, Menteng, Central Jakarta City, Jakarta"
        type={() => {}}
        search={() => {}}
        disabled
      />
      {states.map(([label, text]) => (
        <p key={label}>
          <b>{label}</b> · {text}
        </p>
      ))}
    </div>
  );
}
