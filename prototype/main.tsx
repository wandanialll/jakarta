import { Activity, Updates } from "./activity";
import { StopVote } from "./stopVote";
import { PlaceLookupSamples, mapsLink } from "./place";
import { DayEditor, Editors, usePlan } from "./shared";
import {
  Access,
  PhoneAccess,
  api,
  pairing,
  invite,
  type Idea,
  type Member,
} from "./members";
import { interpret } from "./interpret";
import { useMemo, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  CalendarDays,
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
  ExternalLink,
  X,
  Heart,
  Palette,
  Compass,
  UserRound,
  Sun,
  Moon,
  GitBranch,
  Check,
  ClipboardPaste,
  RefreshCw,
  MessageCircle,
  Trash2,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./style.css";
import skyline from "./skyline.svg";
import { days, budget, fx } from "./trip.json";

const nav = [
  ["Home", House],
  ["Itinerary", CalendarDays],
  ["Explore", MapIcon],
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
      : /residence/i.test(s.name)
        ? Hotel
        : /nasi|dinner|pagi sore|food/i.test(s.name)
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
      <p>
        Approximate pins for known places. Repeated stops overlap. Use the list
        for directions.
      </p>
    </>
  );
}
function App({ user }: { user: Member | null }) {
  const route = () =>
    location.pathname.endsWith("/components/") ? "Components" : "Home";
  const [page, setPage] = useState(() =>
      invite || pairing
        ? "Profile"
        : user && location.hash === "#activity"
          ? "Activity"
          : route(),
    ),
    [day, choose] = useState(0),
    [stop, select] = useState<Stop | null>(null);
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
    matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light",
  );
  const [name, setName] = useState(user ? user.name : "You"),
    [avatar, setAvatar] = useState(user ? user.avatar : "Y"),
    [limit, setLimit] = useState(user ? (user.limit ?? 0) : 600),
    [diet, setDiet] = useState(user ? user.diet : ""),
    [needs, setNeeds] = useState(user ? user.needs : "");
  const [raw, paste] = useState(""),
    [draft, edit] = useState({ title: "", details: "" }),
    [error, warn] = useState("");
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
  const [expenses, spend] = useState(
    user ? [] : [{ label: "Airport train · sample", cost: 18 }],
  );
  const [notice, notify] = useState(""),
    [busy, working] = useState(false);
  const nonce = useRef("");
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
      notify(String(e));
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
  const [deletable, allowDelete] = useState(!user);
  useEffect(() => {
    if (user)
      fetch("/api/health", { cache: "no-store" })
        .then((r) => r.json())
        .then((h) => allowDelete(!!h.features?.includes("idea-delete")))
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
  const [local, plan] = useState(days.map((d) => d.stops));
  const shared = usePlan(!!user);
  const plans = useMemo(
    () =>
      shared.data?.days.map((d, i) =>
        d.stops.map((s) => ({
          ...s,
          maps: days[i].stops.find((x) => x.name === s.name)?.maps ?? null,
        })),
      ) ?? local,
    [shared.data, local],
  );
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (stop) dlg.current?.showModal();
  }, [stop]);
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
  }, [page, day]);
  const steps = plans[day],
    alt = alts[day] || steps,
    total = expenses.reduce((a, b) => a + b.cost, 0);
  const tabs = (
    <div className="tabs">
      {dates.map((d, i) => (
        <button key={d} aria-pressed={i === day} onClick={() => choose(i)}>
          {d}
        </button>
      ))}
    </div>
  );
  function rows(items: Stop[]) {
    return items.map((s, i) => {
      const Icon = icon(s);
      return (
        <button className="row" key={s.time + i} onClick={() => select(s)}>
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
            <Icon size={20} />
          </span>
          <span className="grow">
            <b>{s.name}</b>
            <small>{s.transport}</small>
            {s.id && shared.data?.days[day]?.opinions?.[s.id] && (
              <small>
                {shared.data.days[day].opinions?.[s.id].yes} support ·{" "}
                {shared.data.days[day].opinions?.[s.id].no} concerns
              </small>
            )}
          </span>
          <span className="time">{s.time}</span>
          <ChevronRight size={16} />
        </button>
      );
    });
  }
  const add = (
    <button
      className="primary"
      onClick={() => {
        go("Add");
        warn("");
      }}
    >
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
        <button
          aria-label="Profile"
          className="avatar lilac"
          onClick={() => go("Profile")}
        >
          {avatar.slice(0, 2)}
        </button>
      </header>
      <main>
        <div id="feed" />
        {shared.error && <p role="alert">{shared.error}</p>}
        {notice && <p role="alert">{notice}</p>}
        {page === "Home" ? (
          <>
            <section className="hero">
              <img src={skyline} alt="" />
              <div>
                <label className="eyebrow">
                  INDONESIA &nbsp; / &nbsp; 08 – 11 JAN 2027
                </label>
                <h1>Jakarta</h1>
                <p>4 days &nbsp; · &nbsp; 4 travellers &nbsp; · &nbsp; WIB</p>
                <button className="primary" onClick={() => go("Itinerary")}>
                  View itinerary <ArrowRight size={17} />
                </button>
              </div>
            </section>
            <div className="grid">
              <article>
                <div className="between">
                  <h2>Day by day</h2>
                  <button onClick={() => go("Explore")}>
                    <MapIcon size={17} />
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
                        {plans[i].length} stops · {plans[i][0].time} start
                      </small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </article>
              <div className="stack">
                <article className="mint">
                  <div className="between">
                    <b>My budget</b>
                    <Wallet />
                  </div>
                  {limit > 0 ? (
                    <>
                      <h2>RM {(limit - total).toFixed(2)} left</h2>
                      <progress value={Math.min(total, limit)} max={limit} />
                    </>
                  ) : (
                    <p>No budget set</p>
                  )}
                  <button onClick={() => go("Wallet")}>
                    View wallet <ArrowRight size={16} />
                  </button>
                </article>
                <article className="lilac">
                  <div className="between">
                    <b>Group ideas</b>
                    <MessagesSquare />
                  </div>
                  <p>{ideas[0]?.title ?? "Share the first idea"}</p>
                  <div className="between">
                    <button onClick={() => go("Ideas")}>
                      See all ({ideas.length})
                    </button>
                    {add}
                  </div>
                </article>
              </div>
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
                <p>Votes show support. They never block a decision.</p>
                <button aria-label="Refresh ideas" onClick={refresh}>
                  <RefreshCw size={18} />
                </button>
              </div>
            )}
            {(page === "Itinerary" || page === "Explore") && (
              <>
                {tabs}
                <article>
                  <div className="between">
                    <h2>{titles[day]}</h2>
                    {page === "Itinerary" && !user && (
                      <button onClick={() => toggle(!compare)}>
                        <GitBranch size={17} />
                        {compare ? "Close" : "What if?"}
                      </button>
                    )}
                  </div>
                  {page === "Explore" ? (
                    <>
                      <Area items={steps} open={select} />
                      {rows(steps)}
                    </>
                  ) : user ? (
                    <>
                      <DayEditor
                        key={day}
                        shared={shared}
                        day={day}
                        owner={user.role === "owner"}
                        ideas={() => go("Ideas")}
                      />
                      <h3>Current plan</h3>
                      {rows(steps)}
                    </>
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
                          {s.time} · {s.name}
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
                    rows(steps)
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
                return (
                  <article className="idea" key={idea.id ?? ideas.length - i}>
                    <div className="ideaMeta">
                      {idea.author && <b>{idea.author}</b>}
                      {idea.decision && (
                        <span
                          className={
                            "pill " +
                            (idea.decision.startsWith("Applied")
                              ? "mint"
                              : idea.decision.startsWith("Open")
                                ? "lilac"
                                : "")
                          }
                        >
                          {idea.decision.startsWith("Applied") ? (
                            <Check size={14} />
                          ) : (
                            <GitBranch size={14} />
                          )}
                          {idea.decision}
                        </span>
                      )}
                    </div>
                    <h2 className="wrap">{idea.title}</h2>
                    {idea.details && <p className="wrap">{idea.details}</p>}
                    <div className="tools">
                      <button
                        className="peach"
                        aria-pressed={idea.vote}
                        disabled={busy}
                        onClick={() =>
                          user
                            ? save(
                                "ideas/" + idea.id + "/vote",
                                { yes: !idea.vote },
                                () => {},
                              )
                            : patch({ vote: !idea.vote })
                        }
                      >
                        <Heart
                          size={17}
                          fill={idea.vote ? "currentColor" : "none"}
                        />
                        {idea.vote ? "In favour" : "Vote in favour"} ·{" "}
                        {idea.count ?? Number(idea.vote)}
                      </button>
                      {shared.data?.proposals
                        .filter((p) => p.idea === idea.id)
                        .map((p) => (
                          <button
                            className="lilac"
                            key={p.idea}
                            onClick={() => {
                              choose(p.day);
                              go("Itinerary");
                            }}
                          >
                            Review day {p.day + 1} <ArrowRight size={16} />
                          </button>
                        ))}
                      {deletable &&
                        (!user || idea.mine || user.role === "owner") && (
                          <button
                            aria-label={"Delete " + idea.title}
                            disabled={busy}
                            onClick={() => remove(idea)}
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                    </div>
                    <section className="comments" aria-label="Comments">
                      <small>
                        <MessageCircle size={14} />
                        {idea.comments.length
                          ? idea.comments.length +
                            (idea.comments.length === 1
                              ? " comment"
                              : " comments")
                          : "No comments yet"}
                      </small>
                      {idea.comments.map((c, j) => (
                        <p key={j}>
                          <b>{c.author}</b>
                          <span className="wrap">{c.body}</span>
                        </p>
                      ))}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = e.currentTarget,
                            c = String(new FormData(f).get("comment")).trim();
                          if (!c) return;
                          if (user)
                            return void save(
                              "ideas/" + idea.id + "/comment",
                              { body: c },
                              () => f.reset(),
                            );
                          patch({
                            comments: [
                              ...idea.comments,
                              { author: name, body: c },
                            ],
                          });
                          f.reset();
                        }}
                      >
                        <input
                          aria-label="Comment"
                          name="comment"
                          required
                          placeholder="Add a comment"
                        />
                        <button disabled={busy}>Post</button>
                      </form>
                    </section>
                  </article>
                );
              })}
            {page === "Add" && (
              <article>
                <h2>Smart Paste</h2>
                <p>
                  Type an idea or paste text, a trial link or JSON.{" "}
                  {user
                    ? "Confirmed ideas are shared with members."
                    : "Use sample data only."}
                </p>
                <textarea
                  aria-label="Paste idea"
                  placeholder="Find a café near Monas…"
                  value={raw}
                  maxLength={10000}
                  onChange={(e) => {
                    paste(e.target.value);
                    edit({ title: "", details: "" });
                    warn("");
                  }}
                />
                <button
                  className="mint"
                  disabled={!raw.trim()}
                  onClick={() => {
                    try {
                      edit(interpret(raw));
                      warn("");
                    } catch {
                      warn(
                        "Check the title, day and version, or paste plain text.",
                      );
                    }
                  }}
                >
                  <ClipboardPaste size={18} />
                  Preview
                </button>
                <p role="alert">{error}</p>
                <label>
                  Title
                  <input
                    value={draft.title}
                    onChange={(e) => edit({ ...draft, title: e.target.value })}
                  />
                </label>
                <label>
                  Details
                  <textarea
                    value={draft.details}
                    onChange={(e) =>
                      edit({ ...draft, details: e.target.value })
                    }
                  />
                </label>
                <button
                  className="primary"
                  disabled={busy || !draft.title.trim()}
                  onClick={() => {
                    if (user) {
                      nonce.current ||= crypto.randomUUID();
                      return void save(
                        "ideas",
                        { ...draft, nonce: nonce.current },
                        () => {
                          nonce.current = "";
                          paste("");
                          edit({ title: "", details: "" });
                          go("Ideas");
                        },
                      );
                    }
                    list([{ ...draft, vote: false, comments: [] }, ...ideas]);
                    edit({ title: "", details: "" });
                    paste("");
                    go("Ideas");
                  }}
                >
                  Confirm idea
                </button>
              </article>
            )}
            {page === "Wallet" && (
              <article>
                <h2>RM {total.toFixed(2)} spent</h2>
                <p>
                  Personal budget {limit ? "RM " + limit : "unset"} · Trip
                  estimate RM {budget.per_person_myr.join("–")} per person
                </p>
                <p>
                  RM 1 ≈ IDR {fx.idr_per_myr} · {fx.as_of}
                </p>
                {expenses.map((e, i) => (
                  <div className="row" key={i}>
                    <b className="grow">{e.label}</b>RM {e.cost.toFixed(2)}
                    <button
                      aria-label={"Remove " + e.label}
                      onClick={() => spend(expenses.filter((x) => x !== e))}
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.currentTarget,
                      d = new FormData(f);
                    if (String(d.get("item")).trim())
                      spend([
                        ...expenses,
                        {
                          label: String(d.get("item")),
                          cost: Number(d.get("cost")),
                        },
                      ]);
                    f.reset();
                  }}
                >
                  <input
                    required
                    placeholder="Item"
                    aria-label="Item"
                    name="item"
                  />
                  <input
                    required
                    type="number"
                    min=".01"
                    step=".01"
                    name="cost"
                    placeholder="MYR"
                    aria-label="MYR"
                  />
                  <button className="primary">Add</button>
                </form>
                <button onClick={() => go("Profile")}>Edit budget</button>
              </article>
            )}
            {page === "Profile" && (
              <>
                {!invite && <PhoneAccess user={user} />}
                <Access user={user} />
              </>
            )}
            {page === "Profile" && user?.role === "owner" && (
              <Editors shared={shared} />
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
                {rows([days[0].stops[0]])}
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
          </>
        )}
        <Updates />
        <footer>
          <span>
            {user
              ? "Profile, ideas and saved days sync · Wallet entries reset on refresh"
              : "Guest preview · Changes reset on refresh"}
          </span>
          <button onClick={() => go("Components")}>
            <Palette size={16} />
            Components
          </button>
        </footer>
      </main>
      <dialog ref={dlg} onClose={() => select(null)}>
        {stop && (
          <>
            <div className="between">
              <b>{stop.time} WIB</b>
              <button aria-label="Close" onClick={() => dlg.current?.close()}>
                <X />
              </button>
            </div>
            <h2>{stop.name}</h2>
            <p>{stop.notes}</p>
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
            <a
              className="primary"
              href={direction(stop)}
              target="_blank"
              rel="noreferrer"
            >
              Google Maps <ExternalLink size={16} />
            </a>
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
api("me")
  .catch(() => null)
  .then((user) => root.render(<App user={user} />));
