"""server/app/services/geocoding.py: search_destinations() proxies Nominatim (OpenStreetMap)
for real-world place search, used by the "Plan new trip" destination search. Unlike
ai_assistant.py/reservation_parser.py, failures here are low-stakes (just fewer suggestions),
so this never raises -- it returns [] and the frontend falls back to its static list / "add as
typed". Tests mock httpx.get so no real network call is made.
"""

import httpx
import pytest

from app.services.geocoding import resolve_bbox, search_destinations


class _FakeResponse:
    def __init__(self, status_code=200, json_data=None):
        self.status_code = status_code
        self._json_data = json_data or []

    def json(self):
        return self._json_data

    def raise_for_status(self):
        if self.status_code != 200:
            raise httpx.HTTPStatusError("error", request=None, response=self)


NOMINATIM_BANGLADESH = [
    {
        "place_id": 1,
        "display_name": "Bangladesh",
        "lat": "23.6850",
        "lon": "90.3563",
        "addresstype": "country",
    },
    {
        "place_id": 2,
        "display_name": "Dhaka, Dhaka District, Dhaka Division, Bangladesh",
        "lat": "23.7104",
        "lon": "90.4074",
        "addresstype": "city",
    },
]


def test_maps_nominatim_results_to_destination_shape(monkeypatch):
    monkeypatch.setattr(
        "app.services.geocoding.httpx.get",
        lambda url, params, headers, timeout: _FakeResponse(200, NOMINATIM_BANGLADESH),
    )
    monkeypatch.setattr("app.services.geocoding._cache", {})

    results = search_destinations("bangladesh")

    assert results == [
        {"id": "nominatim-1", "name": "Bangladesh", "sub": "Country", "type": "country", "lat": 23.685, "lng": 90.3563},
        {
            "id": "nominatim-2",
            "name": "Dhaka",
            "sub": "Dhaka District, Dhaka Division, Bangladesh",
            "type": "city",
            "lat": 23.7104,
            "lng": 90.4074,
        },
    ]


def test_returns_empty_list_on_network_failure_never_raises(monkeypatch):
    def boom(url, params, headers, timeout):
        raise httpx.TimeoutException("timed out")

    monkeypatch.setattr("app.services.geocoding.httpx.get", boom)
    monkeypatch.setattr("app.services.geocoding._cache", {})

    assert search_destinations("anything") == []


def test_returns_empty_list_on_non_200_response(monkeypatch):
    monkeypatch.setattr(
        "app.services.geocoding.httpx.get",
        lambda url, params, headers, timeout: _FakeResponse(503, []),
    )
    monkeypatch.setattr("app.services.geocoding._cache", {})

    assert search_destinations("anything") == []


def test_returns_empty_list_for_blank_query():
    assert search_destinations("   ") == []


def test_caches_results_for_the_same_query(monkeypatch):
    calls = []

    def fake_get(url, params, headers, timeout):
        calls.append(params["q"])
        return _FakeResponse(200, NOMINATIM_BANGLADESH)

    monkeypatch.setattr("app.services.geocoding.httpx.get", fake_get)
    monkeypatch.setattr("app.services.geocoding._cache", {})

    search_destinations("bangladesh")
    search_destinations("bangladesh")

    assert len(calls) == 1


def test_sends_a_descriptive_user_agent(monkeypatch):
    captured = {}

    def fake_get(url, params, headers, timeout):
        captured["headers"] = headers
        return _FakeResponse(200, [])

    monkeypatch.setattr("app.services.geocoding.httpx.get", fake_get)
    monkeypatch.setattr("app.services.geocoding._cache", {})

    search_destinations("unique-query-for-this-test")
    assert "User-Agent" in captured["headers"]
    assert captured["headers"]["User-Agent"]


NOMINATIM_BBOX_RESULT = [
    {
        "place_id": 1,
        "display_name": "Bangladesh",
        "lat": "23.6850",
        "lon": "90.3563",
        "addresstype": "country",
        "boundingbox": ["20.3756", "26.6314", "88.0075", "92.6802"],
    }
]


def test_resolve_bbox_returns_south_north_west_east(monkeypatch):
    monkeypatch.setattr(
        "app.services.geocoding.httpx.get",
        lambda url, params, headers, timeout: _FakeResponse(200, NOMINATIM_BBOX_RESULT),
    )
    monkeypatch.setattr("app.services.geocoding._bbox_cache", {})

    bbox = resolve_bbox("bangladesh")

    assert bbox == (20.3756, 26.6314, 88.0075, 92.6802)


def test_resolve_bbox_returns_none_when_no_results(monkeypatch):
    monkeypatch.setattr(
        "app.services.geocoding.httpx.get",
        lambda url, params, headers, timeout: _FakeResponse(200, []),
    )
    monkeypatch.setattr("app.services.geocoding._bbox_cache", {})

    assert resolve_bbox("someplacethatdoesnotexist") is None


def test_resolve_bbox_returns_none_on_network_failure_never_raises(monkeypatch):
    def boom(url, params, headers, timeout):
        raise httpx.TimeoutException("timed out")

    monkeypatch.setattr("app.services.geocoding.httpx.get", boom)
    monkeypatch.setattr("app.services.geocoding._bbox_cache", {})

    assert resolve_bbox("anything") is None


def test_resolve_bbox_caches_results_for_the_same_query(monkeypatch):
    calls = []

    def fake_get(url, params, headers, timeout):
        calls.append(params["q"])
        return _FakeResponse(200, NOMINATIM_BBOX_RESULT)

    monkeypatch.setattr("app.services.geocoding.httpx.get", fake_get)
    monkeypatch.setattr("app.services.geocoding._bbox_cache", {})

    resolve_bbox("bangladesh")
    resolve_bbox("bangladesh")

    assert len(calls) == 1
