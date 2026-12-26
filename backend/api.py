"""Single-trip member service. Never place its state directory in a release."""

import asyncio
import hashlib, json, os, secrets, sqlite3, sys, time
from contextlib import closing, contextmanager, asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit
from threading import Lock

from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.responses import JSONResponse
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
import ledger
import webauthn as wa
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

ROOT = Path(os.environ.get("JAKARTA_STATE", "/var/lib/jakarta-api"))
ORIGIN = os.environ.get("JAKARTA_ORIGIN", "https://jakarta.wandanial.com")
RP = urlsplit(ORIGIN).hostname
COOKIE = "__Host-jakarta"
DAY = 86400


def now():
    return int(time.time())


def token():
    return secrets.token_urlsafe(32)


def digest(t):
    return hashlib.sha256(t.encode()).hexdigest()


def require(ok, code=403, msg="Access denied"):
    if not ok:
        raise HTTPException(code, msg)


@contextmanager
def db():
    c = sqlite3.connect(ROOT / "members.sqlite", timeout=5)
    c.row_factory = sqlite3.Row
    try:
        c.execute("pragma foreign_keys=ON")
        with c:
            c.execute("begin immediate")
            yield c
    finally:
        c.close()


# The shared checklist starts with the open tasks from todo.md (Dec 2026).
FIRST_TODOS = [
    "Everyone: All Indonesia arrival card (allindonesia.imigrasi.go.id), within 3 days before landing",
    "Passports valid 6+ months from 8 January",
    "Airline and terminal for Friday arrival and Monday 7:25 pm flight",
    "Airbnb: self check-in around 9 pm Friday; Monday checkout time",
    "Church: confirm JCC Saturday service time on WhatsApp",
    "Friend: OK with shopping on the Sabbath? Vegetarian?",
    "E-money card for the Bogor train",
    "By The Sea bag drop: check with @bytheseapik on Instagram",
    "National Museum and mangrove park foreigner prices",
    "eSIM bought; Grab and Gojek set up",
    "Rupiah cash for Friday night (Kebon Sirih is cash only)",
    "Travel insurance with flight-disruption cover",
    "Plug adapters (Indonesia: Type C/F)",
    "Check each bank app supports DuitNow QR in Indonesia",
    "Monas tower: confirm it has reopened after cleaning (@monumen.nasional)",
]


def migrate():
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    with closing(sqlite3.connect(ROOT / "members.sqlite")) as c, c:
        c.execute("pragma journal_mode=WAL")
        v = c.execute("pragma user_version").fetchone()[0]
        if v == 0:
            c.executescript("""
BEGIN IMMEDIATE;
CREATE TABLE members(id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('owner','member')), profile TEXT NOT NULL, version INTEGER DEFAULT 1);
CREATE UNIQUE INDEX one_owner ON members(role) WHERE role='owner';
CREATE TABLE keys(id BLOB PRIMARY KEY, member TEXT REFERENCES members, pub BLOB NOT NULL, counter INTEGER NOT NULL);
CREATE TABLE invites(hash TEXT PRIMARY KEY,role TEXT,expires INTEGER);
CREATE TABLE challenges(hash TEXT PRIMARY KEY,challenge BLOB,expires INTEGER,invite TEXT,uid TEXT,name TEXT);
CREATE TABLE sessions(hash TEXT PRIMARY KEY,member TEXT REFERENCES members,expires INTEGER);
CREATE TABLE ideas(id INTEGER PRIMARY KEY,member TEXT REFERENCES members,title TEXT,details TEXT,nonce TEXT,UNIQUE(member,nonce));
CREATE TABLE comments(id INTEGER PRIMARY KEY,member TEXT REFERENCES members,idea INTEGER REFERENCES ideas,body TEXT);
CREATE TABLE votes(member TEXT REFERENCES members,idea INTEGER REFERENCES ideas,PRIMARY KEY(member,idea));
PRAGMA user_version=1;
COMMIT;
""")
        if v in (0, 1):
            c.executescript("""
BEGIN IMMEDIATE;
ALTER TABLE sessions ADD COLUMN device TEXT NOT NULL DEFAULT 'Earlier session';
ALTER TABLE challenges ADD COLUMN pair TEXT;
CREATE TABLE pairs(ref TEXT PRIMARY KEY,binding TEXT UNIQUE,code TEXT UNIQUE,device TEXT,expires INTEGER,approved TEXT REFERENCES members);
PRAGMA user_version=2;
COMMIT;
""")
        if v in (0, 1, 2):
            c.executescript("""
BEGIN IMMEDIATE;
CREATE TABLE editors(member TEXT PRIMARY KEY REFERENCES members);
CREATE TABLE revisions(day INTEGER, version INTEGER, stops TEXT, author TEXT REFERENCES members, stamp INTEGER, reason TEXT, PRIMARY KEY(day,version));
CREATE TABLE proposals(idea INTEGER PRIMARY KEY REFERENCES ideas, day INTEGER, base INTEGER, stops TEXT, applied INTEGER);
""")
            seed = json.loads(Path(__file__).with_name("initial-days.json").read_text())
            for day, stops in enumerate(seed):
                c.execute(
                    "insert into revisions values(?,1,?,NULL,?,?)",
                    (day, json.dumps(stops), now(), "Original itinerary"),
                )
            c.execute("pragma user_version=3")
        if v in (0, 1, 2, 3):
            c.executescript("""
BEGIN IMMEDIATE;
ALTER TABLE members ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
CREATE TABLE reactions(day INTEGER,stop TEXT,member TEXT REFERENCES members,value INTEGER,PRIMARY KEY(day,stop,member));
CREATE TABLE activity(id INTEGER PRIMARY KEY,actor TEXT REFERENCES members,kind TEXT,text TEXT,day INTEGER,idea INTEGER,stamp INTEGER);
CREATE TABLE subscriptions(endpoint TEXT UNIQUE,session TEXT PRIMARY KEY REFERENCES sessions(hash) ON DELETE CASCADE,info TEXT,pending INTEGER,attempts INTEGER DEFAULT 0,retry INTEGER DEFAULT 0);
PRAGMA user_version=4;
COMMIT;
""")
        if v in (0, 1, 2, 3, 4):
            c.executescript("""
BEGIN IMMEDIATE;
CREATE TABLE wallet_entries(id TEXT PRIMARY KEY,creator TEXT NOT NULL REFERENCES members,kind TEXT NOT NULL,body TEXT NOT NULL,revision INTEGER NOT NULL,void INTEGER NOT NULL DEFAULT 0,stamp INTEGER NOT NULL);
CREATE TABLE wallet_submissions(id TEXT PRIMARY KEY,actor TEXT NOT NULL REFERENCES members,fingerprint TEXT NOT NULL,result TEXT NOT NULL);
PRAGMA user_version=5;
COMMIT;
""")
        if v in (0, 1, 2, 3, 4, 5):
            c.executescript("""
BEGIN IMMEDIATE;
ALTER TABLE members ADD COLUMN removed INTEGER NOT NULL DEFAULT 0;
PRAGMA user_version=6;
COMMIT;
""")
        if v in (0, 1, 2, 3, 4, 5, 6):
            c.executescript("""
BEGIN IMMEDIATE;
ALTER TABLE ideas ADD COLUMN place TEXT;
PRAGMA user_version=7;
COMMIT;
""")
        if v in (0, 1, 2, 3, 4, 5, 6, 7):
            c.executescript("""
BEGIN IMMEDIATE;
CREATE TABLE todos(id INTEGER PRIMARY KEY,text TEXT NOT NULL,who TEXT REFERENCES members,done_by TEXT REFERENCES members,done_at INTEGER,creator TEXT REFERENCES members,stamp INTEGER NOT NULL,removed INTEGER NOT NULL DEFAULT 0);
""")
            for t in FIRST_TODOS:
                c.execute("insert into todos(text,stamp) values(?,?)", (t, now()))
            c.execute("pragma user_version=8")
            c.execute("commit")
        elif v != 8:
            raise RuntimeError("Unsupported database schema")


