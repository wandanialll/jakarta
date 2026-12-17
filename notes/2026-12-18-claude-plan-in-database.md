# Plan in the database (Claude Code, 18 Dec 2026)

The owner wanted plan changes to land without merging and redeploying. The member database already held the four days, so it became the single live copy.

- `GET /api/public/plan` returns the stops only (id, name, time, notes, transport, fixed). There are no authors, reasons, reactions, ideas or member data. The response is cached for 30 seconds.
- The public page (`site/index.html`) and the guest preview read it. If the request fails (GitHub Pages, offline), they fall back to the repo copy. The public page takes Maps links and check badges from the repo copy by stop name, and drops a check badge when the stop's notes changed.
- `api.py plan show` and `api.py plan save DAY VERSION REASON [--confirm]` let an assistant edit over SSH. They go through `save_day`, which the app's `POST /api/plan` now also uses, so both paths share the checks: version, time order, protected stops and duplicate ids. A save is recorded as the owner, with "(via Claude)" added to the reason.
- Tests: `backend/test_plan_db.py`; all 34 backend tests and 23 frontend tests pass. A local run showed an edit saved through the command appearing on both the public page and the guest preview.
- Not yet tested: signed in, or on a phone.
