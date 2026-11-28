"""T2: real-time broadcasts for days/expenses/reservations/checklists, plus the new
expense/reservation update endpoints.

app/routers/places.py already broadcasts every place mutation over the trip's WebSocket
(collab_manager.broadcast). This file drives the same pattern through the other four
itinerary-data routers so every planner pane -- not just the map -- stays live across tabs,
and locks in the two update endpoints (expenses, reservations) the planner's edit/upsert flows
need (today only checklist items and days have PUT; expenses/reservations only had create+delete).
"""

import pytest
from fastapi.testclient import TestClient

from app.core.security import get_current_user
from app.db.session import get_db
from app.main import app
from app.routers import checklists as checklists_module
from app.routers import days as days_module
from app.routers import expenses as expenses_module
from app.routers import reservations as reservations_module
from tests.fakes import ScriptedConnection, owner_trip_row

OWNER = {"id": "user_1", "name": "Alice", "role": "user"}
TRIP_ID = "trip_1"


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: OWNER
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)


@pytest.fixture
def capture_broadcast(monkeypatch):
    """Patches `collab_manager.broadcast` on the given router module and returns the list of
    (trip_id, message) calls it captured.
    """

    def _patch(module):
        calls = []

        async def fake_broadcast(trip_id, message, exclude=None):
            calls.append((trip_id, message))

        monkeypatch.setattr(module.collab_manager, "broadcast", fake_broadcast)
        return calls

    return _patch


def test_days_crud_broadcasts(client, capture_broadcast):
    calls = capture_broadcast(days_module)
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # create: role check
            {"id": "day_1", "trip_id": TRIP_ID, "day_number": 1, "date": None, "title": None, "notes": None},
            owner_trip_row(OWNER["id"]),  # update: role check
            {"id": "day_1", "trip_id": TRIP_ID, "day_number": 1, "date": "2026-11-02", "title": "Arrival", "notes": None},
            owner_trip_row(OWNER["id"]),  # delete: role check
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    r1 = client.post(f"/api/v1/trips/{TRIP_ID}/days", json={"day_number": 1})
    r2 = client.put(f"/api/v1/trips/{TRIP_ID}/days/day_1", json={"title": "Arrival", "date": "2026-11-02"})
    r3 = client.delete(f"/api/v1/trips/{TRIP_ID}/days/day_1")

    assert (r1.status_code, r2.status_code, r3.status_code) == (201, 200, 204)
    assert [m["type"] for _, m in calls] == ["day_added", "day_updated", "day_deleted"]
    assert calls[0][1]["day"]["day_number"] == 1
    assert calls[1][1]["day"]["title"] == "Arrival"
    assert calls[2][1]["day_id"] == "day_1"
    assert all(trip_id == TRIP_ID for trip_id, _ in calls)


def test_expenses_crud_broadcasts_and_update_endpoint(client, capture_broadcast):
    calls = capture_broadcast(expenses_module)
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # create: role check
            {
                "id": "exp_1", "trip_id": TRIP_ID, "amount": 640.0, "category": "Transport",
                "paid_by": "Alice", "description": "Flights", "date": None, "created_at": None,
            },
            owner_trip_row(OWNER["id"]),  # update: role check
            {
                "id": "exp_1", "trip_id": TRIP_ID, "amount": 700.0, "category": "Transport",
                "paid_by": "Alice", "description": "Flights (rebooked)", "date": None, "created_at": None,
            },
            [],  # update: SELECT expense_splits
            owner_trip_row(OWNER["id"]),  # delete: role check
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    r1 = client.post(
        f"/api/v1/trips/{TRIP_ID}/expenses",
        json={"amount": 640, "category": "Transport", "paid_by": "Alice", "description": "Flights"},
    )
    r2 = client.put(
        f"/api/v1/trips/{TRIP_ID}/expenses/exp_1",
        json={"amount": 700, "description": "Flights (rebooked)"},
    )
    r3 = client.delete(f"/api/v1/trips/{TRIP_ID}/expenses/exp_1")

    assert (r1.status_code, r2.status_code, r3.status_code) == (201, 200, 204)
    assert r2.json()["amount"] == 700.0
    assert r2.json()["description"] == "Flights (rebooked)"
    assert [m["type"] for _, m in calls] == ["expense_added", "expense_updated", "expense_deleted"]
    assert calls[2][1]["expense_id"] == "exp_1"


def test_reservations_crud_broadcasts_and_update_endpoint(client, capture_broadcast):
    calls = capture_broadcast(reservations_module)
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # create: role check
            {
                "id": "res_1", "trip_id": TRIP_ID, "type": "flight", "title": "JFK -> CDG",
                "confirmation_no": "K8D2LQ", "starts_at": None, "file_url": None, "cost": 0.0,
                "notes": None, "created_at": None,
            },
            owner_trip_row(OWNER["id"]),  # update: role check
            {
                "id": "res_1", "trip_id": TRIP_ID, "type": "flight", "title": "JFK -> CDG",
                "confirmation_no": "NEWCODE", "starts_at": None, "file_url": None, "cost": 0.0,
                "notes": None, "created_at": None,
            },
            owner_trip_row(OWNER["id"]),  # delete: role check
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    r1 = client.post(
        f"/api/v1/trips/{TRIP_ID}/reservations",
        json={"type": "flight", "title": "JFK -> CDG", "confirmation_no": "K8D2LQ"},
    )
    r2 = client.put(
        f"/api/v1/trips/{TRIP_ID}/reservations/res_1",
        json={"confirmation_no": "NEWCODE"},
    )
    r3 = client.delete(f"/api/v1/trips/{TRIP_ID}/reservations/res_1")

    assert (r1.status_code, r2.status_code, r3.status_code) == (201, 200, 204)
    assert r2.json()["confirmation_no"] == "NEWCODE"
    assert [m["type"] for _, m in calls] == ["reservation_added", "reservation_updated", "reservation_deleted"]
    assert calls[2][1]["reservation_id"] == "res_1"


def test_checklist_items_crud_broadcasts(client, capture_broadcast):
    calls = capture_broadcast(checklists_module)
    conn = ScriptedConnection(
        results=[
            owner_trip_row(OWNER["id"]),  # create: role check
            {"id": "chk_1", "trip_id": TRIP_ID, "text": "Passport", "group": "Documents", "done": False, "assigned_to": None},
            owner_trip_row(OWNER["id"]),  # update: role check
            {"id": "chk_1", "trip_id": TRIP_ID, "text": "Passport", "group": "Documents", "done": True, "assigned_to": None},
            owner_trip_row(OWNER["id"]),  # delete: role check
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    r1 = client.post(f"/api/v1/trips/{TRIP_ID}/checklists", json={"text": "Passport", "group": "Documents"})
    r2 = client.put(f"/api/v1/trips/{TRIP_ID}/checklists/chk_1", json={"done": True})
    r3 = client.delete(f"/api/v1/trips/{TRIP_ID}/checklists/chk_1")

    assert (r1.status_code, r2.status_code, r3.status_code) == (201, 200, 204)
    assert r2.json()["done"] is True
    assert [m["type"] for _, m in calls] == [
        "checklist_item_added",
        "checklist_item_updated",
        "checklist_item_deleted",
    ]
    assert calls[2][1]["item_id"] == "chk_1"