@asynccontextmanager
async def startup(app):
    migrate()
    worker = asyncio.create_task(pump()) if (ROOT / "push.pem").exists() else None
    try:
        yield
    finally:
        if worker:
            worker.cancel()


app = FastAPI(lifespan=startup, docs_url=None, redoc_url=None, openapi_url=None)
hits = {}
lock = Lock()


@app.middleware("http")
async def guard(request: Request, next_handler):
    if request.method != "GET":
        if (
            request.headers.get("origin") != ORIGIN
            or request.headers.get("x-jakarta") != "1"
            or request.headers.get("content-type") != "application/json"
        ):
            return Response(status_code=403)
        if not 0 < int(request.headers.get("content-length", "0")) <= 65536:
            return Response(status_code=413)
        with lock:
            minute = now() // 60
            if hits.get("minute") != minute:
                hits.clear()
                hits["minute"] = minute
            ip = request.client.host
            bucket = (ip, "poll" if request.url.path == "/api/pair/claim" else "write")
            hits[bucket] = hits.get(bucket, 0) + 1
            if request.url.path in ("/api/pair/start", "/api/pair/review"):
                k = (ip, request.url.path)
                hits[k] = hits.get(k, 0) + 1
                if hits[k] > 6:
                    return JSONResponse(
                        {"detail": "Too many attempts. Wait a minute."}, 429
                    )
            if hits[bucket] > (240 if bucket[1] == "poll" else 60):
                return Response(status_code=429)
    res = await next_handler(request)
    res.headers["Cache-Control"] = "private, no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    return res


from fastapi.exceptions import RequestValidationError


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Check the submitted fields."}, 422)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)


class Begin(Input):
    invite: str = Field(default="", max_length=100)
    name: str = Field(default="", max_length=60)


class Finish(Input):
    ticket: str = Field(max_length=64)
    credential: dict


class Profile(Input):
    name: str = Field(min_length=1, max_length=60)
    avatar: str = Field(max_length=8)
    diet: str = Field(max_length=500)
    needs: str = Field(max_length=500)
    limit: float | None = Field(default=None, gt=0, le=10000000, allow_inf_nan=False)
    version: int


class Idea(Input):
    title: str = Field(min_length=1, max_length=120)
    details: str = Field(max_length=12000)
    nonce: str = Field(min_length=8, max_length=64)
    # None: an idea in words. "": a place as typed. Otherwise Google's place ID.
    place: str | None = Field(default=None, pattern=r"^([A-Za-z0-9_-]{8,255})?$")


class Comment(Input):
    body: str = Field(min_length=1, max_length=1000)


class Vote(Input):
    yes: bool


class Ref(Input):
    ref: str = Field(min_length=12, max_length=12)


def issue(c, role):
    value = token()
    c.execute("insert into invites values(?,?,?)", (digest(value), role, now() + DAY))
    return value


def member(c, r, owner=False):
    user = c.execute(
        "select m.* from members m join sessions s on s.member=m.id where s.hash=? and s.expires>? and m.removed=0",
        (digest(r.cookies.get(COOKIE, "")), now()),
    ).fetchone()
    require(user, 401, "Sign in again.")
    if owner:
        require(user["role"] == "owner")
    return user


def invitation(c, h):
    row = c.execute(
        "select role from invites where hash=? and expires>?", (h, now())
    ).fetchone()
    require(row, 403, "Invitation invalid or expired.")
    return row[0]


@app.get("/api/health")
def health():
    with db() as c:
        return {
            "schema": c.execute("pragma user_version").fetchone()[0],
            # Lets a newer static UI offer actions only once this API has them.
            "features": ["idea-delete", "wallet", "member-remove", "idea-place", "todos"],
        }


@app.post("/api/begin")
def begin(p: Begin):
    ticket = token()
    uid = token()
    with db() as c:
        for table in ("challenges", "sessions", "invites"):
            c.execute(f"delete from {table} where expires<=?", (now(),))
        h = digest(p.invite) if p.invite else None
        if h:
            invitation(c, h)
            require(p.name, 422, "Enter a name.")
            options = wa.generate_registration_options(
                rp_id=RP,
                rp_name="Jakarta",
                user_name=p.name + " · " + uid[:6],
                user_display_name=p.name,
                user_id=uid.encode(),
                authenticator_selection=AuthenticatorSelectionCriteria(
                    resident_key=ResidentKeyRequirement.REQUIRED,
                    require_resident_key=True,
                    user_verification=UserVerificationRequirement.REQUIRED,
                ),
            )
        else:
            options = wa.generate_authentication_options(
                rp_id=RP, user_verification=UserVerificationRequirement.REQUIRED
            )
        c.execute(
            "insert into challenges(hash,challenge,expires,invite,uid,name) values(?,?,?,?,?,?)",
            (digest(ticket), options.challenge, now() + 180, h, uid, p.name),
        )
    return {"ticket": ticket, "options": json.loads(wa.options_to_json(options))}


