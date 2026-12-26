import { Activity, Updates } from "./activity";
import { StopVote } from "./stopVote";
import { PlaceLookupSamples, mapsLink } from "./place";
import {
  DayPlan,
  Members,
  PlanSheet,
  saveStop,
  StopSamples,
  StopSheet,
  usePlan,
  type Op,
  type Target,
} from "./shared";
import { Clash, inverse, shift } from "./stops";
import {
  Access,
  PhoneAccess,
  api,
  pairing,
  invite,
  type Idea,
  type Member,
} from "./members";
import { IdeaCard, IdeaSamples, IdeaSheet } from "./ideas";
import { useWallet, WalletPage, WalletSamples } from "./wallet";
import { Group, SAMPLE_GROUP } from "./group";
import { Checklist } from "./checklist";
import { hhmm, span, tripDay, wib } from "./clock";
import { offline, walletQueue, when, type Copy } from "./offline";
import { OfflineSwitch, Today, TodaySamples, useNow } from "./today";
import { useMemo, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  CalendarDays,
  List as ListIcon,
  Map as MapIcon,
  MessagesSquare,
  Wallet,
  Plus,
  ArrowRight,
  Plane,
  TrainFront,
  Hotel,
  Utensils,
  MapPin,
  ChevronRight,
  LockKeyhole,
  Pencil,
  ExternalLink,
  X,
  Palette,
  Compass,
  UserRound,
  Sun,
  Moon,
  GitBranch,
  Check,
  RefreshCw,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./style.css";
import skyline from "./skyline.svg";
import { days, budget, fx } from "./trip.json";

const nav = [
  ["Home", House],
  ["Itinerary", CalendarDays],
  ["Ideas", MessagesSquare],
  ["Wallet", Wallet],
] as const;
const dates = ["Fri 8", "Sat 9", "Sun 10", "Mon 11"];
const titles = [
  "Arrival & supper",
  "Merdeka Square",
  "A day in Bogor",
  "PIK & departure",
];
const colors = ["mint", "peach", "lilac", "blue"];
type Stop = (typeof days)[number]["stops"][number] & {
  id?: string;
  placeId?: string;
  fixed?: boolean;
};
function direction(s: Stop) {
  if (s.placeId) return mapsLink(s.name, s.placeId);
  return (
    s.maps ||
    "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(s.name + ", Jakarta, Indonesia")
  );
}
function icon(s: Stop) {
  return /airport/i.test(s.name)
    ? Plane
    : /station/i.test(s.name)
      ? TrainFront
      : /residence|hotel/i.test(s.name)
        ? Hotel
        : /nasi|sate|dinner|lunch|breakfast|supper|pagi sore|food|kopi|coffee|caf[eé]|resto|warung/i.test(
              s.name,
            )
          ? Utensils
          : MapPin;
}
// Approximate landmarks for orientation only. Directions use the trip's original links.
const locations: Record<string, L.LatLngTuple> = {
  "Soekarno-Hatta Airport": [-6.125, 106.656],
  "BNI City station": [-6.2, 106.822],
  "Thamrin Residence": [-6.197, 106.816],
  "Nasi Goreng Kambing Kebon Sirih": [-6.182, 106.825],
  "Jakarta Central Church, Pacific Place": [-6.225, 106.81],
  "National Museum of Indonesia": [-6.1764, 106.822],
  "Istiqlal Mosque": [-6.17, 106.831],
  "Jakarta Cathedral": [-6.169, 106.833],
  "Monas park": [-6.177, 106.827],
  "Dinner on Jalan Sabang": [-6.185, 106.825],
  "Monas tower": [-6.1754, 106.8272],
  "Grand Indonesia": [-6.195, 106.821],
  "Gondangdia KRL station": [-6.186, 106.833],
  "Bogor Station": [-6.595, 106.79],
  "Bogor Botanical Gardens": [-6.598, 106.8],
  "Suryakencana food street": [-6.605, 106.801],
  "By The Sea, Golf Island": [-6.094, 106.742],
  "Mangrove park (TWA Angke Kapuk)": [-6.105, 106.736],
  "Pagi Sore PIK": [-6.11, 106.74],
  "Pantjoran Chinatown PIK": [-6.096, 106.742],
};
function Area({ items, open }: { items: Stop[]; open: (s: Stop) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const points = items.map((s) =>
      Object.hasOwn(locations, s.name) ? locations[s.name] : undefined,
    );
    const m = L.map(ref.current!).setView([-6.18, 106.82], 11);
    if (points.some(Boolean))
      m.fitBounds(
        points.filter((p) => p !== undefined),
        {
          padding: [32, 32],
          animate: false,
          maxZoom: 15,
        },
      );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    points.forEach((p, i) => {
      if (!p) return;
      const s = items[i];
      L.marker(p, {
        title: s.name,
        icon: L.divIcon({
          html: String(i + 1),
          className: "pin",
          iconSize: [30, 30],
        }),
      })
        .addTo(m)
        .on("click", () => open(s));
    });
    return () => {
      m.remove();
    };
  }, [items]);
  return (
    <>
      <div className="map" ref={ref} />
      <p>Pins are approximate. Use the list for directions.</p>
    </>
  );
}
/** Kept across the switch from the saved copy to the live app. */
const left = { page: "", day: -1 };
/** `saved` is this device's copy, when the member API can't be reached. */
function App({ user, saved }: { user: Member | null; saved?: Copy }) {
  const route = () =>
    location.pathname.endsWith("/components/") ? "Components" : "Home";
  const [page, setPage] = useState(() =>
      invite || pairing
        ? "Profile"
        : user && location.hash === "#activity"
          ? "Activity"
          : left.page || route(),
    ),
    [view, setView] = useState<"list" | "map">("list"),
    [day, choose] = useState(() =>
      left.day < 0 ? Math.max(0, tripDay(Date.now())) : left.day,
    ),
    [stop, select] = useState<Stop | null>(null);
  useEffect(() => {
    Object.assign(left, saved ? { page, day } : { page: "", day: -1 });
  }, [page, day]);
  const now = useNow(),
    today = tripDay(now);
  const base = new URL("./", document.baseURI);
  function go(target: string) {
    const path = new URL(target === "Components" ? "components/" : "./", base)
      .pathname;
    if (location.pathname !== path) history.pushState(null, "", path);
    setPage(target);
  }
  useEffect(() => {
    const onBack = () => setPage(route());
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem("jakarta-theme") ??
      (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"),
  );
  useEffect(() => localStorage.setItem("jakarta-theme", theme), [theme]);
  const [name, setName] = useState(user ? user.name : "You"),
    [avatar, setAvatar] = useState(user ? user.avatar : "Y"),
    [limit, setLimit] = useState(user ? (user.limit ?? 0) : 600),
    [diet, setDiet] = useState(user ? user.diet : ""),
    [needs, setNeeds] = useState(user ? user.needs : "");
  const [sharing, share] = useState(false),
    [planning, arrange] = useState<Idea | null>(null);
  const [ideas, list] = useState<Idea[]>(
    user
      ? []
      : [
          {
            title: "Nasi padang after the museum?",
            details: "Sample idea · Find a lunch spot near Merdeka Square.",
            vote: false,
            comments: [],
          },
        ],
  );
  const wallet = useWallet(user, page === "Wallet");
  const [notice, notify] = useState(""),
    [busy, working] = useState(false);
  const revision = useRef(0);
  async function refresh() {
    const rev = ++revision.current;
    try {
      const rows = await api("ideas");
      if (rev === revision.current) {
        list(rows);
        notify("");
      }
    } catch (e) {
      // No signal is already said once, above the page.
      if (!(e instanceof TypeError)) notify(String(e));
    }
  }
  useEffect(() => {
    if (user && (page === "Home" || page === "Ideas")) void refresh();
    if (user && page === "Ideas") {
      const id = setInterval(() => {
        if (!document.hidden) void refresh();
      }, 12000);
      return () => clearInterval(id);
    }
  }, [page]);
  // Delete appears only once the member API supports it (see /api/health).
  const [deletable, allowDelete] = useState(!user),
    [removable, allowRemove] = useState(false),
    [placing, allowPlaces] = useState(false);
  useEffect(() => {
    if (user)
      fetch("/api/health", { cache: "no-store" })
        .then((r) => r.json())
        .then((h) => {
          allowDelete(!!h.features?.includes("idea-delete"));
          allowRemove(!!h.features?.includes("member-remove"));
          allowPlaces(!!h.features?.includes("idea-place"));
        })
        .catch(() => {});
  }, []);
  function remove(idea: Idea) {
    if (
      !confirm(
        `Delete “${idea.title}”? Its comments and votes are deleted too. The itinerary stays as it is.`,
      )
    )
      return;
    if (!user) return list(ideas.filter((x) => x !== idea));
    void save("ideas/" + idea.id + "/delete", {}, () => {});
  }
  async function save(path: string, data: object, done: () => void) {
    working(true);
    notify("");
    try {
      await api(path, data);
      done();
      if (path.startsWith("ideas/")) await refresh();
    } catch (e) {
      notify(String(e));
    } finally {
      working(false);
    }
  }
  const [alts, branch] = useState<Record<number, Stop[]>>({}),
    [compare, toggle] = useState(false);
  const [local, plan] = useState<Stop[][]>(days.map((d) => d.stops));
  const shared = usePlan(!!user);
  // Guests see the live plan from the database; the bundled copy is the
  // fallback (GitHub Pages, offline). Skipped once a guest has edited.
  const pristine = useRef(local);
  useEffect(() => {
    if (user) return;
    api("public/plan")
      .then((r: { days: { stops: Stop[] }[] }) => {
        const live = r.days.map((d, i) =>
          d.stops.map((s) => ({
            ...s,
            maps: days[i].stops.find((x) => x.name === s.name)?.maps ?? null,
          })),
        );
        plan((now) => (now === pristine.current ? (live as Stop[][]) : now));
      })
      .catch(() => {});
  }, [user]);
  const plans = useMemo(
    () =>
      (shared.data ?? saved ?? (user ? offline.copy() : null))?.days.map(
        (d, i) =>
          d.stops.map((s) => ({
            ...s,
            maps: days[i].stops.find((x) => x.name === s.name)?.maps ?? null,
          })),
      ) ?? local,
    [shared.data, local],
  );
  // One stop at a time: a sheet to change it, then a bar to take it back.
  const [target, aim] = useState<Target | null>(null),
    [toast, tell] = useState<{ text: string; day?: number; op?: Op } | null>(
      null,
    );
  const owner = user?.role === "owner";
  // Running late: the rest of today moves later, protected stops stay put.
  async function runLate(day: number, by: number) {
    const current = shared.data?.days[day];
    if (!current) return;
    try {
      const stops = shift(current.stops, wib(Date.now()).minute, by);
      const n = stops.filter((s, i) => s.time !== current.stops[i].time).length;
      if (
        !confirm(
          `Move the next ${n} stop${n > 1 ? "s" : ""} ${span(by)} later for everyone?`,
        )
      )
        return;
      await api("plan", {
        day,
        version: current.version,
        stops,
        reason: "Running " + span(by) + " late",
      });
      await shared.sync();
      tell({ text: "Rest of today moved " + span(by) + " later" });
    } catch (e) {
      tell({ text: e instanceof Error ? e.message : String(e) });
      void shared.sync();
    }
  }
  // Who is going. Members get it with the plan once the API sends it.
  const group = user ? shared.data?.group : SAMPLE_GROUP;
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => tell(null), 10000);
    return () => clearTimeout(id);
  }, [toast]);
  const fresh = toast?.op && toast.op.kind !== "remove" ? toast.op.now.id : "";
  function changed(day: number, op: Op) {
    const what = {
      add: "Added to ",
      edit: "Saved · ",
      remove: "Removed from ",
    };
    tell({ text: what[op.kind] + dates[day], day, op });
  }
  async function undo() {
    if (!toast?.op) return;
    const { op, day } = toast;
    tell({ text: "Undoing…" });
    try {
      await saveStop(day!, inverse(op), { owner, agreed: true });
      tell({ text: "Undone" });
    } catch (e) {
      tell({
        text:
          e instanceof Clash
            ? "Someone changed it since. See History."
            : e instanceof Error
              ? e.message
              : "Couldn’t undo. See History.",
      });
    }
    await shared.sync();
  }
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (stop) dlg.current?.showModal();
  }, [stop]);
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
  }, [page, day]);
  const live = shared.data?.days[day].stops.find((s) => s.id === stop?.id),
    mayEdit = !!shared.data?.edit && (owner || !live?.fixed);
  const steps = plans[day],
    alt = alts[day] || steps,
    total = (wallet.book?.spending_myr ?? 0) / 100;
  const tabs = (
    <div className="tabs">
      {dates.map((d, i) => (
        <button
          key={d}
          className={colors[i]}
          aria-pressed={i === day}
          onClick={() => choose(i)}
        >
          {d}
        </button>
      ))}
    </div>
  );
  function rows(items: Stop[], day: number) {
    return items.map((s, i) => {
      const Icon = icon(s);
      return (
        <button
          className={"row" + (s.id && s.id === fresh ? " fresh" : "")}
          key={s.id ?? s.time + i}
          onClick={() => {
            choose(day);
            select(s);
          }}
        >
          <span className="time">{hhmm(s.time)}</span>
          <span
            className={
              "symbol " +
              colors[
                Icon === Plane || Icon === TrainFront
                  ? 3
                  : Icon === Utensils
                    ? 1
                    : Icon === Hotel
                      ? 2
                      : 0
              ]
            }
          >
            <Icon size={15} />
          </span>
          <span className="grow">
            <b>{s.name}</b>
            {(s.transport || s.fixed) && (
              <small>
                {s.transport}
                {s.fixed && (
                  <>
                    {s.transport && " · "}
                    <LockKeyhole size={12} role="img" aria-label="Protected" />
                  </>
                )}
              </small>
            )}
            {s.id && shared.data?.days[day]?.opinions?.[s.id] && (
              <small>
                {shared.data.days[day].opinions?.[s.id].yes} support ·{" "}
                {shared.data.days[day].opinions?.[s.id].no} concerns
              </small>
            )}
          </span>
          <ChevronRight size={16} />
        </button>
      );
    });
  }
  const add = (
    <button className="primary" onClick={() => share(true)}>
      <Plus size={18} />
      Add idea
    </button>
  );
  return (
    <div className={theme + " shell"}>
      <header>
        <button className="brand" onClick={() => go("Home")}>
          <Compass size={29} />
          Jakarta
        </button>
        <nav>
          {nav.map(([label, I]) => (
            <button
              key={label}
              aria-current={page === label ? "page" : undefined}
              onClick={() => go(label)}
            >
              <I size={19} />
              {label}
            </button>
          ))}
        </nav>
        {user && (
          <Activity
            open={page === "Activity"}
            go={() => go("Activity")}
            visit={(target) => {
              if (target === null) go("Ideas");
              else if (target === -1) go("Home");
              else {
                choose(target);
                go("Itinerary");
              }
            }}
          />
        )}
        <button
          aria-label="Switch theme"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        >
          {theme === "light" ? <Moon /> : <Sun />}
        </button>
        {!saved && (
          <button
            aria-label="Profile"
            className="avatar lilac"
            onClick={() => go("Profile")}
          >
            {user ? avatar.slice(0, 2) : <UserRound size={18} />}
          </button>
        )}
      </header>
      <main>
        <div id="feed" />
        {shared.error && <p role="alert">{shared.error}</p>}
        {notice && <p role="alert">{notice}</p>}
        {saved && (
          <p className="notice lilac" role="status">
            No signal · Plan saved {when(saved.at)}
          </p>
        )}
        {saved && !["Home", "Itinerary", "Components"].includes(page) ? (
          <>
            <h1>{page}</h1>
            <p>This needs signal. Home and Itinerary work without it.</p>
          </>
        ) : page === "Home" ? (
          <>
            {today >= 0 ? (
              <Today
                stops={plans[today]}
                minute={wib(now).minute}
                date={dates[today] + " Jan"}
                title={titles[today]}
                color={colors[today]}
                rows={(stops) => rows(stops, today)}
                maps={direction}
                open={(s) => {
                  choose(today);
                  select(s);
                }}
                tomorrow={plans[today + 1]?.[0]}
                late={
                  shared.data?.edit
                    ? (by) => void runLate(today, by)
                    : undefined
                }
              />
            ) : (
              <section className="hero">
                <img src={skyline} alt="" />
                <div>
                  <span className="eyebrow">INDONESIA · 8–11 JAN 2027</span>
                  <h1>Jakarta</h1>
                  <p>4 days · {(group?.length || 4) + " people"} · WIB</p>
                  <button className="primary" onClick={() => go("Itinerary")}>
                    Itinerary <ArrowRight size={16} />
                  </button>
                </div>
              </section>
            )}
            <div className="grid">
              <article>
                <div className="between section">
                  <h2 className="label">Days</h2>
                  <button
                    onClick={() => {
                      setView("map");
                      go("Itinerary");
                    }}
                  >
                    <MapIcon size={16} />
                    Map
                  </button>
                </div>
                {titles.map((t, i) => (
                  <button
                    className="row"
                    key={t}
                    onClick={() => {
                      choose(i);
                      go("Itinerary");
                    }}
                  >
                    <span className={"date " + colors[i]}>
                      {dates[i].split(" ")[0]}
                      <strong>{8 + i}</strong>
                    </span>
                    <span className="grow">
                      <b>{t}</b>
                      <small>
                        {plans[i].length} stops · from {hhmm(plans[i][0].time)}
                      </small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                ))}
                {(user || saved) && <OfflineSwitch days={shared.data?.days} />}
              </article>
              {!saved && (
                <div className="stack">
                  {group && (
                    <Group
                      group={group}
                      manage={owner ? () => go("Profile") : undefined}
                    />
                  )}
                  {today < 0 && (
                    <Checklist
                      signedIn={!!user}
                      group={group}
                      editor={!!shared.data?.edit}
                    />
                  )}
                  <article>
                    <div className="between section">
                      <h2 className="label">Budget</h2>
                      <button onClick={() => go("Wallet")}>
                        <Wallet size={16} />
                        Wallet
                      </button>
                    </div>
                    {limit > 0 ? (
                      <>
                        <div className="between">
                          <b className="money">
                            RM {(limit - total).toFixed(2)} left
                          </b>
                          <small>of RM {limit}</small>
                        </div>
                        <progress value={Math.min(total, limit)} max={limit} />
                      </>
                    ) : (
                      <small>No budget set</small>
                    )}
                  </article>
                  <article>
                    <div className="between section">
                      <h2 className="label">Ideas · {ideas.length}</h2>
                      {add}
                    </div>
                    {ideas.slice(0, 2).map((idea, i) => (
                      <button
                        className="row"
                        key={idea.id ?? i}
                        onClick={() => go("Ideas")}
                      >
                        <span className="symbol lilac">
                          <MessagesSquare size={15} />
                        </span>
                        <span className="grow">
                          <b>{idea.title}</b>
                          {idea.author && <small>{idea.author}</small>}
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                    {!ideas.length && <small>Share the first idea.</small>}
                  </article>
                </div>
              )}
            </div>
          </>
        ) : page === "Activity" ? null : (
          <>
            <div className="between">
              <h1>{page}</h1>
              {page === "Ideas" && add}
            </div>
            {page === "Ideas" && user && (
              <div className="between ideasNote">
                <p>Votes are advisory.</p>
                <button aria-label="Refresh ideas" onClick={refresh}>
                  <RefreshCw size={18} />
                </button>
              </div>
            )}
            {page === "Itinerary" && (
              <>
                {tabs}
                <article>
                  <div className="between">
                    <h2>{titles[day]}</h2>
                    <div className="headTools">
                      {!user && !saved && view === "list" && (
                        <button onClick={() => toggle(!compare)}>
                          <GitBranch size={17} />
                          {compare ? "Close" : "What if?"}
                        </button>
                      )}
                      {!compare && (
                        <button
                          aria-pressed={view === "map"}
                          onClick={() =>
                            setView(view === "map" ? "list" : "map")
                          }
                        >
                          {view === "map" ? (
                            <ListIcon size={17} />
                          ) : (
                            <MapIcon size={17} />
                          )}
                          {view === "map" ? "List" : "Map"}
                        </button>
                      )}
                    </div>
                  </div>
                  {view === "map" && !compare ? (
                    <>
                      <Area items={steps} open={select} />
                      {rows(steps, day)}
                    </>
                  ) : user ? (
                    <DayPlan
                      key={day}
                      shared={shared}
                      day={day}
                      owner={owner}
                      add={() => aim({ day, suggest: !shared.data?.edit })}
                      done={(text) => tell({ text })}
                      ideas={() => go("Ideas")}
                    >
                      {rows(steps, day)}
                    </DayPlan>
                  ) : compare ? (
                    <>
                      <p>
                        Choose stops for a shorter day. The confirmed plan stays
                        intact until you apply this version.
                      </p>
                      {days[day].stops.map((s) => (
                        <label className="row" key={s.time}>
                          <input
                            type="checkbox"
                            checked={alt.includes(s)}
                            onChange={() =>
                              branch({
                                ...alts,
                                [day]: days[day].stops.filter((x) =>
                                  x === s ? !alt.includes(x) : alt.includes(x),
                                ),
                              })
                            }
                          />
                          {hhmm(s.time)} · {s.name}
                        </label>
                      ))}
                      <p>
                        {steps.length} planned → {alt.length} selected
                      </p>
                      <button
                        className="primary"
                        disabled={!alt.length}
                        onClick={() => {
                          plan(plans.map((a, i) => (i === day ? alt : a)));
                          toggle(false);
                        }}
                      >
                        Apply in preview
                      </button>
                    </>
                  ) : (
                    rows(steps, day)
                  )}
                </article>
              </>
            )}
            {page === "Ideas" &&
              ideas.map((idea, i) => {
                function patch(fields: Partial<typeof idea>) {
                  list(
                    ideas.map((x) => (x === idea ? { ...x, ...fields } : x)),
                  );
                }
                const proposal = shared.data?.proposals.find(
                  (p) => p.idea === idea.id,
                );
                // A planned place keeps the idea's ID as its stop ID, so the
                // card follows the stop through moves, removal and undo.
                const on =
                  idea.place == null
                    ? undefined
                    : shared.data?.days.findIndex((d) =>
                        d.stops.some((s) => s.id === "idea-" + idea.id),
                      );
                return (
                  <IdeaCard
                    key={idea.id ?? "local-" + (ideas.length - i)}
                    idea={idea}
                    dates={dates}
                    busy={busy}
                    vote={() =>
                      user
                        ? void save(
                            "ideas/" + idea.id + "/vote",
                            { yes: !idea.vote },
                            () => {},
                          )
                        : patch({ vote: !idea.vote })
                    }
                    comment={(body, done) => {
                      if (user)
                        return void save(
                          "ideas/" + idea.id + "/comment",
                          { body },
                          done,
                        );
                      patch({
                        comments: [...idea.comments, { author: name, body }],
                      });
                      done();
                    }}
                    remove={
                      deletable && (!user || idea.mine || owner)
                        ? () => remove(idea)
                        : undefined
                    }
                    planned={on === undefined ? on : dates[on]}
                    plan={
                      on === -1 && shared.data?.edit
                        ? () => arrange(idea)
                        : undefined
                    }
                    review={
                      proposal &&
                      (() => {
                        choose(proposal.day);
                        go("Itinerary");
                      })
                    }
                  />
                );
              })}
            {page === "Wallet" && (
              <WalletPage w={wallet} limit={limit} go={go} />
            )}
            {page === "Profile" && !user && (
              <>
                <Access user={user} />
                {!invite && <PhoneAccess user={user} />}
              </>
            )}
            {page === "Profile" && user && (
              <article>
                <h2>
                  <UserRound /> {name}
                </h2>
                <p>
                  Your group sees your name. Budget and preferences are private.
                  Leave out documents and sensitive details.
                </p>
                <label>
                  Name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  Avatar initials
                  <input
                    maxLength={2}
                    value={avatar}
                    onChange={(e) => setAvatar(e.target.value)}
                  />
                </label>
                <label>
                  Budget in MYR
                  <input
                    type="number"
                    min="1"
                    value={limit || ""}
                    onChange={(e) => setLimit(Math.max(0, +e.target.value))}
                  />
                </label>
                <label>
                  General constraints
                  <input
                    value={needs}
                    onChange={(e) => setNeeds(e.target.value)}
                  />
                </label>
                <label>
                  Dietary restrictions
                  <input
                    value={diet}
                    onChange={(e) => setDiet(e.target.value)}
                  />
                </label>
                <button
                  disabled={busy || !name.trim()}
                  className="primary"
                  onClick={() =>
                    save(
                      "profile",
                      {
                        name,
                        avatar,
                        limit: limit || null,
                        diet,
                        needs,
                        version: user.version,
                      },
                      () => location.reload(),
                    )
                  }
                >
                  {" "}
                  <Check /> Save profile
                </button>
              </article>
            )}
            {page === "Profile" && user?.role === "owner" && (
              <Members shared={shared} removable={removable} />
            )}
            {page === "Profile" && user && (
              <>
                <PhoneAccess user={user} />
                <Access user={user} />
              </>
            )}
            {page === "Components" && (
              <article>
                <h2>Surfaces & actions</h2>
                <div className="samples">
                  {colors.map((x) => (
                    <b key={x} className={x}>
                      {x}
                    </b>
                  ))}
                </div>
                {tabs}
                {rows([days[0].stops[0]], 0)}
                {add}
                <button disabled>Unavailable</button>
                <p role="status">Offline example · Changes pending</p>
                <p role="alert">Conflict example · Review departure time</p>
              </article>
            )}
            {page === "Components" && (
              <article>
                <PlaceLookupSamples />
              </article>
            )}
            {page === "Components" && (
              <article>
                <TodaySamples
                  stops={days[1].stops as Stop[]}
                  rows={(stops) => rows(stops, 1)}
                  maps={direction}
                  open={(s) => {
                    choose(1);
                    select(s);
                  }}
                />
              </article>
            )}
            {page === "Components" && (
              <article>
                <StopSamples />
              </article>
            )}
            {page === "Components" && <IdeaSamples dates={dates} />}
            {page === "Components" && (
              <article>
                <WalletSamples />
              </article>
            )}
          </>
        )}
        <Updates manual={page === "Profile"} />
        <footer>
          <span>
            {user
              ? "Synced with your group"
              : saved
                ? "Saved copy · Read only"
                : "Guest preview · Changes reset on refresh"}
          </span>
          {page === "Profile" && (
            <button onClick={() => go("Components")}>
              <Palette size={16} />
              Components
            </button>
          )}
        </footer>
      </main>
      {target && (
        <StopSheet
          target={target}
          label={dates[target.day]}
          shared={shared}
          owner={owner}
          close={() => aim(null)}
          saved={(op) => {
            aim(null);
            changed(target.day, op);
          }}
          suggested={(problem) => {
            aim(null);
            go("Ideas");
            tell({ text: problem ?? "Shared with the group" });
          }}
        />
      )}
      {planning && (
        <PlanSheet
          start={{
            id: "idea-" + planning.id,
            name: planning.title.slice(0, 100),
            notes: planning.details.slice(0, 600),
            placeId: planning.place || undefined,
          }}
          dates={dates}
          first={day}
          shared={shared}
          owner={owner}
          close={() => arrange(null)}
          saved={(day, op) => {
            arrange(null);
            changed(day, op);
          }}
        />
      )}
      {sharing && (
        <IdeaSheet
          guest={!user}
          places={placing}
          close={() => share(false)}
          send={async (idea, nonce) => {
            if (user) {
              await api("ideas", { ...idea, nonce });
              await refresh();
            } else list([{ ...idea, vote: false, comments: [] }, ...ideas]);
            share(false);
            go("Ideas");
            tell({
              text: user ? "Shared with the group" : "Added to this preview",
            });
          }}
        />
      )}
      <div className="toastArea" role="status">
        {toast && (
          <div className="toast">
            <span>{toast.text}</span>
            {toast.op && <button onClick={undo}>Undo</button>}
          </div>
        )}
      </div>
      <dialog className="sheet" ref={dlg} onClose={() => select(null)}>
        {stop && (
          <>
            <div className="between">
              <b>{hhmm(stop.time)} WIB</b>
              <button aria-label="Close" onClick={() => dlg.current?.close()}>
                <X />
              </button>
            </div>
            <h2>{stop.name}</h2>
            {stop.notes && <p>{stop.notes}</p>}
            {user &&
              stop.id &&
              shared.data &&
              (shared.data.days[day].stops.some(
                (s) =>
                  s.id === stop.id &&
                  s.name === stop.name &&
                  s.time === stop.time &&
                  s.notes === stop.notes &&
                  s.transport === stop.transport &&
                  s.placeId === stop.placeId,
              ) ? (
                <StopVote
                  id={stop.id}
                  day={day}
                  version={shared.data.days[day].version}
                  counts={shared.data.days[day].opinions?.[stop.id]}
                  sync={shared.sync}
                />
              ) : (
                <p>This stop changed. Reopen it to vote.</p>
              ))}
            <div className="actions">
              {live && (
                <button
                  onClick={() => {
                    aim({ day, stop: live, suggest: !mayEdit });
                    dlg.current?.close();
                  }}
                >
                  <Pencil size={16} /> {mayEdit ? "Edit" : "Suggest a change"}
                </button>
              )}
              <a
                className="primary"
                href={direction(stop)}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps <ExternalLink size={16} />
              </a>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
window.addEventListener("hashchange", () => {
  if (location.hash.startsWith("#pair=")) location.reload();
});
const root = createRoot(document.getElementById("root")!);
const wait = (ms: number) =>
  new Promise<never>((_, fail) => setTimeout(fail, ms, Error("slow")));
/**
 * With a saved copy, open it when the API can't be reached soon, then switch
 * to the live app as soon as it can. Being signed out deletes the copy.
 */
async function start() {
  const live = api("me");
  let saved = offline.copy();
  try {
    const user = await (saved ? Promise.race([live, wait(4000)]) : live);
    if (!user) walletQueue.forget();
    if (!user && saved) await offline.clear();
    root.render(<App key="live" user={user} />);
    return;
  } catch {
    if (!saved) return root.render(<App key="live" user={null} />);
  }
  root.render(<App key="saved" user={null} saved={saved} />);
  let trying = false;
  async function retry(pending?: Promise<Member | null>) {
    if (trying || document.hidden) return;
    trying = true;
    try {
      const user = await (pending ?? api("me"));
      clearInterval(id);
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
      if (!user) walletQueue.forget();
      if (!user) await offline.clear();
      root.render(<App key="live" user={user} />);
      trying = true;
      return;
    } catch {
      trying = false;
    }
  }
  const again = () => void retry();
  const id = setInterval(again, 10000);
  window.addEventListener("online", again);
  document.addEventListener("visibilitychange", again);
  void retry(live); // it may only have been slow
}
void start();
