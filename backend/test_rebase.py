"""Suggestions stay useful while the day changes around them."""

import os
import tempfile
import unittest

os.environ.setdefault("JAKARTA_ORIGIN", "http://localhost")
os.environ.setdefault("JAKARTA_STATE", tempfile.gettempdir())
from api import rebase


def stop(id, time, **more):
    return dict(id=id, name=id, time=time, **more)


A, B, C = stop("a", "09:00"), stop("b", "10:00"), stop("c", "11:00")
BASE = [A, B]


class Rebase(unittest.TestCase):
    def test_add_edit_and_remove_land_on_the_newer_day(self):
        noted = [dict(A, notes="new"), B]
        self.assertEqual(rebase(BASE, [A, B, C], noted), [*noted, C])
        later = stop("b", "12:00")
        self.assertEqual(rebase(BASE, [A, later], [A, B, C]), [A, C, later])
        self.assertEqual(rebase(BASE, [A], [A, B, C]), [A, C])

    def test_it_retires_when_its_own_stop_changed(self):
        self.assertIsNone(rebase(BASE, [A], [A, dict(B, notes="new")]))
        self.assertIsNone(rebase(BASE, [A, stop("b", "12:00")], [A]))

    def test_it_retires_when_the_time_is_taken_or_already_done(self):
        self.assertIsNone(rebase(BASE, [A, B, C], [A, B, stop("d", "11:00")]))
        self.assertIsNone(rebase(BASE, [A, B, C], [A, B, C]))

    def test_a_day_is_never_emptied(self):
        self.assertIsNone(rebase(BASE, [A], [B]))


if __name__ == "__main__":
    unittest.main()
