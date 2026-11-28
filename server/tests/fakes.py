"""Lightweight fakes for exercising routers over HTTP without a real database.

``ScriptedConnection`` stands in for the ``psycopg.Connection`` the routes receive via
``Depends(get_db)``. Each ``with db.cursor() as cur: cur.execute(...)`` call consumes the next
entry from the connection's ``results`` list, in order -- the SQL text itself is ignored, only
its position in the sequence matters, so a test lists the query results in exactly the order the
route under test issues them (permission check first, then the route's own queries).
"""

from contextlib import contextmanager


class ScriptedCursor:
    def __init__(self, connection: "ScriptedConnection"):
        self._conn = connection

    def execute(self, query, params=None):
        self._conn.calls.append((query, params))
        self._conn._cursor_index += 1

    def fetchone(self):
        idx = self._conn._cursor_index
        if idx >= len(self._conn.results):
            return None
        return self._conn.results[idx]

    def fetchall(self):
        idx = self._conn._cursor_index
        if idx >= len(self._conn.results):
            return []
        return self._conn.results[idx] or []


class ScriptedConnection:
    """``results[i]`` is what the i-th ``cur.execute(...)`` call (0-indexed, across every
    ``with db.cursor()`` block opened on this connection) should return from
    ``fetchone()``/``fetchall()``.
    """

    def __init__(self, results):
        self.results = results
        self.calls = []
        self.commit_count = 0
        self._cursor_index = -1

    @contextmanager
    def cursor(self):
        yield ScriptedCursor(self)

    def commit(self):
        self.commit_count += 1


def owner_trip_row(owner_id: str, privacy: str = "friends") -> dict:
    """The row `require_trip_role` needs to short-circuit as the trip owner (1 query, no
    trip_members lookup).
    """
    return {"id": "trip_1", "owner_id": owner_id, "privacy": privacy}
