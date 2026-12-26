"""Shared checklist: seeded once, ticked and assigned by members.
Run from the repo root: python -m unittest discover -s backend -p 'test_*.py'"""

import json
import os
import tempfile
import unittest
from pathlib import Path


class Todos(unittest.TestCase):
    def test_checklist(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["JAKARTA_STATE"] = d
            import api

            api.ROOT = Path(d)
            api.migrate()
            api.migrate()  # a second start must not seed again
            with api.db() as c:
                self.assertEqual(c.execute("pragma user_version").fetchone()[0], 8)
                for uid, role in [("o", "owner"), ("m", "member"), ("x", "member")]:
                    c.execute(
                        "insert into members(id,role,profile) values(?,?,?)",
                        (uid, role, json.dumps(dict(name=uid.upper(), limit=5))),
                    )
                items = api.todo_list(c)
                self.assertEqual(len(items), len(api.FIRST_TODOS))
                self.assertNotIn("limit", json.dumps(items))
                first = items[0]["id"]
                c.execute("update todos set done_by='m',done_at=1,who='o' where id=?", (first,))
                c.execute("update members set removed=1 where id='x'")
                t = api.todo_list(c)[0]
                self.assertEqual((t["done"], t["doneBy"], t["whoName"]), (True, "M", "O"))


if __name__ == "__main__":
    unittest.main()