@app.post("/api/finish")
def finish(p: Finish, response: Response, request: Request):
    with db() as c:
        ch = c.execute(
            "delete from challenges where hash=? and expires>? returning *",
            (digest(p.ticket), now()),
        ).fetchone()
    require(ch, 400, "Try again with a new challenge.")
    args = dict(
        credential=p.credential,
        expected_challenge=ch["challenge"],
        expected_origin=ORIGIN,
        expected_rp_id=RP,
        require_user_verification=True,
    )
    with db() as c:
        try:
            if ch["invite"]:
                role = invitation(c, ch["invite"])
                result = wa.verify_registration_response(**args)
                uid = ch["uid"]
                profile = dict(
                    name=ch["name"], avatar=ch["name"][0], limit=None, needs="", diet=""
                )
                c.execute(
                    "insert into members(id,role,profile) values(?,?,?)",
                    (uid, role, json.dumps(profile)),
                )
                c.execute(
                    "insert into keys values(?,?,?,?)",
                    (
                        result.credential_id,
                        uid,
                        result.credential_public_key,
                        result.sign_count,
                    ),
                )
                c.execute("delete from invites where hash=?", (ch["invite"],))
            else:
                key = c.execute(
                    "select * from keys where id=?",
                    (wa.base64url_to_bytes(p.credential["rawId"]),),
                ).fetchone()
                require(key)
                uid = key["member"]
                require(
                    wa.base64url_to_bytes(p.credential["response"]["userHandle"])
                    == uid.encode()
                )
                result = wa.verify_authentication_response(
                    **args,
                    credential_public_key=key["pub"],
                    credential_current_sign_count=key["counter"],
                )
                c.execute(
                    "update keys set counter=? where id=?",
                    (result.new_sign_count, key["id"]),
                )
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(400, "Passkey verification failed.") from None
        if ch["pair"]:
            require(
                c.execute(
                    "update pairs set approved=? where ref=? and approved is null and expires>? and binding!=?",
                    (uid, ch["pair"], now(), digest(request.cookies.get(PAIR, ""))),
                ).rowcount
                == 1,
                410,
                "Request expired or cancelled.",
            )
            return {"approved": True}
        return create_session(c, request, response, uid, device(request))


def create_session(c, request, response, uid, label):
    session = token()
    c.execute(
        "delete from sessions where hash=?",
        (digest(request.cookies.get(COOKIE, "")),),
    )
    c.execute(
        "insert into sessions values(?,?,?,?)",
        (digest(session), uid, now() + 14 * DAY, label),
    )
    response.set_cookie(
        COOKIE,
        session,
        max_age=14 * DAY,
        secure=True,
        httponly=True,
        samesite="lax",
        path="/",
    )
    return {"ok": True}


PAIR = "__Host-jakarta-pair"


def device(request):
    ua = request.headers.get("user-agent", "")
    browser = next(
        (
            name
            for key, name in [
                ("Edg/", "Edge"),
                ("Firefox", "Firefox"),
                ("CriOS", "Chrome"),
                ("Chrome", "Chrome"),
                ("Safari", "Safari"),
            ]
            if key in ua
        ),
        "Browser",
    )
    osname = next(
        (
            x
            for x in ["iPhone", "iPad", "Windows", "Android", "Macintosh", "Linux"]
            if x in ua
        ),
        "unknown device",
    )
    return browser + " on " + osname


class PairCode(Input):
    code: str = Field(pattern=r"^[0-9]{6}$")


class PairId(Input):
    ref: str = Field(min_length=43, max_length=43)


@app.post("/api/pair/start")
def pair_start(request: Request, response: Response):
    secret = token()
    ref = token()
    with db() as c:
        c.execute(
            "delete from pairs where expires<=? or binding=?",
            (now(), digest(request.cookies.get(PAIR, ""))),
        )
        for _ in range(10):
            code = f"{secrets.randbelow(1000000):06d}"
            if c.execute(
                "insert or ignore into pairs values(?,?,?,?,?,NULL)",
                (ref, digest(secret), digest(code), device(request), now() + 120),
            ).rowcount:
                break
        else:
            raise HTTPException(503, "Try again later.")
    response.set_cookie(
        PAIR,
        secret,
        max_age=120,
        secure=True,
        httponly=True,
        samesite="strict",
        path="/",
    )
    return dict(code=code, ref=ref)


@app.post("/api/pair/review")
def review(p: PairCode, request: Request):
    with db() as c:
        c.execute("delete from challenges where expires<=?", (now(),))
        row = c.execute(
            "select * from pairs where code=? and expires>? and approved is null and binding!=?",
            (digest(p.code), now(), digest(request.cookies.get(PAIR, ""))),
        ).fetchone()
        require(row, 404, "Code unavailable. Check the requesting screen.")
        options = wa.generate_authentication_options(
            rp_id=RP, user_verification=UserVerificationRequirement.REQUIRED
        )
        ticket = token()
        c.execute(
            "insert into challenges(hash,challenge,expires,pair) values(?,?,?,?)",
            (digest(ticket), options.challenge, row["expires"], row["ref"]),
        )
        return dict(
            ticket=ticket,
            options=json.loads(wa.options_to_json(options)),
            device=row["device"],
        )


@app.post("/api/pair/claim")
def claim(p: PairId, request: Request, response: Response):
    with db() as c:
        row = c.execute(
            "select * from pairs where ref=? and binding=? and expires>?",
            (p.ref, digest(request.cookies.get(PAIR, "")), now()),
        ).fetchone()
        require(row, 410, "Request expired or replaced.")
        require(
            not c.execute(
                "select 1 from sessions where hash=? and expires>?",
                (digest(request.cookies.get(COOKIE, "")), now()),
            ).fetchone(),
            409,
            "Already signed in.",
        )
        if not row["approved"]:
            return {"ok": False}
        c.execute("delete from pairs where ref=?", (p.ref,))
        response.delete_cookie(PAIR, secure=True, httponly=True, samesite="strict")
        return create_session(
            c, request, response, row["approved"], row["device"] + " · phone approval"
        )


@app.post("/api/pair/cancel")
def cancel(p: PairId, request: Request):
    with db() as c:
        c.execute(
            "delete from pairs where ref=? and binding=?",
            (p.ref, digest(request.cookies.get(PAIR, ""))),
        )
    return {}


