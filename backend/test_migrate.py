"""Schema upgrades on synthetic state. Run from the repo root:
python -m unittest discover -s backend -p 'test_*.py'"""

import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path


class Upgrade(unittest.TestCase):
    def test_schema_4_database_keeps_its_data(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["JAKARTA_STATE"] = d
            import api

            api.ROOT = Path(d)
            api.migrate()
            path = Path(d) / "members.sqlite"
            with closing(sqlite3.connect(path)) as c, c:
                # Roll the fresh database back to what production runs today.
                c.executescript(
                    "drop table wallet_entries; drop table wallet_submissions;"
                    "alter table members drop column removed;"
                    "alter table ideas drop column place;"
                    "drop table todos;"
                    "pragma user_version=4;"
                )
                c.execute(
                    "insert into members(id,role,profile) values('m1','member',?)",
                    (json.dumps({"name": "B"}),),
                )
                days = c.execute("select count(*) from revisions").fetchone()[0]
            api.migrate()
            with closing(sqlite3.connect(path)) as c, c:
                self.assertEqual(c.execute("pragma user_version").fetchone()[0], 8)
                self.assertEqual(
                    c.execute("select id,removed from members").fetchall(), [("m1", 0)]
                )
                self.assertEqual(c.execute("select count(*) from revisions").fetchone()[0], days)
                self.assertEqual(c.execute("select count(*) from wallet_entries").fetchone()[0], 0)
                self.assertGreater(c.execute("select count(*) from todos").fetchone()[0], 0)
                self.assertEqual(c.execute("pragma integrity_check").fetchone()[0], "ok")
            api.migrate()  # a restart changes nothing
            with closing(sqlite3.connect(path)) as c, c:
                c.execute("pragma user_version=9")
            with self.assertRaises(RuntimeError):
                api.migrate()


if __name__ == "__main__":
    unittest.main()
