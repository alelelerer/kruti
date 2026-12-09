import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import db
import queries
import service


class RentalTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        old = db.DATABASE
        self.addCleanup(setattr, db, "DATABASE", old)
        db.DATABASE = Path(folder.name) / "test.sqlite3"
        db.init()

    def test_rounding(self):
        self.assertEqual([db.charge(0, t, 4) for t in (0, 1, 59, 60, 61, 120)], [4, 4, 4, 4, 8, 8])

    def test_lifecycle(self):
        def free():
            return queries.reference()["points"][0]["free"]
        self.assertEqual(free(), 5)
        with patch("time.time", return_value=1000):
            db.rent(101, "Нина", 30)
        self.assertEqual(free(), 4)
        db.extend(1, 10)
        db.init()
        self.assertEqual(queries.detail(1)["minutes"], 40)
        self.assertRaises(db.Refusal, db.rent, 101, "Кирилл", 10)
        service.report(101, "Люфт педали")
        self.assertRaises(db.Refusal, service.repair, 101, False)
        self.assertRaises(db.Refusal, db.extend, 1, 1)
        with patch("time.time", return_value=1061):
            db.finish(1)
        self.assertEqual(queries.detail(1)["amount"], 8)
        self.assertRaises(db.Refusal, db.finish, 1)
        self.assertEqual(free(), 4)
        service.repair(101, False)
        self.assertRaises(db.Refusal, db.rent, 101, "Маша", 20)
        service.repair(101, True)
        self.assertEqual(free(), 5)

    def test_bad_arguments(self):
        for name, minutes in [("", 60), ("я"*81, 60), ("Юля", -1), ("Ян", 1441)]:
            self.assertRaises(db.Refusal, db.rent, 101, name, minutes)
        self.assertRaises(db.Refusal, service.repair, 101, True)
        self.assertRaises(db.Refusal, queries.detail, 1)
        self.assertRaises(db.Refusal, queries.availability, 99, 60)

    def test_concurrent(self):
        def issue(name):
            try:
                db.rent(104, name, 5)
                return True
            except db.Refusal:
                return False
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(issue, ["Лена", "Игорь"])), 1)