@app.get("/api/devices")
def devices(request: Request):
    with db() as c:
        uid = member(c, request)["id"]
        current = digest(request.cookies[COOKIE])
        return [
            dict(
                ref=r["hash"][:12],
                device=r["device"],
                expires=r["expires"],
                current=r["hash"] == current,
            )
            for r in c.execute(
                "select * from sessions where member=? and expires>? order by expires desc",
                (uid, now()),
            )
        ]


@app.post("/api/devices/revoke")
def revoke_device(p: Ref, request: Request):
    with db() as c:
        uid = member(c, request)["id"]
        require(
            c.execute(
                "delete from sessions where member=? and substr(hash,1,12)=? and hash!=?",
                (uid, p.ref, digest(request.cookies[COOKIE])),
            ).rowcount
            == 1,
            404,
            "Session unavailable.",
        )
    return {}


@app.post("/api/logout")
def logout(request: Request, response: Response):
    with db() as c:
        c.execute(
            "delete from sessions where hash=?",
            (digest(request.cookies.get(COOKIE, "")),),
        )
    response.delete_cookie(COOKIE, secure=True, httponly=True)
    return {}


@app.get("/api/me")
def me(request: Request):
    if not request.cookies.get(COOKIE):
        return None
    with db() as c:
        u = member(c, request)
        data = dict(
            **json.loads(u["profile"]), role=u["role"], version=u["version"], invites=[]
        )
        if u["role"] == "owner":
            data["invites"] = [
                dict(i)
                for i in c.execute(
                    "select substr(hash,1,12) as ref,expires from invites where role='member' and expires>?",
                    (now(),),
                )
            ]
        return data


@app.post("/api/profile")
def profile(request: Request, p: Profile):
    with db() as c:
        u = member(c, request)
        require(
            u["version"] == p.version,
            409,
            "Profile changed elsewhere. Reload before saving.",
        )
        c.execute(
            "update members set profile=?,version=version+1 where id=?",
            (p.model_dump_json(exclude={"version"}), u["id"]),
        )
    return {}


@app.post("/api/invite")
def invite(request: Request):
    with db() as c:
        member(c, request, True)
        return {"invite": issue(c, "member")}


@app.post("/api/revoke")
def revoke(request: Request, p: Ref):
    with db() as c:
        member(c, request, True)
        c.execute(
            "delete from invites where substr(hash,1,12)=? and role='member'", (p.ref,)
        )
    return {}


def record(c, uid, kind, text, day=None, idea=None):
    event = c.execute(
        "insert into activity(actor,kind,text,day,idea,stamp) values(?,?,?,?,?,?)",
        (uid, kind, text, day, idea, now()),
    ).lastrowid
    c.execute(
        """update subscriptions set pending=?,attempts=0 where session in
        (select hash from sessions where member!=? and expires>?)""",
        (event, uid, now()),
    )


def vapid_key():
    from cryptography.hazmat.primitives import serialization as fmt
    import base64

    path = ROOT / "push.pem"
    if not path.exists():
        return None
    pub = fmt.load_pem_private_key(path.read_bytes(), None).public_key()
    return (
        base64.urlsafe_b64encode(
            pub.public_bytes(fmt.Encoding.X962, fmt.PublicFormat.UncompressedPoint)
        )
        .decode()
        .rstrip("=")
    )


@app.get("/api/activity")
def activity(request: Request):
    with db() as c:
        u = member(c, request)
        events = [
            dict(
                id=r["id"],
                author=json.loads(r["profile"])["name"],
                mine=r["actor"] == u["id"],
                kind=r["kind"],
                text=r["text"],
                day=r["day"],
                idea=r["idea"],
                stamp=r["stamp"],
            )
            for r in c.execute(
                "select a.*,m.profile from activity a join members m on m.id=a.actor order by a.id desc limit 60"
            )
        ]
        return dict(
            events=events,
            publicKey=vapid_key(),
            enabled=bool(
                c.execute(
                    "select 1 from subscriptions where session=?",
                    (digest(request.cookies[COOKIE]),),
                ).fetchone()
            ),
            seen=u["seen"],
        )


@app.post("/api/activity/read")
def read_events(request: Request):
    with db() as c:
        u = member(c, request)
        c.execute(
            "update members set seen=coalesce((select max(id) from activity),0) where id=?",
            (u["id"],),
        )
    return {}


class PushKeys(Input):
    auth: str = Field(pattern=r"^[A-Za-z0-9_-]{22}$")
    p256dh: str = Field(pattern=r"^[A-Za-z0-9_-]{87}$")


class Subscription(Input):
    endpoint: str = Field(
        max_length=2048,
        pattern=r"^https://(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/[a-zA-Z0-9._~:/?&=%+-]+$",
    )
    keys: PushKeys


@app.post("/api/push")
def subscribe(p: Subscription, request: Request):
    from cryptography.hazmat.primitives.asymmetric import ec

    with db() as c:
        member(c, request)
        require(vapid_key(), 503, "Push unavailable.")
        try:
            ec.EllipticCurvePublicKey.from_encoded_point(
                ec.SECP256R1(), wa.base64url_to_bytes(p.keys.p256dh)
            )
        except ValueError:
            raise HTTPException(422, "Invalid subscription.")
        c.execute(
            "insert or replace into subscriptions(endpoint,session,info) values(?,?,?)",
            (p.endpoint, digest(request.cookies[COOKIE]), p.model_dump_json()),
        )
    return {}


@app.post("/api/push/off")
def unsubscribe(request: Request):
    with db() as c:
        member(c, request)
        c.execute(
            "delete from subscriptions where session=?",
            (digest(request.cookies[COOKIE]),),
        )
    return {}


def deliver():
    import requests
    from pywebpush import webpush, WebPushException

    class Direct(requests.Session):
        def post(self, *args, **kwargs):
            kwargs["allow_redirects"] = False
            return super().post(*args, **kwargs)

    with db() as c:
        rows = c.execute(
            """select s.* from subscriptions s join sessions t on t.hash=s.session
         where pending is not null and attempts<3 and retry<=? and t.expires>? limit 12""",
            (now(), now()),
        ).fetchall()
    for row in rows:
        outcome = 0
        try:
            with Direct() as client:
                res = webpush(
                    subscription_info=json.loads(row["info"]),
                    data="update",
                    vapid_private_key=str(ROOT / "push.pem"),
                    vapid_claims={"sub": "https://" + RP},
                    ttl=600,
                    timeout=5,
                    requests_session=client,
                )
                outcome = res.status_code
        except WebPushException as exc:
            outcome = getattr(exc.response, "status_code", 0)
        except Exception:
            pass
        with db() as c:
            args = (row["session"], row["pending"])
            if outcome in (404, 410):
                c.execute(
                    "delete from subscriptions where session=? and pending=?", args
                )
            elif 200 <= outcome < 300:
                c.execute(
                    "update subscriptions set pending=NULL,retry=? where session=? and pending=?",
                    (now() + 30, *args),
                )
            else:
                c.execute(
                    "update subscriptions set attempts=attempts+1,retry=? where session=? and pending=?",
                    (now() + 60, *args),
                )


