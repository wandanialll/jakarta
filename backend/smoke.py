"""Run from repo root with Python Playwright, Chromium and backend dependencies."""

import os, sqlite3, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
import uvicorn
from fastapi.staticfiles import StaticFiles


def test(root):
    url = "http://localhost:8766"
    os.environ.update(
        JAKARTA_ORIGIN=url, JAKARTA_STATE=str(root), CREDENTIALS_DIRECTORY=str(root)
    )
    import api, backup

    (root / "snapshot").write_bytes(os.urandom(32))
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
            executable_path="/usr/bin/chromium", args=["--no-sandbox"]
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
            p.get_by_text("Day by day").wait_for()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            click(p, "Profile")
            return p

        a = join("A", url + "/preview/#invite=" + owner, 390)
        a.get_by_label("General constraints").fill("Private test")
        click(a, "Save profile")
        a.get_by_text("Day by day").wait_for()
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
        a.get_by_label("Title").fill("Coffee")
        click(a, "Confirm idea")
        a.get_by_text("Coffee", exact=True).wait_for()
        click(m, "Ideas")
        click(m, "Vote in favour · 0")
        m.get_by_text("In favour · 1").wait_for()
        m.get_by_label("Comment").fill("Yes")
        click(m, "Post")
        m.get_by_text("Yes", exact=False).first.wait_for()
        click(a, "Refresh ideas")
        a.get_by_text("Vote in favour · 1").wait_for()
        assert "Private test" not in m.request.get(url + "/api/ideas").text()
        click(a, "Profile")
        click(a, "Sign out")
        a.get_by_text("Day by day").wait_for()
        assert a.request.get(url + "/api/ideas").status == 401
        click(a, "Profile")
        click(a, "Sign in with passkey")
        a.get_by_text("Day by day").wait_for()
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
        laptop.get_by_text("Day by day").wait_for()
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
        click(m, "Suggest changes")
        click(m, "Add stop")
        m.get_by_label("Place", exact=True).fill("Late coffee")
        m.get_by_label("Time in Jakarta").fill("22:30")
        m.get_by_label("Reason for change").fill("Coffee after dinner")
        click(m, "Share suggestion")
        m.get_by_text("Open alternative").wait_for()
        item = read(a)["proposals"][0]
        assert read(a)["days"][0]["version"] == 1
        a.reload()
        click(a, "Itinerary")
        click(a, "Compare")
        assert a.evaluate("document.documentElement.scrollWidth<=innerWidth")
        click(a, "Save day")
        a.get_by_text("Day saved to the group itinerary.").wait_for()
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
        click(a, "Review undo")
        click(a, "Save day")
        a.get_by_text("Day saved to the group itinerary.").wait_for()
        versions = read(a, "history/0")
        assert versions[0]["version"] == 4 and versions[0]["stops"] == item["stops"]
        assert versions[1]["author"] == "B"
        assert post(a, "plan", change(original[1:], 4, confirm=True)).ok
        a.goto(url + "/preview/components/")
        a.get_by_text("Surfaces & actions").wait_for()
        b.close()
    backup.backup(root)
    backup.restore(next((root / "backups").glob("*.enc")), root / "check")
    with sqlite3.connect(root / "check") as c:
        assert c.execute("select count(*) from members").fetchone() == (2,)
        assert c.execute("pragma integrity_check").fetchone() == ("ok",)
    server.should_exit = True
    thread.join()
    print("Member smoke passed")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        test(Path(d))
