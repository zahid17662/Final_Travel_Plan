"""GET /destinations/search: public (no auth), proxies geocoding.search_destinations()."""

from fastapi.testclient import TestClient

from app.main import app
from app.routers import destinations as destinations_module


def test_search_returns_mapped_results(monkeypatch):
    monkeypatch.setattr(
        destinations_module,
        "search_destinations",
        lambda q, limit: [{"id": "nominatim-1", "name": "Bangladesh", "sub": "Country", "type": "country", "lat": 23.68, "lng": 90.35}],
    )
    client = TestClient(app)
    resp = client.get("/api/v1/destinations/search", params={"q": "bangladesh"})
    assert resp.status_code == 200
    assert resp.json() == [{"id": "nominatim-1", "name": "Bangladesh", "sub": "Country", "type": "country", "lat": 23.68, "lng": 90.35}]


def test_search_requires_no_authentication(monkeypatch):
    monkeypatch.setattr(destinations_module, "search_destinations", lambda q, limit: [])
    client = TestClient(app)
    # No Authorization header at all -- must not 401.
    resp = client.get("/api/v1/destinations/search", params={"q": "x"})
    assert resp.status_code != 401


def test_search_rejects_empty_query():
    client = TestClient(app)
    resp = client.get("/api/v1/destinations/search", params={"q": ""})
    assert resp.status_code == 422
