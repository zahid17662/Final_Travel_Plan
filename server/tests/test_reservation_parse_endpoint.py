"""POST /trips/{trip_id}/reservations/parse-email: calls
app.services.reservation_parser.parse_reservation_email and turns a failure into a 502 (never
a 500, never leaking the provider error body or API key). Requires editor role (this endpoint
is a precursor to creating data), unlike ai-assist's viewer-level gate.
"""

import pytest
from fastapi.testclient import TestClient

from app.core.security import get_current_user
from app.db.session import get_db
from app.main import app
from app.routers import reservations as reservations_module
from app.services.reservation_parser import ReservationParseError
from tests.fakes import ScriptedConnection, owner_trip_row

OWNER = {"id": "user_1", "name": "Alice", "role": "user"}
TRIP_ID = "trip_1"


@pytest.fixture
def client():
    reservations_module.reservation_parse_rate_limit.reset()
    app.dependency_overrides[get_current_user] = lambda: OWNER
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)
    reservations_module.reservation_parse_rate_limit.reset()


def test_parse_email_returns_parsed_fields(client, monkeypatch):
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"])])
    app.dependency_overrides[get_db] = lambda: conn

    def fake_parse(raw_text):
        assert "K8D2LQ" in raw_text
        return {
            "type": "flight",
            "title": "BG147 to Dubai",
            "confirmation_no": "K8D2LQ",
            "starts_at": "2026-12-05T18:40:00",
            "cost": 540.0,
            "notes": "Terminal 2.",
        }

    monkeypatch.setattr(reservations_module, "parse_reservation_email", fake_parse)

    resp = client.post(
        f"/api/v1/trips/{TRIP_ID}/reservations/parse-email",
        json={"email_text": "Confirmation: K8D2LQ, flight BG147 to Dubai"},
    )

    assert resp.status_code == 200
    body = resp.json()
    assert body["title"] == "BG147 to Dubai"
    assert body["confirmation_no"] == "K8D2LQ"


def test_parse_email_returns_502_on_failure(client, monkeypatch):
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"])])
    app.dependency_overrides[get_db] = lambda: conn

    def fake_parse(raw_text):
        raise ReservationParseError("Could not find enough details in that email. Please fill the form manually.")

    monkeypatch.setattr(reservations_module, "parse_reservation_email", fake_parse)

    resp = client.post(
        f"/api/v1/trips/{TRIP_ID}/reservations/parse-email",
        json={"email_text": "garbled nonsense"},
    )

    assert resp.status_code == 502
    assert resp.json()["detail"] == "Could not find enough details in that email. Please fill the form manually."


def test_parse_email_rejects_empty_text(client):
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"])])
    app.dependency_overrides[get_db] = lambda: conn
    resp = client.post(f"/api/v1/trips/{TRIP_ID}/reservations/parse-email", json={"email_text": ""})
    assert resp.status_code == 422


def test_parse_email_rejects_oversized_text(client):
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"])])
    app.dependency_overrides[get_db] = lambda: conn
    resp = client.post(
        f"/api/v1/trips/{TRIP_ID}/reservations/parse-email",
        json={"email_text": "x" * 10_001},
    )
    assert resp.status_code == 422


def test_parse_email_requires_editor_role_not_just_viewer(client):
    conn = ScriptedConnection(
        results=[
            {"id": TRIP_ID, "owner_id": "someone_else", "privacy": "public"},
            {"role": "viewer"},  # trip_members row: viewer only, insufficient for editor gate
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn
    resp = client.post(
        f"/api/v1/trips/{TRIP_ID}/reservations/parse-email",
        json={"email_text": "some email text"},
    )
    assert resp.status_code == 403
