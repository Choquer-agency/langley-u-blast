"""Regression checks for resource allocation and duplicate guest submissions."""
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from uuid import uuid4

import server


class CalendarTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.addCleanup(setattr, server, 'DB', server.DB)
        server.DB = str(Path(directory.name) / 'test.sqlite3')
        server.init()
        self.day = datetime.now(server.ZONE).date() + timedelta(days=1)
        if self.day.weekday() == 6:
            self.day += timedelta(days=1)
        self.start = server.stamp(self.day, 10)

    def reserve(self, kind, minutes, request_id=None):
        with closing(sqlite3.connect(server.DB)) as db:
            try:
                result = server.reserve(db, {
                    'kind': kind, 'minutes': minutes, 'start': self.start.isoformat(),
                    'name': 'Test Guest', 'contact': 'guest@example.test',
                    'item': 'steel brackets', 'request_id': request_id
                })
                return result['token']
            except ValueError as exc:
                self.assertIn('unavailable', str(exc))
                return None

    def test_extended_capacity_counts_both_half_hours(self):
        with ThreadPoolExecutor(max_workers=6) as pool:
            wins = list(pool.map(lambda _: self.reserve('extended', 60), range(6)))
        self.assertEqual(3, sum(token is not None for token in wins))
        half_hour = (self.start + timedelta(minutes=30)).isoformat()
        with closing(sqlite3.connect(server.DB)) as db:
            self.assertNotIn(half_hour, server.slots(db, self.day, 'extended', 30))
            self.assertEqual(['C4','C5'], server.slots(db, self.day, 'standard', 30)[half_hour])
            self.assertIn(half_hour, server.slots(db, self.day, 'dropoff', 30))

    def test_long_sessions_require_contiguous_time_before_closing(self):
        with closing(sqlite3.connect(server.DB)) as db:
            for hours in (2, 3, 4, 5):
                openings = server.slots(db, self.day, 'standard', hours * 60)
                latest = server.stamp(self.day, 16) + timedelta(minutes=30, hours=-hours)
                self.assertEqual(max(openings), latest.isoformat())
            server.block(db, 'C4', self.start.isoformat(), (self.start + timedelta(minutes=30)).isoformat())
            earliest = (server.stamp(self.day, 8) + timedelta(minutes=30)).isoformat()
            self.assertNotIn('C4', server.slots(db, self.day, 'standard', 300)[earliest])

    def test_retry_returns_one_reservation(self):
        request_id = str(uuid4())
        with ThreadPoolExecutor(max_workers=4) as pool:
            tokens = list(pool.map(lambda _: self.reserve('standard', 30, request_id), range(4)))
        self.assertEqual(1, len(set(tokens)))
        with closing(sqlite3.connect(server.DB)) as db:
            self.assertEqual([(1, 'C4')], db.execute('SELECT count(*),resource FROM visits').fetchall())


if __name__ == '__main__':
    unittest.main()
