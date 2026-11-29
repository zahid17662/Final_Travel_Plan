"""GET /explore/search: public (no auth), proxies osm_explore.search_points_of_interest()."""

from fastapi.testclient import TestClient

from app.main import app
from app.routers import explore as explore_module


def test_search_returns_mapped_results(monkeypatch):
    monkeypatch.setattr(
        explore_module,
        "search_points_of_interest",
        lambda destination, category, limit: [
            {
                "id": "osm-node-111",
                "name": "Lalbagh Fort",
                "category": "Historic Site",
                "description": "Tagged as historic=fort on OpenStreetMap.",
                "lat": 23.7189,
                "lng": 90.3883,
            }
        ],
    )
    client = TestClient(app)
    resp = client.get("/api/v1/explore/search", params={"destination": "Dhaka", "category": "attractions"})
    assert resp.status_code == 200
    assert resp.json() == [
        {
            "id": "osm-node-111",
            "name": "Lalbagh Fort",
            "category": "Historic Site",
            "description": "Tagged as historic=fort on OpenStreetMap.",
            "lat": 23.7189,
            "lng": 90.3883,
        }
    ]


def test_search_requires_no_authentication(monkeypatch):
    monkeypatch.setattr(explore_module, "search_points_of_interest", lambda destination, category, limit: [])
    client = TestClient(app)
    resp = client.get("/api/v1/explore/search", params={"destination": "x", "category": "attractions"})
    assert resp.status_code != 401


def test_search_rejects_empty_destination():
    client = TestClient(app)
    resp = client.get("/api/v1/explore/search", params={"destination": "", "category": "attractions"})
    assert resp.status_code == 422


def test_search_rejects_invalid_category():
    client = TestClient(app)
    resp = client.get("/api/v1/explore/search", params={"destination": "Dhaka", "category": "not-a-category"})
    assert resp.status_code == 422
