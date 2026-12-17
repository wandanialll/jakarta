"""The database is the plan: public read, and server-side saves with the app's checks.
Run from the repo root: python -m unittest discover -s backend -p 'test_*.py'"""

import io
import json
import os
import tempfile
import unittest
from pathlib import Path


class PlanInDatabase(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        os.environ["JAKARTA_STATE"] = self.dir.name
        import api

        self.api = api
        api.ROOT = Path(self.dir.name)
        api.migrate()
        with api.db() as c:
            c.execute(
                "insert into members(id,role,profile) values('o','owner',?)",
                (json.dumps(dict(name="Owner", limit=900)),),
            )

    def tearDown(self):
        self.dir.cleanup()

    def run_plan(self, *args, stdin=""):
        out = io.StringIO()
        from contextlib import redirect_stdout

        with redirect_stdout(out):
            self.api.plan_command(list(args), io.StringIO(stdin))
        return out.getvalue()

    def day(self, i):
        return json.loads(self.run_plan("show"))[i]

    def test_public_plan_has_stops_only(self):
        res = self.api.Response()
        data = self.api.public_plan(res)
        self.assertEqual(len(data["days"]), 4)
        for d in data["days"]:
            self.assertEqual(set(d), {"version", "stamp", "stops"})
            for s in d["stops"]:
                self.assertTrue(set(s) <= {"id", "name", "time", "notes", "transport", "fixed"})
        self.assertIn("max-age", res.headers["Cache-Control"])

    def test_save_makes_owner_revision_with_activity(self):
        d = self.day(1)
        stops = d["stops"]
        free = next(s for s in stops if not s["fixed"])
        free["notes"] = "Changed from the server"
        print_out = self.run_plan("save", "1", str(d["version"]), "Plan review", stdin=json.dumps(stops))
        self.assertIn("version 2", print_out)
        after = self.day(1)
        self.assertEqual(after["version"], 2)
        self.assertEqual(after["reason"], "Plan review (via Claude)")
        pub = self.api.public_plan(self.api.Response())["days"][1]
        self.assertEqual(pub["version"], 2)
        self.assertIn("Changed from the server", [s["notes"] for s in pub["stops"]])
        with self.api.db() as c:
            ev = c.execute("select actor,kind from activity").fetchone()
            self.assertEqual(tuple(ev), ("o", "Updated day 2"))

    def test_stale_version_and_bad_order_refused(self):
        d = self.day(0)
        with self.assertRaises(SystemExit):
            self.run_plan("save", "0", str(d["version"] + 1), "x", stdin=json.dumps(d["stops"]))
        stops = d["stops"]
        free = [i for i, s in enumerate(stops) if not s["fixed"]]
        if len(stops) > 1:
            stops[free[0]]["time"] = "23:59"
            with self.assertRaises(SystemExit):
                self.run_plan("save", "0", str(d["version"]), "x", stdin=json.dumps(stops))
        self.assertEqual(self.day(0)["version"], d["version"])

    def test_protected_stop_needs_confirm(self):
        d = self.day(0)
        stops = d["stops"]
        fixed = next((s for s in stops if s["fixed"]), None)
        if not fixed:
            self.skipTest("no protected stop on day 1")
        fixed["notes"] = fixed["notes"] + " (edited)"
        with self.assertRaises(SystemExit):
            self.run_plan("save", "0", str(d["version"]), "x", stdin=json.dumps(stops))
        self.run_plan("save", "0", str(d["version"]), "x", "--confirm", stdin=json.dumps(stops))
        self.assertEqual(self.day(0)["version"], d["version"] + 1)


if __name__ == "__main__":
    unittest.main()
