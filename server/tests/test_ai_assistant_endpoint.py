"""POST /trips/{trip_id}/ai-assist: calls app.services.ai_assistant.generate_suggestions with
this trip's destination and current places (names & categories), and turns a failure into a 502
(never a 500, never leaking the provider error body or API key).
"""

import pytest
from fastapi.testclient import TestClient

from app.core.rate_limit import ai_rate_limit
from app.core.security import get_current_user
from app.db.session import get_db
from app.main import app
from app.routers import ai as ai_module
from app.services.ai_assistant import AIAssistantError
from tests.fakes import ScriptedConnection, owner_trip_row

OWNER = {"id": "user_1", "name": "Alice", "role": "user"}
TRIP_ID = "trip_1"


@pytest.fixture
def client():
    ai_rate_limit.reset()
    app.dependency_overrides[get_current_user] = lambda: OWNER
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)
    ai_rate_limit.reset()


def _trip_and_places_rows():
    return [
        owner_trip_row(OWNER["id"]),  # require_trip_role("viewer") ownership check
        {"id": TRIP_ID, "destination": "Paris, France"},  # trip destination lookup
        [
            {"name": "Louvre", "category": "Museum"},
            {"name": "Eiffel Tower", "category": "Landmark"},
        ],  # existing places lookup
    ]


def test_ai_assist_returns_parsed_suggestions(client, monkeypatch):
    conn = ScriptedConnection(results=_trip_and_places_rows())
    app.dependency_overrides[get_db] = lambda: conn

    def fake_generate(destination, existing_places, prompt):
        assert destination == "Paris, France"
        assert existing_places == [
            {"name": "Louvre", "category": "Museum"},
            {"name": "Eiffel Tower", "category": "Landmark"},
        ]
        assert prompt == "best food spots"
        return {
            "message": "Try these!",
            "suggestions": [
                {
                    "name": "Le Comptoir",
                    "category": "Restaurant",
                    "rating": 4.6,
                    "note": "Cozy bistro.",
                }
            ],
        }

    monkeypatch.setattr(ai_module, "generate_suggestions", fake_generate)

    resp = client.post(f"/api/v1/trips/{TRIP_ID}/ai-assist", json={"prompt": "best food spots"})

    assert resp.status_code == 200
    body = resp.json()
    assert body["message"] == "Try these!"
    assert body["suggestions"][0]["name"] == "Le Comptoir"


def test_ai_assist_returns_502_on_service_failure_without_leaking_details(client, monkeypatch):
    conn = ScriptedConnection(results=_trip_and_places_rows())
    app.dependency_overrides[get_db] = lambda: conn

    def fake_generate(destination, existing_places, prompt):
        raise AIAssistantError("The AI service is temporarily unavailable. Please try again shortly.")

    monkeypatch.setattr(ai_module, "generate_suggestions", fake_generate)

    resp = client.post(f"/api/v1/trips/{TRIP_ID}/ai-assist", json={"prompt": "anything"})

    assert resp.status_code == 502
    assert resp.json()["detail"] == "The AI service is temporarily unavailable. Please try again shortly."


def test_ai_assist_requires_a_prompt(client):
    conn = ScriptedConnection(results=[owner_trip_row(OWNER["id"])])
    app.dependency_overrides[get_db] = lambda: conn

    resp = client.post(f"/api/v1/trips/{TRIP_ID}/ai-assist", json={"prompt": ""})

    assert resp.status_code == 422


def test_ai_assist_rejects_unauthenticated_user(client):
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides[get_db] = lambda: ScriptedConnection(results=[])
    resp = client.post(f"/api/v1/trips/{TRIP_ID}/ai-assist", json={"prompt": "anything"})
    assert resp.status_code == 401


def test_ai_assist_rejects_non_member_with_403(client):
    conn = ScriptedConnection(
        results=[
            {"id": TRIP_ID, "owner_id": "someone_else", "privacy": "private"},
            None,  # no trip_members row
        ]
    )
    app.dependency_overrides[get_db] = lambda: conn

    resp = client.post(f"/api/v1/trips/{TRIP_ID}/ai-assist", json={"prompt": "anything"})
    assert resp.status_code == 403


def test_stateless_ai_assist_returns_suggestions_for_local_trips(client, monkeypatch):
    def fake_generate(destination, existing_places, prompt):
        assert destination == "Paris, France"
        assert existing_places == [{"name": "Louvre", "category": "Museum"}]
        assert prompt == "Plan 3-day itinerary for Paris"
        return {
            "message": "Here is a 3-day Paris plan.",
            "suggestions": [
                {
                    "name": "Musee d'Orsay",
                    "category": "Museum",
                    "rating": 4.8,
                    "note": "Impressionist masterpieces in a former railway station.",
                }
            ],
        }

    monkeypatch.setattr(ai_module, "generate_suggestions", fake_generate)

    resp = client.post(
        "/api/v1/ai-assist",
        json={
            "destination": "Paris, France",
            "existing_places": [{"name": "Louvre", "category": "Museum"}],
            "prompt": "Plan 3-day itinerary for Paris",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["message"] == "Here is a 3-day Paris plan."
    assert body["suggestions"][0]["name"] == "Musee d'Orsay"


def test_stateless_ai_assist_requires_auth(client):
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides[get_db] = lambda: ScriptedConnection(results=[])
    resp = client.post(
        "/api/v1/ai-assist",
        json={"destination": "Paris", "existing_places": [], "prompt": "food"},
    )
    assert resp.status_code == 401
