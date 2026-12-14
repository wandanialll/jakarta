"""Single-trip member service. Never place its state directory in a release."""

import hashlib, json, os, secrets, sqlite3, sys, time
from contextlib import contextmanager, asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit
from threading import Lock

from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ConfigDict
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


def migrate():
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    with sqlite3.connect(ROOT / "members.sqlite") as c:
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
        elif v != 1:
            raise RuntimeError("Unsupported database schema")
    c.close()


@asynccontextmanager
async def startup(app):
    migrate()
    yield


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
            hits[ip] = hits.get(ip, 0) + 1
            if hits[ip] > 60:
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
        "select m.* from members m join sessions s on s.member=m.id where s.hash=? and s.expires>?",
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
        return {"schema": c.execute("pragma user_version").fetchone()[0]}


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
            "insert into challenges values(?,?,?,?,?,?)",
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
        session = token()
        c.execute(
            "delete from sessions where hash=?",
            (digest(request.cookies.get(COOKIE, "")),),
        )
        c.execute(
            "insert into sessions values(?,?,?)",
            (digest(session), uid, now() + 14 * DAY),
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
                    title=i["title"],
                    details=i["details"],
                    comments=comments,
                    vote=u["id"] in votes,
                    count=len(votes),
                )
            )
        return rows


@app.post("/api/ideas")
def add(request: Request, p: Idea):
    with db() as c:
        uid = member(c, request)["id"]
        c.execute(
            "insert or ignore into ideas(member,title,details,nonce) values(?,?,?,?)",
            (uid, p.title, p.details, p.nonce),
        )
        row = c.execute(
            "select * from ideas where member=? and nonce=?", (uid, p.nonce)
        ).fetchone()
        require((row["title"], row["details"]) == (p.title, p.details), 409)
        return {"id": row["id"]}


@app.post("/api/ideas/{i}/comment")
def comment(request: Request, i: int, p: Comment):
    with db() as c:
        uid = member(c, request)["id"]
        require(c.execute("select 1 from ideas where id=?", (i,)).fetchone(), 404)
        c.execute(
            "insert into comments(member,idea,body) values(?,?,?)", (uid, i, p.body)
        )
    return {}


@app.post("/api/ideas/{i}/vote")
def vote(request: Request, i: int, p: Vote):
    with db() as c:
        uid = member(c, request)["id"]
        require(c.execute("select 1 from ideas where id=?", (i,)).fetchone(), 404)
        c.execute(
            "insert or ignore into votes values(?,?)"
            if p.yes
            else "delete from votes where member=? and idea=?",
            (uid, i),
        )
    return {}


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
