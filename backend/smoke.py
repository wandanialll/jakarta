"""Run from repo root with Python Playwright, Chromium and backend dependencies."""

import json, os, sqlite3, tempfile, threading, time
from contextlib import closing
from pathlib import Path
from playwright.sync_api import sync_playwright
import uvicorn
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles


def test(root):
    url = "http://localhost:8766"
    os.environ.update(
        JAKARTA_ORIGIN=url, JAKARTA_STATE=str(root), CREDENTIALS_DIRECTORY=str(root)
    )
    import api, backup

    (root / "snapshot").write_bytes(os.urandom(32))

    @api.app.middleware("http")
    async def retired(request, call_next):
        """A page from an older release, whose bundle is gone."""
        if request.url.query != "stale=1":
            return await call_next(request)
        html = Path("site/preview/index.html").read_text()
        return HTMLResponse(html.replace("./assets/index-", "./assets/retired-"))

    api.app.mount("/", StaticFiles(directory="site", html=True))
    server = uvicorn.Server(
        uvicorn.Config(api.app, host="127.0.0.1", port=8766, log_level="warning")
    )
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    for _ in range(100):
        if server.started:
            break
        time.sleep(0.05)
    assert server.started
    with api.db() as db:
        owner = api.issue(db, "owner")
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.environ.get("JAKARTA_CHROMIUM", "/usr/bin/chromium"),
            args=["--no-sandbox"],
        )

        def click(p, text):
            p.get_by_role("button", name=text, exact=True).first.click()

        def join(name, link, width):
            p = b.new_page(viewport=dict(width=width, height=850))
            p.set_default_timeout(4500)
            d = p.context.new_cdp_session(p)
            d.send("WebAuthn.enable")
            d.send(
                "WebAuthn.addVirtualAuthenticator",
                {
                    "options": dict(
                        protocol="ctap2",
                        transport="internal",
                        hasResidentKey=True,
                        hasUserVerification=True,
                        isUserVerified=True,
                        automaticPresenceSimulation=True,
                    )
                },
            )
            p.goto(link)
            p.get_by_label("Group display name").fill(name)
            click(p, "Verify invitation")
            with p.expect_response("**/api/finish") as r:
                click(p, "Create passkey")
            assert r.value.ok, r.value.status
            p.get_by_role("heading", name="Days", exact=True).wait_for()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            edges = p.eval_on_selector_all(
                ".row", "els => els.map(e => Math.round(e.getBoundingClientRect().left))"
            )
            assert len(set(edges)) == 1, edges  # list rows share one left edge
            click(p, "Profile")
            return p

        def steady(p):
            """Nothing is wider than the screen, and no field is small enough
            (under 16px) for an iPhone to zoom in and leave the page sliding."""
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            small = p.eval_on_selector_all(
                "input:not([type=checkbox]),textarea,select",
                "els => els.filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.outerHTML)",
            )
            assert not small, small

        a = join("A", url + "/preview/#invite=" + owner, 390)
        steady(a)
        a.get_by_label("General constraints").fill("Private test")
        click(a, "Save profile")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        click(a, "Profile")
        assert a.get_by_label("General constraints").input_value() == "Private test"
        click(a, "Create invitation")
        link = a.get_by_label("Private invitation").input_value()
        m = join("B", link, 1280)

        def post(p, path, data):
            return p.request.post(
                url + "/api/" + path,
                data=data,
                headers={
                    "Origin": url,
                    "X-Jakarta": "1",
                    "Content-Type": "application/json",
                },
            )

        assert post(m, "invite", {}).status == 403
        assert post(m, "begin", dict(invite=link.split("=")[1], name="C")).status == 403
        assert m.get_by_label("General constraints").input_value() == ""
        click(a, "Ideas")
        click(a, "Add idea")
        title = a.get_by_label("What’s the idea?")
        assert a.get_by_role("button", name="Share with group").is_disabled()
        # A chatbot's answer pasted into the first field fills both.
        title.evaluate(
            """el => {
              const d = new DataTransfer();
              d.setData("text", "Coffee\\nNear Monas, about Rp 40.000");
              el.dispatchEvent(new ClipboardEvent("paste", {clipboardData: d, bubbles: true, cancelable: true}));
            }"""
        )
        assert title.input_value() == "Coffee"
        assert a.get_by_label("Details").input_value() == "Near Monas, about Rp 40.000"
        click(a, "Share with group")
        a.get_by_text("Shared with the group").wait_for()
        a.get_by_role("heading", name="Coffee", exact=True).wait_for()
        click(m, "Ideas")
        click(m, "Vote · 0")
        m.get_by_text("Voted · 1").wait_for()
        click(m, "Comment")
        m.get_by_label("Your comment").fill("Yes")
        click(m, "Post")
        m.get_by_text("Yes", exact=False).first.wait_for()
        click(a, "Refresh ideas")
        a.get_by_text("Vote · 1").wait_for()
        assert "Private test" not in m.request.get(url + "/api/ideas").text()
        click(a, "Profile")
        click(a, "Sign out")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        assert a.request.get(url + "/api/ideas").status == 401
        click(a, "Profile")
        click(a, "Sign in with passkey")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        assert a.request.get(url + "/api/me").json()["role"] == "owner"
        laptop = b.new_page()
        laptop.set_default_timeout(8500)
        laptop.goto(url + "/preview/")
        click(laptop, "Profile")
        with laptop.expect_response("**/api/pair/start") as started:
            click(laptop, "Sign in with phone")
        req = started.value.json()
        ref = {"ref": req["ref"]}
        code = laptop.get_by_test_id("pair-code").inner_text()
        assert code == req["code"] and len(code) == 6
        assert post(m, "pair/claim", ref).status == 410
        assert post(laptop, "pair/claim", ref).json() == {"ok": False}
        click(a, "Profile")
        click(a, "Approve a sign-in")
        a.get_by_label("Six-digit code").fill(code)
        click(a, "Review request")
        click(a, "Approve with passkey")
        laptop.get_by_role("heading", name="Days", exact=True).wait_for()
        assert laptop.request.get(url + "/api/me").json()["role"] == "owner"
        assert post(laptop, "pair/claim", ref).status == 410
        assert post(a, "pair/review", {"code": code}).status == 404
        session = next(
            x for x in a.request.get(url + "/api/devices").json() if not x["current"]
        )
        assert post(m, "devices/revoke", {"ref": session["ref"]}).status == 404
        click(a, "Refresh sessions")
        click(a, "Revoke session")
        a.get_by_text("Session revoked.").wait_for()
        assert laptop.request.get(url + "/api/ideas").status == 401
        req = post(laptop, "pair/start", {}).json()
        a.goto("about:blank")
        a.goto(url + "/preview/#pair=" + req["code"])
        assert a.get_by_label("Six-digit code").input_value() == req["code"]
        click(a, "Review request")
        a.get_by_text("Approve with passkey").wait_for()
        assert post(laptop, "pair/cancel", {"ref": req["ref"]}).ok
        click(a, "Approve with passkey")
        a.get_by_text("Request expired or cancelled.").wait_for()
        req = post(laptop, "pair/start", {}).json()
        with api.db() as db:
            db.execute("update pairs set expires=0")
        assert post(laptop, "pair/claim", {"ref": req["ref"]}).status == 410
        assert post(a, "pair/review", {"code": req["code"]}).status == 404

        # Member proposal, advisory vote, editor grants, stale writes and restore.
        def read(p, path="plan"):
            return p.request.get(url + "/api/" + path).json()

        assert laptop.request.get(url + "/api/plan").status == 401
        original = read(a)["days"][0]["stops"]
        mid = read(a)["people"][0]["id"]
        assert read(m)["people"] == []
        grant = dict(id=mid, enabled=True)
        assert post(m, "editor", grant).status == 403
        proposed = [
            *original,
            dict(
                id="cafe",
                name="Late coffee",
                notes="",
                transport="Walk",
                time="22:30",
                fixed=False,
            ),
        ]

        def change(stops, v=1, **kw):
            return dict(
                day=0, version=v, stops=stops, reason="Coffee after dinner", **kw
            )

        assert post(m, "plan", change(proposed)).status == 403
        click(m, "Itinerary")
        click(m, "Suggest a stop")
        m.get_by_label("Place", exact=True).fill("Late coffee")
        m.get_by_label("Time", exact=True).fill("22:30")
        m.get_by_label("Getting there").fill("Walk")
        m.get_by_label("Why").fill("Near the hotel")
        click(m, "Suggest")
        m.get_by_text("Suggested change").wait_for()
        m.get_by_text("Near the hotel").wait_for()
        item = read(a)["proposals"][0]
        assert read(a)["days"][0]["version"] == 1
        a.reload()
        click(a, "Itinerary")
        a.get_by_role("button", name="Add Late coffee, 22:30").click()
        a.get_by_text("Add 22:30 Late coffee · Walk").wait_for()
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        click(a, "Add to itinerary")
        a.get_by_text("Added to the itinerary").wait_for()
        assert read(m)["days"][0]["version"] == 2
        assert read(m, "ideas")[0]["decision"].startswith("Applied")
        assert post(a, "plan", change(proposed)).status == 409
        assert post(a, "editor", grant).ok
        assert read(m)["edit"]
        for p in (m, a):
            assert post(p, "plan", change(original[1:], 2)).status == 403
        assert post(m, "plan", change(original[1:], 2, confirm=True)).status == 403
        assert post(m, "plan", change([original[0], original[0]], 2)).status == 422
        assert (
            post(
                m, "plan", change([*original, dict(proposed[-1], time="18:10")], 2)
            ).status
            == 422
        )
        assert post(m, "plan", change(original, 2)).ok
        assert post(a, "plan", change(original, 2)).status == 409
        assert post(a, "editor", dict(id=mid, enabled=False)).ok
        assert post(m, "plan", change(proposed, 3)).status == 403
        a.reload()
        click(a, "Itinerary")
        click(a, "History")
        a.get_by_role("button", name="Restore revision 2").click()
        click(a, "Restore")
        a.get_by_text("Day restored").wait_for()
        versions = read(a, "history/0")
        assert versions[0]["version"] == 4 and versions[0]["stops"] == item["stops"]
        assert versions[1]["author"] == "B"
        assert post(a, "plan", change(original[1:], 4, confirm=True)).ok
        # Deleting ideas: the author or the owner; itinerary history stays.
        assert "idea-delete" in read(a, "health")["features"]
        coffee = next(i for i in read(a, "ideas") if i["title"] == "Coffee")
        assert coffee["mine"] and not next(
            i for i in read(m, "ideas") if i["id"] == coffee["id"]
        )["mine"]
        assert post(m, f"ideas/{coffee['id']}/delete", {}).status == 403
        own = post(m, "ideas", dict(title="Delete me", details="", nonce="delete-me-1"))
        own = own.json()["id"]
        assert post(m, f"ideas/{own}/delete", {}).ok
        assert post(m, f"ideas/{own}/delete", {}).status == 404
        assert post(m, f"ideas/{coffee['id']}/comment", {"body": "x"}).ok
        days_before = read(a)["days"]
        history_before = read(a, "history/0")
        assert post(a, f"ideas/{item['idea']}/delete", {}).ok
        assert item["idea"] not in [i["id"] for i in read(m, "ideas")]
        assert read(a)["days"] == days_before
        assert read(a, "history/0") == history_before
        assert laptop.request.post(
            url + f"/api/ideas/{coffee['id']}/delete",
            data={},
            headers={"Origin": url, "X-Jakarta": "1", "Content-Type": "application/json"},
        ).status == 401
        a.reload()
        click(a, "Ideas")
        a.once("dialog", lambda d: d.accept())
        a.get_by_role("button", name="Delete Coffee", exact=True).click()
        a.get_by_role("heading", name="Coffee", exact=True).wait_for(state="detached")
        assert "Deleted an idea" in {e["kind"] for e in read(m, "activity")["events"]}
        # Every simulated device shares one IP; start a fresh write-rate minute.
        api.hits.clear()
        # Wallet: participants only (owner included), retries, stale edits, voids.
        assert "wallet" in read(a, "health")["features"]
        aid, mid_ = read(a, "wallet")["me"], read(m, "wallet")["me"]
        rate = dict(idr_per_myr="4430", source="Trip reference rate", at="2026-12-13")
        dinner = dict(
            id="dinner-0001", kind="expense", currency="IDR", total=100001,
            paid={aid: 100001}, shares={aid: 50001, mid_: 50000}, label="Dinner",
            date="2027-01-08", rate=rate,
        )
        op = dict(submission="wallet-s1", op="add", entry=dinner)
        assert post(a, "wallet", op).json() == {"id": "dinner-0001", "revision": 1}
        assert post(a, "wallet", op).json() == {"id": "dinner-0001", "revision": 1}
        assert post(a, "wallet", {**op, "entry": {**dinner, "label": "x"}}).status == 409
        assert post(m, "wallet", {**op, "submission": "wallet-s2"}).status == 409
        kopi = dict(id="kopi-00001", kind="expense", currency="MYR", total=900,
                    paid={mid_: 900}, shares={mid_: 900}, label="Kopi")
        assert post(m, "wallet", dict(submission="wallet-s3", op="add", entry=kopi)).ok
        mine = read(m, "wallet")
        assert {e["id"] for e in mine["entries"]} == {"dinner-0001", "kopi-00001"}
        assert mine["summary"]["IDR"]["net"] == -50000
        assert mine["settle"] == {"IDR": [[mid_, aid, 50000]]}
        owner = read(a, "wallet")
        assert [e["id"] for e in owner["entries"]] == ["dinner-0001"]
        assert "MYR" not in owner["summary"]
        bad = {**dinner, "id": "bad-000001", "shares": {aid: 1, mid_: 1}}
        assert post(a, "wallet", dict(submission="wallet-s4", op="add", entry=bad)).status == 422
        ghost = {**dinner, "id": "ghost-0001", "shares": {aid: 50001, "nobody": 50000}}
        assert post(a, "wallet", dict(submission="wallet-s5", op="add", entry=ghost)).status == 422
        payback = dict(id="payback-01", kind="repayment", currency="IDR", total=20000,
                       sender=mid_, receiver=aid)
        assert post(m, "wallet", dict(submission="wallet-s6", op="add", entry=payback)).ok
        assert read(a, "wallet")["summary"]["IDR"]["net"] == 30000
        assert post(m, "wallet", dict(submission="wallet-s7", op="void", id="dinner-0001", base=1)).status == 403
        edit_ = dict(submission="wallet-s8", op="edit", base=1, entry={**dinner, "total": 80000, "paid": {aid: 80000}, "shares": {aid: 40000, mid_: 40000}})
        assert post(a, "wallet", edit_).json()["revision"] == 2
        assert post(a, "wallet", {**edit_, "submission": "wallet-s9"}).status == 409
        assert post(a, "wallet", dict(submission="wallet-s10", op="void", id="kopi-00001", base=1)).status == 404
        assert read(m, "wallet")["summary"]["IDR"]["net"] == -20000
        assert laptop.request.get(url + "/api/wallet").status == 401
        assert not {"wallet"} & {e["kind"].lower() for e in read(m, "activity")["events"]}
        assert all("Dinner" != e["text"] for e in read(m, "activity")["events"])
        # The wallet page writes through the same API.
        a.reload()
        click(a, "Wallet")
        click(a, "Add expense")  # opens the sheet
        a.get_by_label("What for").fill("Taxi")
        a.get_by_label("Amount").fill("50.001")
        a.get_by_text("Rp 25.001").wait_for()  # leftover rupiah by stable ID
        a.locator("dialog .primary", has_text="Add expense").click()
        a.get_by_text("Taxi", exact=True).wait_for()
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        m.reload()
        click(m, "Wallet")
        m.locator(".balance.peach", has_text="You owe").get_by_text("Rp").wait_for()
        m.once("dialog", lambda d: d.accept())
        m.get_by_role("button", name="Mark paid").first.click()
        m.get_by_text("Rupiah settled").wait_for()
        assert read(m, "wallet")["summary"]["IDR"]["net"] == 0
        api.hits.clear()
        # Temporary signing key and mocked push transport, never contact a provider.
        import base64
        from unittest.mock import patch
        import requests
        from cryptography.hazmat.primitives import serialization as fmt
        from cryptography.hazmat.primitives.asymmetric import ec

        key = ec.generate_private_key(ec.SECP256R1())
        (root / "push.pem").write_bytes(
            key.private_bytes(
                fmt.Encoding.PEM, fmt.PrivateFormat.PKCS8, fmt.NoEncryption()
            )
        )

        def enc(b):
            return base64.urlsafe_b64encode(b).decode().rstrip("=")

        clientkey = ec.generate_private_key(ec.SECP256R1())
        sub = dict(
            endpoint="https://web.push.apple.com/example",
            keys=dict(
                auth=enc(os.urandom(16)),
                p256dh=enc(
                    clientkey.public_key().public_bytes(
                        fmt.Encoding.X962, fmt.PublicFormat.UncompressedPoint
                    )
                ),
            ),
        )
        assert (
            post(m, "push", {**sub, "endpoint": "https://example.org/no"}).status == 422
        )
        assert post(m, "push", sub).ok
        assert read(m, "activity")["enabled"]
        assert laptop.request.get(url + "/api/activity").status == 401
        assert laptop.request.get(url + "/api/maps").status == 401
        assert read(a, "maps") == {"key": ""}
        assert {
            "Commented",
            "Voted",
            "Shared an idea",
            "Suggested a change",
            "Updated day 1",
        } <= {e["kind"] for e in read(a, "activity")["events"]}
        a.reload()
        click(a, "Itinerary")
        a.get_by_role("button", name="Add stop").wait_for()
        a.get_by_text("BNI City station", exact=True).first.click()
        click(a, "Concern · 0")
        a.get_by_text("Concern · 1", exact=True).wait_for()
        click(a, "Close")
        assert read(m)["days"][0]["opinions"]["seed-0-1"] == dict(mine=0, yes=0, no=1)
        resp = requests.Response()
        resp.status_code = 201
        with patch.object(requests.Session, "post", return_value=resp) as send:
            api.deliver()
            assert send.call_count == 1
            assert send.call_args.kwargs["allow_redirects"] is False
            assert requests.structures.CaseInsensitiveDict(
                send.call_args.kwargs["headers"]
            )["authorization"].startswith("vapid ")
        reaction = dict(day=0, version=5, stop="seed-0-1", value=1)
        assert post(m, "reaction", reaction).ok
        assert post(m, "reaction", reaction).ok
        assert read(a)["days"][0]["opinions"]["seed-0-1"]["yes"] == 1
        assert post(m, "reaction", dict(reaction, value=0)).ok
        updated = original[1:]
        updated[0] = dict(updated[0], placeId="ChIJExamplePlace")
        assert post(a, "plan", change(updated, 5)).ok
        assert read(a)["days"][0]["opinions"] == {}
        assert post(m, "reaction", reaction).status == 409
        a.locator(".bell").click()
        a.get_by_text("Trip activity").wait_for()
        a.get_by_text("Raised a concern").wait_for()
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert post(m, "logout", {}).ok
        with api.db() as db:
            assert db.execute("select count(*) from subscriptions").fetchone()[0] == 0
        # Simulate a changed release while the old app and worker are running.
        assert a.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active)")
        assert a.evaluate("caches.keys()") == []
        a.get_by_label("Profile").click()  # Check for updates lives on Profile
        click(a, "Check for updates")
        a.get_by_text("You're up to date.").wait_for()
        a.route(
            "**/preview/?check=*",
            lambda r: r.fulfill(
                content_type="text/html",
                body='<script type="module" src="./assets/new.js"></script>',
            ),
        )
        click(a, "Check for updates")
        a.get_by_text("Update now").wait_for()
        a.once("dialog", lambda d: d.dismiss())
        click(a, "Update now")
        a.get_by_role("heading", name="Profile").wait_for()
        a.unroute("**/preview/?check=*")
        a.once("dialog", lambda d: d.accept())
        click(a, "Update now")
        a.wait_for_url("**/preview/?v=*")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        assert read(a, "me")["role"] == "owner"
        # The opted-in widget is mocked locally. No API key or billable request.
        a.route("**/api/maps", lambda route: route.fulfill(json={"key": "test-only"}))
        a.route(
            "https://maps.googleapis.com/**",
            lambda route: route.fulfill(
                content_type="application/javascript",
                body="""
        google.maps.importLibrary=async()=>({
          PlaceSearchElement: class {constructor(){const box=document.createElement("gmp-place-search");setTimeout(()=>{const q=[...box.children].find(c=>c.textQuery)?.textQuery;if(q==="Broken")return box.dispatchEvent(new Event("gmp-error"));const b=document.createElement("button");b.innerText="Mock result for "+q;b.onclick=()=>box.dispatchEvent(Object.assign(new Event("gmp-select"),{place:{id:"ChIJLocalExample"}}));box.append(b);box.dispatchEvent(new Event("gmp-load"))});return box}},
          PlaceTextSearchRequestElement: class {constructor(o){return Object.assign(document.createElement("div"),o)}}
        });
        google.maps.__ib__();
        """,
            ),
        )
        click(a, "Itinerary")
        click(a, "Add stop")
        # A refused key is diagnosed with Google's free IDs-only check.
        a.route(
            "https://places.googleapis.com/**",
            lambda route: route.fulfill(
                status=403,
                json={"error": {"status": "PERMISSION_DENIED", "details": [{"reason": "API_KEY_HTTP_REFERRER_BLOCKED"}]}},
            ),
        )
        place = a.get_by_label("Place", exact=True)
        assert a.get_by_role("button", name="Search Google", exact=True).is_disabled()
        place.fill("Broken")
        place.press("Enter")
        a.get_by_text("Google’s key doesn’t allow").wait_for()
        place.fill("Grand Indonesia")
        click(a, "Search Google")
        click(a, "Mock result for Grand Indonesia")
        a.get_by_text("Verified on Google").wait_for()
        # The traveller's words stay the name; only the ID is linked.
        assert place.input_value() == "Grand Indonesia"
        assert a.locator("gmp-place-details").count() == 0
        click(a, "Remove")
        a.get_by_text("Nothing goes to Google until you search.").wait_for()
        a.once("dialog", lambda d: d.dismiss())
        click(a, "Close")  # unsaved words are kept unless the traveller agrees
        assert place.input_value() == "Grand Indonesia"
        a.once("dialog", lambda d: d.accept())
        click(a, "Close")
        place.wait_for(state="detached")
        a.goto(url + "/preview/?stale=1")
        a.wait_for_url("**/preview/?stale=1&reload=*")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        # One stop at a time: add, undo, edit over someone else's save, clash.
        api.hits.clear()
        a.unroute("**/api/maps")
        assert post(a, "editor", grant).ok
        m.goto(url + "/preview/")
        click(m, "Profile")
        click(m, "Sign in with passkey")
        m.get_by_role("heading", name="Days", exact=True).wait_for()
        click(a, "Itinerary")
        click(a, "Sat 9")

        def saturday(p=a):
            return read(p)["days"][1]

        def names(stops):
            return [s["name"] for s in stops]

        def theirs(**fields):
            """B edits Istiqlal Mosque, or `stop`, straight through the API."""
            now = saturday()
            target = fields.pop("stop", "Istiqlal Mosque")
            stops = [dict(s, **fields) if s["name"] == target else s for s in now["stops"]]
            res = post(m, "plan", dict(day=1, version=now["version"], stops=stops, reason="B"))
            assert res.ok, res.text()

        def edit(name):
            a.locator(".row", has_text=name).click()
            click(a, "Edit")

        # A suggestion outlives edits to other stops, not to its own.
        now = saturday()
        moved = [dict(s, time="16:20") if s["name"] == "Istiqlal Mosque" else s for s in now["stops"]]
        body = dict(day=1, version=now["version"], stops=moved, suggest=True)
        idea = post(m, "plan", dict(body, reason="Later mosque")).json()["idea"]

        def offered():
            return next((p for p in read(a)["proposals"] if p["idea"] == idea), None)

        theirs(stop="Grand Indonesia", notes="East mall")
        stops = {s["name"]: s for s in offered()["stops"]}
        assert stops["Istiqlal Mosque"]["time"] == "16:20"
        assert stops["Grand Indonesia"]["notes"] == "East mall"

        start = saturday()
        click(a, "Add stop")
        a.get_by_label("Place", exact=True).fill("Kopi Sabang")
        a.get_by_label("Time", exact=True).fill("17:00")
        a.get_by_text("Jakarta Cathedral is already at 17:00").wait_for()
        assert a.get_by_role("button", name="Add to Sat 9").is_disabled()
        a.get_by_label("Time", exact=True).fill("17:15")
        a.get_by_text("After Jakarta Cathedral").wait_for()
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        theirs(notes="Cover knees")  # a different stop, saved while A types
        click(a, "Add to Sat 9")
        a.get_by_text("Added to Sat 9").wait_for()
        now = saturday()
        at = names(now["stops"]).index("Kopi Sabang")
        assert names(now["stops"])[at - 1] == "Jakarta Cathedral"
        assert now["reason"] == "Added Kopi Sabang, 17:15"
        assert "Cover knees" in [s["notes"] for s in now["stops"]]
        assert offered() is None  # B changed the mosque itself
        assert a.locator(".row.fresh").count() == 1
        click(a, "Undo")
        a.get_by_text("Undone").wait_for()
        assert names(saturday()["stops"]) == names(start["stops"])
        assert "Cover knees" in [s["notes"] for s in saturday()["stops"]]
        # Ideas: a place needs no time. An editor picks one to add it.
        def card(p=a):
            return p.get_by_role("article", name="Sate Jaya Agung")

        click(a, "Ideas")
        click(a, "Add idea")
        a.get_by_label("What’s the idea?").fill("Sate Jaya Agung")
        a.get_by_label("Details").fill("Try the goat")
        click(a, "Place")
        assert a.get_by_label("Place", exact=True).input_value() == "Sate Jaya Agung"
        assert a.get_by_label("Time", exact=True).count() == 0
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        steady(a)
        click(a, "Share with group")
        card().get_by_text("Place", exact=True).wait_for()
        assert "Sate Jaya Agung" not in names(saturday()["stops"])
        row = next(i for i in read(a, "ideas") if i["title"] == "Sate Jaya Agung")
        assert row["place"] == ""
        linked = dict(title="Linked", details="", nonce="linked-001", place="abcdefgh12")
        assert post(m, "ideas", linked).ok and post(m, "ideas", linked).ok
        assert post(m, "ideas", dict(linked, place="")).status == 409
        assert post(m, "ideas", dict(linked, nonce="linked-002", place="a b")).status == 422
        assert "Coffee" not in names(saturday()["stops"])
        card().get_by_role("button", name="Add to plan").click()
        a.get_by_role("group", name="Day").get_by_role("button", name="Sat 9").click()
        assert a.get_by_label("Place", exact=True).input_value() == "Sate Jaya Agung"
        assert a.get_by_role("button", name="Add to Sat 9").is_disabled()
        a.get_by_label("Time", exact=True).fill("21:50")
        a.get_by_text("After Grand Indonesia").wait_for()
        steady(a)
        click(a, "Add to Sat 9")
        card().get_by_text("In the plan · Sat 9").wait_for()
        assert card().get_by_role("button", name="Add to plan").count() == 0
        added = next(s for s in saturday()["stops"] if s["name"] == "Sate Jaya Agung")
        assert (added["time"], added["notes"]) == ("21:50", "Try the goat")
        click(a, "Undo")  # the card follows the stop back out of the plan
        card().get_by_role("button", name="Add to plan").wait_for()
        click(a, "Itinerary")
        click(a, "Sat 9")
        # The same stop: A is shown B's version and nothing is overwritten.
        edit("Monas park")
        a.get_by_label("Time", exact=True).fill("17:40")
        theirs(stop="Monas park", notes="Gate closed")
        click(a, "Save")
        a.get_by_text("B just changed this day.").wait_for()
        assert a.get_by_label("Time", exact=True).input_value() == "17:40"
        assert "Gate closed" in [s["notes"] for s in saturday()["stops"]]
        click(a, "Use theirs")
        a.get_by_label("Time", exact=True).fill("17:45")
        click(a, "Save")
        a.get_by_text("Saved · Sat 9").wait_for()
        monas = next(s for s in saturday()["stops"] if s["name"] == "Monas park")
        assert (monas["time"], monas["notes"]) == ("17:45", "Gate closed")
        assert saturday()["reason"] == "Moved Monas park to 17:45"
        edit("Grand Indonesia")
        click(a, "Remove")
        a.get_by_text("Removed from Sat 9").wait_for()
        assert "Grand Indonesia" not in names(saturday()["stops"])
        click(a, "Undo")
        a.get_by_text("Undone").wait_for()
        assert "Grand Indonesia" in names(saturday()["stops"])
        # Protected stops: the owner confirms; an editor can only suggest.
        edit("Thamrin Residence")
        a.get_by_label("Note").fill("Meet in the lobby")
        a.once("dialog", lambda d: d.dismiss())
        click(a, "Save")
        a.get_by_role("button", name="Save", exact=True).wait_for()
        assert "Meet in the lobby" not in [s["notes"] for s in saturday()["stops"]]
        a.once("dialog", lambda d: d.accept())
        click(a, "Save")
        a.get_by_text("Saved · Sat 9").wait_for()
        assert "Meet in the lobby" in [s["notes"] for s in saturday()["stops"]]

        # Removing a member: access ends, their name and shared costs stay.
        api.hits.clear()
        click(m, "Itinerary")
        click(m, "Sat 9")
        m.get_by_role("button", name="Add stop").wait_for()
        m.locator(".row", has_text="Thamrin Residence").click()
        m.get_by_role("button", name="Suggest a change").wait_for()
        click(m, "Close")
        post(m, "profile", dict(name="B", avatar="B", diet="Secret diet", needs="", limit=None, version=read(m, "me")["version"]))
        before = read(a, "wallet")
        assert post(m, "members/remove", {"id": mid}).status == 403
        assert post(a, "members/remove", {"id": aid}).status == 404
        click(a, "Profile")
        a.once("dialog", lambda d: d.accept())
        a.get_by_role("button", name="Remove B", exact=True).click()
        a.get_by_role("button", name="Remove B", exact=True).wait_for(state="detached")
        assert m.request.get(url + "/api/plan").status == 401
        click(m, "Profile")
        m.reload()
        click(m, "Profile")
        click(m, "Sign in with passkey")
        m.get_by_text("Access denied").wait_for()
        assert post(a, "members/remove", {"id": mid}).status == 404
        assert post(a, "editor", grant).status == 404
        gone = read(a, "wallet")
        assert gone["entries"] == before["entries"] and gone["summary"] == before["summary"]
        assert {p["name"]: p["removed"] for p in gone["people"]} == {"A": False, "B": True}
        assert "B" in {r["author"] for r in read(a, "history/1")}
        with api.db() as db:
            row = db.execute("select profile from members where id=?", (mid,)).fetchone()
            assert "Secret diet" not in row[0]
        split = {**dinner, "id": "later-00001"}
        assert post(a, "wallet", dict(submission="wallet-s11", op="add", entry=split)).status == 422
        late = dict(payback, id="payback-02", total=1)
        assert post(a, "wallet", dict(submission="wallet-s12", op="add", entry=late)).ok
        fixed = dict(edit_, submission="wallet-s13", base=2, entry={**edit_["entry"], "label": "Dinner, corrected"})
        assert post(a, "wallet", fixed).ok
        click(a, "Wallet")
        a.get_by_label("What for").wait_for()
        steady(a)
        # The open app catches up without a reload.
        a.get_by_role("checkbox", name="B", exact=True).wait_for(state="detached")
        a.goto(url + "/preview/components/")
        a.get_by_text("Surfaces & actions").wait_for()
        a.get_by_text("Place field").wait_for()
        steady(a)

        # Keep the plan on this device, then really lose the server.
        def stop(s, t):
            s.should_exit = True
            t.join(10)
            assert not t.is_alive()

        def serve():
            s = uvicorn.Server(
                uvicorn.Config(api.app, host="127.0.0.1", port=8766, log_level="warning")
            )
            t = threading.Thread(target=s.run, daemon=True)
            t.start()
            while not s.started:
                time.sleep(0.05)
            return s, t

        a.clock.set_fixed_time("2027-01-09T17:20:00+07:00")
        a.goto(url + "/preview/")
        today = a.get_by_role("region", name="Today")
        today.get_by_role("heading", name="17:45 Monas park").wait_for()
        today.get_by_text("Next · in 25 min").wait_for()
        today.get_by_text("Leave by 17:35").wait_for()
        steady(a)
        click(a, "Details")
        a.get_by_text("Gate closed").wait_for()
        click(a, "Close")
        today.locator(".row", has_text="Grand Indonesia").click()
        a.get_by_role("button", name="Edit", exact=True).wait_for()
        click(a, "Close")
        click(a, "Itinerary")  # opens on today
        a.get_by_role("button", name="Sat 9", pressed=True).wait_for()
        assert a.evaluate("localStorage.length") == 0  # nothing until asked
        assert a.evaluate("caches.keys()") == []
        click(a, "Home")
        keep = a.get_by_role("switch", name="Keep plan on this device")
        keep.check()
        a.get_by_text("Saved 17:20").wait_for()
        copy = a.evaluate("localStorage.getItem('jakarta:plan')")
        assert "Monas park" in copy and "Dinner" not in copy.replace("Dinner on Jalan", "")
        assert not {"author", "people", "proposals", "opinions"} & set(
            k for d in json.loads(copy)["days"] for k in d
        )
        stored = a.evaluate(
            "caches.open('jakarta-offline').then(c=>c.keys()).then(k=>k.map(r=>new URL(r.url).pathname))"
        )
        assert "/preview/" in stored and len(stored) == 3, stored
        assert not [p for p in stored if p.startswith("/api")]
        stop(server, thread)
        a.reload()
        a.get_by_text("No signal · Plan saved 17:20").wait_for()
        today.get_by_role("heading", name="17:45 Monas park").wait_for()
        steady(a)
        click(a, "Wallet")
        a.get_by_text("This needs signal.").wait_for()
        click(a, "Itinerary")
        click(a, "Sun 10")
        a.locator(".row", has_text="Bogor Botanical Gardens").click()
        assert a.get_by_role("button", name="Edit", exact=True).count() == 0
        click(a, "Close")
        server, thread = serve()  # signal is back: same page, now live
        a.get_by_role("button", name="Add stop").wait_for(timeout=15000)
        a.get_by_role("button", name="Sun 10", pressed=True).wait_for()
        # Losing signal while open keeps what was loaded.
        stop(server, thread)
        a.get_by_text("No signal. Showing the last plan loaded.").wait_for(timeout=15000)
        a.get_by_text("Bogor Botanical Gardens").wait_for()
        server, thread = serve()
        a.reload()
        click(a, "Profile")
        with a.expect_navigation():
            click(a, "Sign out")
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        assert a.evaluate("localStorage.length") == 0
        assert a.evaluate("caches.keys()") == []
        # Signed out somewhere else: the copy goes as soon as the app knows.
        click(a, "Profile")
        click(a, "Sign in with passkey")
        keep.check()
        a.get_by_text("Saved 17:20").wait_for()
        with api.db() as db:
            db.execute("delete from sessions")
        a.reload()
        a.get_by_role("heading", name="Days", exact=True).wait_for()
        assert a.evaluate("localStorage.length") == 0
        assert a.evaluate("caches.keys()") == []
        b.close()
    backup.backup(root)
    backup.restore(next((root / "backups").glob("*.enc")), root / "check")
    with closing(sqlite3.connect(root / "check")) as c:
        assert c.execute("select count(*) from members").fetchone() == (2,)
        assert c.execute("pragma integrity_check").fetchone() == ("ok",)
    server.should_exit = True
    thread.join()
    print("Member smoke passed")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        test(Path(d))
