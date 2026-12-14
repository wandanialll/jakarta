/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { api } from "./members";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
let lib: Promise<google.maps.PlacesLibrary> | undefined;
async function places() {
  if (lib) return lib;
  const { key } = await api("maps");
  if (!key)
    throw Error(
      "Google lookup isn’t configured yet. Enter the place manually.",
    );
  if (!lib) {
    setOptions({ key, v: "weekly", region: "ID" });
    lib = importLibrary("places");
  }
  return lib;
}
export function PlaceLookup({
  id,
  choose,
}: {
  id?: string;
  choose?: (id?: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    [active, set] = useState(false),
    [msg, say] = useState("");
  const callback = useRef(choose);
  callback.current = choose;
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    say("Loading Google Places…");
    places()
      .then((g) => {
        if (cancelled || !host.current) return;
        const area = host.current;
        area.replaceChildren();
        const failed = () =>
          say(
            "Google couldn’t load this place. Try again or use manual entry.",
          );
        if (callback.current) {
          const input = new g.PlaceAutocompleteElement({
            includedRegionCodes: ["id"],
            locationBias: { center: { lat: -6.2, lng: 106.82 }, radius: 45000 },
          });
          input.addEventListener("gmp-select", (e) => {
            if (!cancelled) callback.current?.(e.placePrediction.placeId);
          });
          input.addEventListener("gmp-error", failed);
          area.append(input);
        }
        if (id) {
          const card = new g.PlaceDetailsElement();
          const query = document.createElement(
            "gmp-place-details-place-request",
          );
          query.setAttribute("place", id);
          card.append(query, document.createElement("gmp-place-all-content"));
          card.addEventListener("gmp-error", failed);
          area.append(card);
        }
        say("");
      })
      .catch((e) => {
        if (!cancelled) say(String(e));
      });
    return () => {
      cancelled = true;
      host.current?.replaceChildren();
    };
  }, [active, id]);
  return (
    <div className="lookup">
      <button className="blue" onClick={() => set(!active)}>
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
            : "Manual entry · Optional search sends queries to Google. Keep your own label for the itinerary."}
        </p>
      )}
      {active && <p role="status">{msg}</p>}
      <div ref={host} />
    </div>
  );
}