async def pump():
    while True:
        await asyncio.sleep(5)
        try:
            await asyncio.to_thread(deliver)
        except Exception:
            print("Push delivery deferred", file=sys.stderr)


@app.get("/api/maps")
def maps_key(request: Request):
    with db() as c:
        member(c, request)
    path = ROOT / "maps-browser-key"
    return {"key": path.read_text().strip() if path.exists() else ""}


class Reaction(Input):
    day: int = Field(ge=0, le=3)
    version: int
    stop: str
    value: int = Field(ge=-1, le=1)


@app.post("/api/reaction")
def react(p: Reaction, request: Request):
    with db() as c:
        uid = member(c, request)["id"]
        r = latest(c, p.day)
        require(r["version"] == p.version, 409, "Day changed. Reopen the stop.")
        s = next((x for x in json.loads(r["stops"]) if x["id"] == p.stop), None)
        require(s, 404)
        key = (p.day, p.stop, uid)
        previous = c.execute(
            "select value from reactions where day=? and stop=? and member=?", key
        ).fetchone()
        if (previous[0] if previous else 0) != p.value:
            c.execute("delete from reactions where day=? and stop=? and member=?", key)
            if p.value:
                c.execute("insert into reactions values(?,?,?,?)", (*key, p.value))
            record(
                c,
                uid,
                {-1: "Raised a concern", 1: "Supported a stop", 0: "Withdrew a vote"}[
                    p.value
                ],
                s["name"],
                day=p.day,
            )
    return {}


def opinions(c, day, uid):
    result = {}
    for r in c.execute("select * from reactions where day=?", (day,)):
        counts = result.setdefault(r["stop"], dict(yes=0, no=0, mine=0))
        counts["yes" if r["value"] == 1 else "no"] += 1
        if r["member"] == uid:
            counts["mine"] = r["value"]
    return result


