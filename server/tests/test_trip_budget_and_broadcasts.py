"""T1: trips.budget_target / trips.currency persistence + trip_updated broadcast.

Covers the Trip Planner <-> backend wiring: the planner's Budget pane needs a place to persist
the trip-level target budget and currency, and every other connected client needs to learn about
it in real time the same way place mutations already do in app/routers/places.py.
"""

import pytest
from fastapi.testclient import TestClient

from app.core.security import get_current_user
from app.db.session import get_db
from app.main import app
from app.routers import trips as trips_router_module
from tests.fakes import ScriptedConnection, owner_trip_row

OWNER = {"id": "user_1", "name": "Alice", "role": "user"}


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: OWNER
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)


def _trip_row(**overrides):
    row = {
        "id": "trip_1",
        "owner_id": OWNER["id"],
        "title": "Paris",
        "destination": "Paris, France",
        "dates_str": None,
        "start_date": None,
        "end_date": None,
        "places_summary": "0 places",
        "status": "upcoming",
        "privacy": "friends",
        "photo_url": "photo-1",
        "cover_url": "photo-1",
        "collaborators": [],
        "created_at": None,
        "budget_target": 1800.0,
        "currency": "USD",
    }
    row.update(overrides)
    return row


def test_update_trip_persists_budget_and_currency(client):
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # require_trip_role("editor") ownership check
            _trip_row(budget_target=2500.0, currency="EUR"),  # UPDATE ... RETURNING
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    broadcasts = []

    async def fake_broadcast(trip_id, message, exclude=None):
        broadcasts.append((trip_id, message))

    monkey = pytest.MonkeyPatch()
    monkey.setattr(trips_router_module.collab_manager, "broadcast", fake_broadcast)
    try:
        resp = client.put(
            "/api/v1/trips/trip_1",
            json={"budget_target": 2500.0, "currency": "EUR"},
        )
    finally:
        monkey.undo()

    assert resp.status_code == 200
    body = resp.json()
    assert body["budget_target"] == 2500.0
    assert body["currency"] == "EUR"
    assert conn.commit_count == 1

    assert len(broadcasts) == 1
    trip_id, message = broadcasts[0]
    assert trip_id == "trip_1"
    assert message["type"] == "trip_updated"
    assert message["trip"]["budget_target"] == 2500.0
    assert message["trip"]["currency"] == "EUR"
    assert message["actor"] == OWNER["name"]


def test_get_trip_returns_budget_and_currency_defaults(client):
    row = _trip_row(budget_target=0.0, currency="USD")
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # require_trip_role("viewer") ownership check
            row,  # get_trip's own SELECT
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    resp = client.get("/api/v1/trips/trip_1")

    assert resp.status_code == 200
    body = resp.json()
    assert body["budget_target"] == 0.0
    assert body["currency"] == "USD"
