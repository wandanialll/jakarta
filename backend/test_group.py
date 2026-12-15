"""Group list on /api/plan: everyone sees who is going, nothing private.
Run from the repo root: python -m unittest discover -s backend -p 'test_*.py'"""

import json
import os
import tempfile
import unittest
from pathlib import Path


class GroupList(unittest.TestCase):
    def test_names_and_roles_only(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["JAKARTA_STATE"] = d
            import api

            api.ROOT = Path(d)
            api.migrate()
            private = dict(limit=900, diet="no beef", needs="knee")
            with api.db() as c:
                for uid, role, name in [
                    ("o", "owner", "Zara"),
                    ("e", "member", "ben"),
                    ("m", "member", "Ali"),
                    ("x", "member", "Gone"),
                ]:
                    c.execute(
                        "insert into members(id,role,profile) values(?,?,?)",
                        (uid, role, json.dumps(dict(name=name, avatar=name[0], **private))),
                    )
                c.execute("insert into editors(member) values('e')")
                c.execute("update members set removed=1 where id='x'")
                me = c.execute("select * from members where id='m'").fetchone()
                group = api.group(c, me)
            self.assertEqual(
                [(g["name"], g["role"], g["me"]) for g in group],
                [("Zara", "owner", False), ("Ali", "member", True), ("ben", "editor", False)],
            )
            for g in group:
                self.assertEqual(set(g), {"id", "name", "avatar", "role", "me"})


if __name__ == "__main__":
    unittest.main()
