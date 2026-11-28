"""Regression test for a live bug found wiring the frontend's "Optimize route" button (T9):
trip_places.cost is NUMERIC in Postgres, so psycopg returns a Decimal for it, and
RouteOptimizeResponse.places (a raw List[Dict[str, Any]], not a typed model) passed that
Decimal straight through -- FastAPI's JSON encoder cannot serialize Decimal, so every real
call 500'd. Exercises the actual HTTP response, not just the pure optimizer, since the bug was
in the handler's JSON boundary, not in app/services/route_optimizer.py itself.
"""

import json
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.core.security import get_current_user
from app.db.session import get_db
from app.main import app
from app.routers import places as places_module
from tests.fakes import ScriptedConnection, owner_trip_row

OWNER = {"id": "user_1", "name": "Alice", "role": "user"}
TRIP_ID = "trip_1"
DAY_ID = "day_1"


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: OWNER
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)


def test_optimize_route_response_is_json_serializable_despite_decimal_cost(client, monkeypatch):
    rows = [
        {
            "id": "p1", "place_id": None, "day_id": DAY_ID, "name": "A", "category": "Attraction",
            "position": 1.0, "note": None, "time": None, "cost": Decimal("20.00"), "lat": 41.89, "lng": 12.49,
            "address": None,
        },
        {
            "id": "p2", "place_id": None, "day_id": DAY_ID, "name": "B", "category": "Attraction",
            "position": 2.0, "note": None, "time": None, "cost": Decimal("15.50"), "lat": 41.90, "lng": 12.48,
            "address": None,
        },
    ]
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"]), rows])
    app.dependency_overrides[get_db] = lambda: conn

    async def fake_broadcast(trip_id, message, exclude=None):
        pass

    monkeypatch.setattr(places_module.collab_manager, "broadcast", fake_broadcast)

    resp = client.post(f"/api/v1/trips/{TRIP_ID}/days/{DAY_ID}/optimize-route")

    assert resp.status_code == 200
    body = resp.json()  # raises if the server sent non-JSON-serializable content
    json.dumps(body)  # double-check: a prior bug let a Decimal reach the wire as an error page
    assert all(isinstance(p["cost"], float) for p in body["places"])