class Stop(Input):
    placeId: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{8,255}$")
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,48}$")
    name: str = Field(min_length=1, max_length=100)
    time: str = Field(pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")
    notes: str = Field(max_length=600)
    transport: str = Field(max_length=160)
    fixed: bool


class Change(Input):
    day: int = Field(ge=0, le=3)
    version: int = Field(ge=1)
    stops: list[Stop] = Field(min_length=1, max_length=32)
    reason: str = Field(min_length=1, max_length=95)
    suggest: bool = False
    confirm: bool = False
    idea: int | None = None


class Editor(Input):
    id: str
    enabled: bool


class Person(Input):
    id: str = Field(min_length=1, max_length=64)


def can_edit(c, u):
    return u["role"] == "owner" or bool(
        c.execute("select 1 from editors where member=?", (u["id"],)).fetchone()
    )


@app.post("/api/editor")
def editor(p: Editor, request: Request):
    with db() as c:
        member(c, request, True)
        require(
            c.execute(
                "select 1 from members where id=? and role='member' and removed=0",
                (p.id,),
            ).fetchone(),
            404,
        )
        c.execute(
            "insert or ignore into editors values(?)"
            if p.enabled
            else "delete from editors where member=?",
            (p.id,),
        )
    return {}


@app.post("/api/members/remove")
def remove_member(p: Person, request: Request):
    """The owner takes someone off the trip. Access, votes and private profile
    fields go; their name stays on ideas, comments, history and shared costs."""
    with db() as c:
        u = member(c, request, True)
        row = c.execute(
            "select * from members where id=? and role='member' and removed=0", (p.id,)
        ).fetchone()
        require(row, 404, "This person is no longer on the trip.")
        old = json.loads(row["profile"])
        kept = dict(name=old["name"], avatar=old["avatar"], limit=None, needs="", diet="")
        c.execute("delete from pairs where approved=?", (p.id,))
        # Push subscriptions go with their sessions.
        for table in ("sessions", "keys", "editors", "reactions", "votes"):
            c.execute(f"delete from {table} where member=?", (p.id,))
        c.execute(
            "update members set removed=1,profile=?,version=version+1 where id=?",
            (json.dumps(kept), p.id),
        )
        record(c, u["id"], "Removed a member", old["name"])
    return {}


def latest(c, day):
    return c.execute(
        "select * from revisions where day=? order by version desc limit 1", (day,)
    ).fetchone()


def snapshot(r):
    return dict(
        version=r["version"],
        stops=json.loads(r["stops"]),
        reason=r["reason"],
        stamp=r["stamp"],
    )


def rebase(base, want, latest):
    """Put a suggestion made against `base` on top of the `latest` day. Other
    stops keep their newer details. None when it no longer fits: one of its
    stops has changed since, a time is taken, or nothing would change."""
    a, b, c = ({s["id"]: s for s in rows} for rows in (base, want, latest))
    touched = {k for k in a.keys() | b.keys() if a.get(k) != b.get(k)}
    if any(c.get(k) != a.get(k) for k in touched):
        return None
    for k in touched:
        if k in b:
            c[k] = b[k]
        else:
            del c[k]
    rows = sorted(c.values(), key=lambda s: s["time"])
    times = [s["time"] for s in rows]
    if not 1 <= len(rows) <= 32 or len(set(times)) < len(times) or rows == latest:
        return None
    return rows


def fitted(c, p):
    """An open proposal's stops for the day as it is now, or None."""
    day = latest(c, p["day"])
    if p["base"] == day["version"]:
        return json.loads(p["stops"])
    base = c.execute(
        "select stops from revisions where day=? and version=?", (p["day"], p["base"])
    ).fetchone()
    return base and rebase(
        json.loads(base["stops"]), json.loads(p["stops"]), json.loads(day["stops"])
    )


@app.get("/api/plan")
def shared(request: Request):
    with db() as c:
        u = member(c, request)
        people = (
            [
                dict(
                    id=r["id"],
                    name=json.loads(r["profile"])["name"],
                    edit=can_edit(c, r),
                )
                for r in c.execute(
                    "select * from members where role='member' and removed=0"
                )
            ]
            if u["role"] == "owner"
            else []
        )
        proposals = [
            dict(
                idea=r["idea"],
                day=r["day"],
                version=latest(c, r["day"])["version"],
                stops=stops,
                title=r["title"],
                author=json.loads(r["profile"])["name"],
            )
            for r in c.execute(
                "select p.*,i.title,m.profile from proposals p join ideas i on p.idea=i.id join members m on i.member=m.id where p.applied is null order by idea desc"
            )
            if (stops := fitted(c, r))
        ]
        return dict(
            days=[
                dict(**snapshot(latest(c, i)), opinions=opinions(c, i, u["id"]))
                for i in range(4)
            ],
            edit=can_edit(c, u),
            people=people,
            group=group(c, u),
            proposals=proposals,
        )


def group(c, u):
    """Who is on the trip, for every member: name, initials and role only.
    Budgets, diet and constraints stay private. Owner first, then by name."""
    out = []
    for r in c.execute("select * from members where removed=0").fetchall():
        profile = json.loads(r["profile"])
        role = "owner" if r["role"] == "owner" else "editor" if can_edit(c, r) else "member"
        out.append(
            dict(
                id=r["id"],
                name=profile["name"],
                avatar=profile.get("avatar") or profile["name"][:1],
                role=role,
                me=r["id"] == u["id"],
            )
        )
    return sorted(out, key=lambda m: (m["role"] != "owner", m["name"].lower()))


@app.get("/api/history/{day}")
def history(day: int, request: Request, before: int = 2147483647):
    with db() as c:
        member(c, request)
        return [
            dict(
                **snapshot(r),
                author=json.loads(r["profile"])["name"] if r["profile"] else "Jakarta",
            )
            for r in c.execute(
                "select r.*,m.profile from revisions r left join members m on m.id=r.author where day=? and r.version<? order by version desc limit 20",
                (day, before),
            )
        ]


def protected(rows):
    # Compare fixed details and relative order against retained stops.
    return [(s["id"], s) for s in rows if s["fixed"]]


@app.post("/api/plan")
def change(p: Change, request: Request):
    with db() as c:
        u = member(c, request)
        r = latest(c, p.day)
        require(
            r["version"] == p.version,
            409,
            "The day changed. Compare the latest plan before saving.",
        )
        old = json.loads(r["stops"])
        rows = [s.model_dump(exclude_none=True) for s in p.stops]
        require(len({s.id for s in p.stops}) == len(rows), 422, "Duplicate stop.")
        require(rows != old, 422, "Make a change first.")
        data = json.dumps(rows)
        if p.suggest:
            title = f"Day {p.day + 1} · {p.reason}"
            details = "\n".join(s.time + " · " + s.name for s in p.stops)
            idea = c.execute(
                "insert into ideas(member,title,details,nonce) values(?,?,?,?)",
                (u["id"], title, details, token()),
            ).lastrowid
            c.execute(
                "insert into proposals values(?,?,?,?,NULL)",
                (idea, p.day, p.version, data),
            )
            record(c, u["id"], "Suggested a change", title, p.day, idea)
            return {"idea": idea}
        require(can_edit(c, u), 403, "Editor access required.")
        if p.idea is not None:
            proposal = c.execute(
                "select * from proposals where idea=? and day=? and applied is null",
                (p.idea, p.day),
            ).fetchone()
            require(
                proposal and fitted(c, proposal) == rows,
                409,
                "Review the original proposal again.",
            )
            c.execute(
                "update proposals set applied=? where idea=?", (p.version + 1, p.idea)
            )
        save_day(c, u, p.day, p.version, old, rows, p.reason, p.confirm)
        return {"version": p.version + 1}


def save_day(c, u, day, version, old, rows, reason, confirm):
    """Publish rows as the next revision of a day. The app and the server-side
    plan command both come through here, so they share every check."""

    def positions(items):
        return {s["id"]: i for i, s in enumerate(items)}

    a, b = positions(old), positions(rows)
    moved = any(
        (a[k] < a[j]) != (b[k] < b[j])
        for k, _ in protected(old)
        if k in b
        for j in a.keys() & b.keys()
    )
    if moved or protected(old) != protected(rows):
        require(
            u["role"] == "owner" and confirm,
            403,
            "The owner must confirm changes to protected stops.",
        )
    require(
        all(x["time"] < y["time"] for x, y in zip(rows, rows[1:])),
        422,
        "Adjust the times to follow the order of stops.",
    )
    c.execute(
        "insert into revisions values(?,?,?,?,?,?)",
        (day, version + 1, json.dumps(rows), u["id"], now(), reason),
    )
    for stop in old:
        if stop["id"] not in b or rows[b[stop["id"]]] != stop:
            c.execute("delete from reactions where day=? and stop=?", (day, stop["id"]))
    record(c, u["id"], "Updated day " + str(day + 1), reason, day)


class Todo(Input):
    text: str = Field(min_length=1, max_length=200)


class TodoOp(Input):
    op: Literal["done", "undo", "assign", "remove"]
    who: str | None = Field(default=None, max_length=64)


def todo_list(c):
    names = {
        r["id"]: json.loads(r["profile"])["name"]
        for r in c.execute("select id,profile from members")
    }
    return [
        dict(
            id=r["id"],
            text=r["text"],
            who=r["who"],
            whoName=names.get(r["who"]),
            done=bool(r["done_at"]),
            doneBy=names.get(r["done_by"]),
            creator=r["creator"],
        )
        for r in c.execute("select * from todos where removed=0 order by id")
    ]


@app.get("/api/todos")
def todos(request: Request):
    """The group's checklist before the trip. Every member reads and ticks it."""
    with db() as c:
        member(c, request)
        return todo_list(c)


@app.post("/api/todos")
def todo_add(p: Todo, request: Request):
    with db() as c:
        u = member(c, request)
        require(
            c.execute("select count(*) from todos where removed=0").fetchone()[0] < 100,
            422,
            "The checklist is full.",
        )
        c.execute(
            "insert into todos(text,creator,stamp) values(?,?,?)", (p.text, u["id"], now())
        )
        return todo_list(c)


@app.post("/api/todos/{i}")
def todo_change(i: int, p: TodoOp, request: Request):
    with db() as c:
        u = member(c, request)
        t = c.execute("select * from todos where id=? and removed=0", (i,)).fetchone()
        require(t, 404, "That item is gone.")
        if p.op == "done":
            c.execute("update todos set done_by=?,done_at=? where id=?", (u["id"], now(), i))
        elif p.op == "undo":
            c.execute("update todos set done_by=NULL,done_at=NULL where id=?", (i,))
        elif p.op == "assign":
            if p.who:
                require(
                    c.execute(
                        "select 1 from members where id=? and removed=0", (p.who,)
                    ).fetchone(),
                    422,
                    "Choose someone on this trip.",
                )
            c.execute("update todos set who=? where id=?", (p.who, i))
        else:
            require(
                t["creator"] == u["id"] or can_edit(c, u),
                403,
                "Only whoever added it or an editor can remove it.",
            )
            c.execute("update todos set removed=1 where id=?", (i,))
        return todo_list(c)


@app.get("/api/public/plan")
def public_plan(response: Response):
    """The current itinerary for the public page and guests: the four days'
    stops only. No authors, reasons, reactions, ideas or member data."""
    response.headers["Cache-Control"] = "public, max-age=30"
    keep = ("id", "name", "time", "notes", "transport", "fixed")
    with db() as c:
        days = []
        for i in range(4):
            r = latest(c, i)
            stops = [{k: s[k] for k in keep if k in s} for s in json.loads(r["stops"])]
            days.append(dict(version=r["version"], stamp=r["stamp"], stops=stops))
        return dict(days=days)


def decision(c, idea):
    p = c.execute("select * from proposals where idea=?", (idea,)).fetchone()
    if not p:
        return None
    if p["applied"]:
        return f"Applied · revision {p['applied']}"
    return (
        "Open alternative"
        if fitted(c, p)
        else "Earlier plan · review before suggesting again"
    )


@app.get("/api/ideas")
def ideas(request: Request):
    with db() as c:
        u = member(c, request)
        names = {
            m["id"]: json.loads(m["profile"])["name"]
            for m in c.execute("select id,profile from members")
        }
        rows = []
        for i in c.execute("select * from ideas order by id desc limit 100"):
            votes = [
                v[0]
                for v in c.execute("select member from votes where idea=?", (i["id"],))
            ]
            comments = [
                {"author": names[x["member"]], "body": x["body"]}
                for x in c.execute(
                    "select * from comments where idea=? order by id", (i["id"],)
                )
            ]
            rows.append(
                dict(
                    id=i["id"],
                    author=names[i["member"]],
                    mine=i["member"] == u["id"],
                    title=i["title"],
                    details=i["details"],
                    place=i["place"],
                    comments=comments,
                    vote=u["id"] in votes,
                    count=len(votes),
                    decision=decision(c, i["id"]),
                )
            )
        return rows


@app.post("/api/ideas")
def add(request: Request, p: Idea):
    with db() as c:
        uid = member(c, request)["id"]
        inserted = c.execute(
            "insert or ignore into ideas(member,title,details,nonce,place) values(?,?,?,?,?)",
            (uid, p.title, p.details, p.nonce, p.place),
        )
        row = c.execute(
            "select * from ideas where member=? and nonce=?", (uid, p.nonce)
        ).fetchone()
        require(
            (row["title"], row["details"], row["place"])
            == (p.title, p.details, p.place),
            409,
        )
        if inserted.rowcount:
            record(c, uid, "Shared an idea", p.title, idea=row["id"])
        return {"id": row["id"]}


@app.post("/api/ideas/{i}/comment")
def comment(request: Request, i: int, p: Comment):
    with db() as c:
        uid = member(c, request)["id"]
        require(c.execute("select 1 from ideas where id=?", (i,)).fetchone(), 404)
        c.execute(
            "insert into comments(member,idea,body) values(?,?,?)", (uid, i, p.body)
        )
        record(
            c,
            uid,
            "Commented",
            c.execute("select title from ideas where id=?", (i,)).fetchone()[0],
            idea=i,
        )
    return {}


@app.post("/api/ideas/{i}/vote")
def vote(request: Request, i: int, p: Vote):
    with db() as c:
        uid = member(c, request)["id"]
        require(c.execute("select 1 from ideas where id=?", (i,)).fetchone(), 404)
        changed = c.execute(
            "insert or ignore into votes values(?,?)"
            if p.yes
            else "delete from votes where member=? and idea=?",
            (uid, i),
        )
        if changed.rowcount:
            record(
                c,
                uid,
                "Voted" if p.yes else "Withdrew a vote",
                c.execute("select title from ideas where id=?", (i,)).fetchone()[0],
                idea=i,
            )
    return {}


@app.post("/api/ideas/{i}/delete")
def delete_idea(request: Request, i: int):
    """The author or the trip owner deletes an idea with its comments, votes and
    proposal. Itinerary revisions are separate and stay as they are."""
    with db() as c:
        u = member(c, request)
        row = c.execute("select member,title from ideas where id=?", (i,)).fetchone()
        require(row, 404, "This idea was already deleted.")
        require(row["member"] == u["id"] or u["role"] == "owner")
        for table in ("votes", "comments", "proposals"):
            c.execute(f"delete from {table} where idea=?", (i,))
        c.execute("delete from ideas where id=?", (i,))
        record(c, u["id"], "Deleted an idea", row["title"])
    return {}


# ---------- Wallet (docs/wallet-contract.md) ----------

MEMBER_ID = r"^[A-Za-z0-9_-]{1,64}$"


class WalletRate(Input):
    idr_per_myr: str = Field(pattern=r"^\d{1,6}(\.\d{1,4})?$")
    source: str = Field(min_length=1, max_length=60)
    at: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")


class WalletEntry(Input):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{8,64}$")
    kind: Literal["expense", "repayment"]
    currency: Literal["MYR", "IDR"]
    total: int = Field(gt=0, le=10_000_000_000)
    paid: dict[str, int] = Field(default_factory=dict, max_length=20)
    shares: dict[str, int] = Field(default_factory=dict, max_length=20)
    sender: str = ""
    receiver: str = ""
    label: str = Field(default="", max_length=80)
    date: str = Field(default="", pattern=r"^(\d{4}-\d{2}-\d{2})?$")
    rate: WalletRate | None = None


class WalletOp(Input):
    submission: str = Field(min_length=8, max_length=64)
    op: Literal["add", "edit", "void"]
    entry: WalletEntry | None = None
    id: str | None = Field(default=None, max_length=64)
    base: int | None = None


def wallet_entry(uid, p: WalletEntry):
    """The ledger's own type for a submitted entry; the creator is the caller."""
    if p.kind == "repayment":
        return ledger.Repayment(
            p.id, uid, p.currency, p.total, p.sender, p.receiver, p.date
        )
    rate = ledger.Rate(**p.rate.model_dump()) if p.rate else None
    return ledger.Expense(
        p.id, uid, p.currency, p.total, p.paid, p.shares, p.label, p.date, rate
    )


def wallet_stored(kind, body):
    if kind == "repayment":
        return ledger.Repayment(**body)
    rate = body.pop("rate")
    return ledger.Expense(**body, rate=ledger.Rate(**rate) if rate else None)


def wallet_body(e):
    return {
        k: (vars(v) if isinstance(v, ledger.Rate) else v)
        for k, v in vars(e).items()
        if k != "kind"
    }


def wallet_book(c, submission=None):
    """The whole ledger: four friends' entries fit in memory comfortably."""
    book = ledger.Ledger()
    for r in c.execute("select * from wallet_entries"):
        book.records[r["id"]] = ledger.Record(
            wallet_stored(r["kind"], json.loads(r["body"])),
            r["revision"],
            bool(r["void"]),
        )
    if submission:
        s = c.execute(
            "select * from wallet_submissions where id=?", (submission,)
        ).fetchone()
        if s:
            book.submissions[submission] = (
                s["actor"],
                s["fingerprint"],
                json.loads(s["result"]),
            )
    return book


@app.get("/api/wallet")
def wallet(request: Request):
    with db() as c:
        uid = member(c, request)["id"]
        book = wallet_book(c)
        return dict(
            me=uid,
            people=[
                dict(
                    id=m["id"],
                    name=json.loads(m["profile"])["name"],
                    removed=bool(m["removed"]),
                )
                for m in c.execute("select id,profile,removed from members order by id")
            ],
            entries=[
                dict(
                    **wallet_body(r.entry),
                    kind=r.entry.kind,
                    revision=r.revision,
                    void=r.void,
                )
                for r in book.visible(uid)
            ],
            summary=book.summary(uid),
            settle=book.settle_up(uid),
            spending_myr=book.spending_myr(uid),
        )


@app.post("/api/wallet")
def wallet_write(request: Request, p: WalletOp):
    """One add, edit or void. Private: never recorded in group activity."""
    with db() as c:
        uid = member(c, request)["id"]
        # A removed member can still be repaid or repay, but joins no new expense.
        repaying = p.entry and p.entry.kind == "repayment"
        members = {
            r["id"]
            for r in c.execute("select id,removed from members")
            if repaying or not r["removed"]
        }
        kw = {}
        if p.op == "void":
            require(p.id and p.base is not None, 422, "Choose an entry to void.")
            kw = dict(id=p.id, base=p.base)
        else:
            require(p.entry, 422, "Add the entry's details.")
            entry = wallet_entry(uid, p.entry)
            named = set(p.entry.paid) | set(p.entry.shares)
            named |= {p.entry.sender, p.entry.receiver} - {""}
            if p.op == "edit":
                old = c.execute(
                    "select body from wallet_entries where id=? and creator=?",
                    (p.entry.id, uid),
                ).fetchone()
                if old:
                    body = json.loads(old[0])
                    members |= set(body.get("paid", {})) | set(body.get("shares", {}))
            require(named <= members, 422, "Choose people from this trip.")
            kw = dict(entry=entry)
            if p.op == "edit":
                require(p.base is not None, 422, "Missing the version you edited.")
                kw["base"] = p.base
        book = wallet_book(c, p.submission)
        replay = p.submission in book.submissions
        try:
            result = book.submit(uid, p.submission, p.op, **kw)
        except ledger.LedgerError as e:
            raise HTTPException(e.code, str(e))
        if not replay:
            r = book.records[result["id"]]
            c.execute(
                "insert or replace into wallet_entries values(?,?,?,?,?,?,?)",
                (
                    result["id"],
                    r.entry.creator,
                    r.entry.kind,
                    json.dumps(wallet_body(r.entry)),
                    r.revision,
                    int(r.void),
                    now(),
                ),
            )
            actor, fingerprint, _ = book.submissions[p.submission]
            c.execute(
                "insert into wallet_submissions values(?,?,?,?)",
                (p.submission, actor, fingerprint, json.dumps(result)),
            )
        return result


def plan_command(args, stdin):
    """Server-side plan edits, for the owner's assistant over SSH:
    plan show                      print every day as JSON
    plan save DAY VERSION REASON [--confirm] < stops.json
    A save is a normal revision by the owner with "(via Claude)" added to the
    reason: same checks as the app, in history, activity and notifications."""
    with db() as c:
        if args == ["show"]:
            print(json.dumps([snapshot(latest(c, i)) for i in range(4)], ensure_ascii=False, indent=1))
            return
        if len(args) in (4, 5) and args[0] == "save" and args[4:] in ([], ["--confirm"]):
            u = c.execute("select * from members where role='owner'").fetchone()
            if not u:
                sys.exit("No owner registered.")
            p = Change(day=int(args[1]), version=int(args[2]), reason=args[3][:83] + " (via Claude)",
                       stops=json.load(stdin), confirm=len(args) == 5)
            r = latest(c, p.day)
            if r["version"] != p.version:
                sys.exit(f"Day {p.day} is at version {r['version']}; show it again first.")
            rows = [s.model_dump(exclude_none=True) for s in p.stops]
            old = json.loads(r["stops"])
            if len({s["id"] for s in rows}) != len(rows) or rows == old:
                sys.exit("Duplicate stop ids, or nothing changed.")
            try:
                save_day(c, u, p.day, p.version, old, rows, p.reason, p.confirm)
            except HTTPException as e:
                sys.exit(e.detail)
            print(f"Saved day {p.day} as version {p.version + 1}.")
            return
    sys.exit(plan_command.__doc__)


if __name__ == "__main__":
    os.umask(0o077)
    migrate()
    if sys.argv[1:] == ["owner"]:
        with db() as c:
            if c.execute("select 1 from members where role='owner'").fetchone():
                sys.exit("Owner already registered.")
            c.execute("delete from invites where role='owner'")
            value = issue(c, "owner")
        print(ORIGIN + "/preview/#invite=" + value)
    elif sys.argv[1:2] == ["plan"]:
        plan_command(sys.argv[2:], sys.stdin)
