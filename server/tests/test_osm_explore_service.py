"""server/app/services/osm_explore.py: search_points_of_interest() finds real, tagged points of
interest (attractions/restaurants/hotels) for any destination via the free, keyless OpenStreetMap
Overpass API, scoped to a bounding box resolved via geocoding.resolve_bbox(). Like geocoding.py,
this never raises and never fabricates ratings/reviews/descriptions -- a failure just means the
Explore modal shows an empty state. Tests mock geocoding.resolve_bbox and httpx.post so no real
network call is made.
"""

import httpx
import pytest

from app.services import osm_explore
from app.services.osm_explore import search_points_of_interest


@pytest.fixture(autouse=True)
def _reset_explore_state(monkeypatch):
    monkeypatch.setattr(osm_explore, "_cache", {})
    monkeypatch.setattr(osm_explore, "_overpass_cooldown_until", 0.0)


class _FakeResponse:
    def __init__(self, status_code=200, json_data=None):
        self.status_code = status_code
        self._json_data = json_data if json_data is not None else {"elements": []}

    def json(self):
        return self._json_data

    def raise_for_status(self):
        if self.status_code != 200:
            raise httpx.HTTPStatusError("error", request=None, response=self)


OVERPASS_DHAKA_ATTRACTIONS = {
    "elements": [
        {
            "type": "node",
            "id": 111,
            "lat": 23.7189,
            "lon": 90.3883,
            "tags": {"name": "Lalbagh Fort", "historic": "fort"},
        },
        {
            "type": "way",
            "id": 222,
            "center": {"lat": 23.7272, "lon": 90.3987},
            "tags": {"name": "Ahsan Manzil", "tourism": "museum"},
        },
        {
            # No name tag -- must be skipped, never shown as a blank/fabricated entry.
            "type": "node",
            "id": 333,
            "lat": 23.7,
            "lon": 90.4,
            "tags": {"tourism": "attraction"},
        },
    ]
}


def test_maps_overpass_elements_to_poi_shape(monkeypatch):
    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    monkeypatch.setattr(
        "app.services.osm_explore.httpx.post",
        lambda url, data, headers, timeout: _FakeResponse(200, OVERPASS_DHAKA_ATTRACTIONS),
    )
    monkeypatch.setattr("app.services.osm_explore._cache", {})

    results = search_points_of_interest("Dhaka", "attractions", limit=20)

    assert results == [
        {
            "id": "osm-node-111",
            "name": "Lalbagh Fort",
            "category": "Historic Site",
            "description": "Tagged as historic=fort on OpenStreetMap.",
            "lat": 23.7189,
            "lng": 90.3883,
        },
        {
            "id": "osm-way-222",
            "name": "Ahsan Manzil",
            "category": "Museum",
            "description": "Tagged as tourism=museum on OpenStreetMap.",
            "lat": 23.7272,
            "lng": 90.3987,
        },
    ]


def test_returns_empty_list_when_destination_has_no_bbox(monkeypatch):
    monkeypatch.setattr("app.services.osm_explore.resolve_bbox", lambda destination: None)
    monkeypatch.setattr("app.services.osm_explore._cache", {})

    assert search_points_of_interest("nowhereatall", "attractions") == []


def test_returns_empty_list_on_network_failure_never_raises(monkeypatch):
    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )

    def boom(url, data, headers, timeout):
        raise httpx.TimeoutException("timed out")

    monkeypatch.setattr("app.services.osm_explore.httpx.post", boom)
    monkeypatch.setattr("app.services.osm_explore.httpx.get", lambda *a, **kw: _FakeResponse(503, []))
    monkeypatch.setattr("app.services.osm_explore._cache", {})
    monkeypatch.setattr("app.services.osm_explore._overpass_cooldown_until", 0.0)

    assert search_points_of_interest("Dhaka", "attractions") == []


def test_falls_back_to_the_next_mirror_after_a_transient_failure(monkeypatch):
    attempted_urls = []

    def flaky_post(url, data, headers, timeout):
        attempted_urls.append(url)
        if len(attempted_urls) == 1:
            raise httpx.TimeoutException("timed out")
        return _FakeResponse(200, OVERPASS_DHAKA_ATTRACTIONS)

    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    monkeypatch.setattr("app.services.osm_explore.httpx.post", flaky_post)
    monkeypatch.setattr("app.services.osm_explore._cache", {})
    monkeypatch.setattr("app.services.osm_explore._overpass_cooldown_until", 0.0)

    results = search_points_of_interest("Dhaka", "attractions")

    assert len(attempted_urls) == 2
    assert attempted_urls[0] != attempted_urls[1]
    assert len(results) == 2


def test_returns_empty_list_when_every_mirror_and_nominatim_fail(monkeypatch):
    attempted_urls = []

    def all_fail(url, data, headers, timeout):
        attempted_urls.append(url)
        raise httpx.TimeoutException("timed out")

    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    monkeypatch.setattr("app.services.osm_explore.httpx.post", all_fail)
    monkeypatch.setattr("app.services.osm_explore.httpx.get", lambda *a, **kw: _FakeResponse(503, []))
    monkeypatch.setattr("app.services.osm_explore._cache", {})
    monkeypatch.setattr("app.services.osm_explore._overpass_cooldown_until", 0.0)

    from app.services.osm_explore import _OVERPASS_URLS

    assert search_points_of_interest("Dhaka", "attractions") == []
    assert len(attempted_urls) == len(_OVERPASS_URLS)


def test_falls_back_to_nominatim_pois_when_overpass_mirrors_fail(monkeypatch):
    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (14.75, 15.80, 73.67, 74.33),
    )
    monkeypatch.setattr(
        "app.services.osm_explore.httpx.post",
        lambda *a, **kw: (_ for _ in ()).throw(httpx.TimeoutException("timed out")),
    )
    monkeypatch.setattr(
        "app.services.osm_explore.httpx.get",
        lambda url, params, headers, timeout: _FakeResponse(
            200,
            [
                {
                    "place_id": 101,
                    "osm_type": "node",
                    "osm_id": 555,
                    "name": "Goa Museum",
                    "display_name": "Goa Museum, Panaji, Goa, India",
                    "category": "tourism",
                    "type": "museum",
                    "lat": "15.4951",
                    "lon": "73.8315",
                }
            ],
        ),
    )
    monkeypatch.setattr("app.services.osm_explore._cache", {})
    monkeypatch.setattr("app.services.osm_explore._overpass_cooldown_until", 0.0)

    results = search_points_of_interest("Goa", "attractions", limit=5)

    assert results == [
        {
            "id": "osm-node-555",
            "name": "Goa Museum",
            "category": "Museum",
            "description": "Tagged as tourism=museum on OpenStreetMap.",
            "lat": 15.4951,
            "lng": 73.8315,
        }
    ]


def test_returns_empty_list_for_unknown_category(monkeypatch):
    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    assert search_points_of_interest("Dhaka", "not-a-real-category") == []


def test_caches_results_for_the_same_destination_and_category(monkeypatch):
    calls = []

    def fake_post(url, data, headers, timeout):
        calls.append(data)
        return _FakeResponse(200, OVERPASS_DHAKA_ATTRACTIONS)

    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    monkeypatch.setattr("app.services.osm_explore.httpx.post", fake_post)
    monkeypatch.setattr("app.services.osm_explore._cache", {})

    search_points_of_interest("Dhaka", "attractions")
    search_points_of_interest("Dhaka", "attractions")

    assert len(calls) == 1


def test_restaurants_category_maps_amenity_tag(monkeypatch):
    overpass_restaurants = {
        "elements": [
            {
                "type": "node",
                "id": 444,
                "lat": 23.75,
                "lon": 90.39,
                "tags": {"name": "Star Kabab", "amenity": "restaurant"},
            }
        ]
    }
    monkeypatch.setattr(
        "app.services.osm_explore.resolve_bbox",
        lambda destination: (23.6, 23.9, 90.3, 90.5),
    )
    monkeypatch.setattr(
        "app.services.osm_explore.httpx.post",
        lambda url, data, headers, timeout: _FakeResponse(200, overpass_restaurants),
    )
    monkeypatch.setattr("app.services.osm_explore._cache", {})

    results = search_points_of_interest("Dhaka", "restaurants")

    assert results == [
        {
            "id": "osm-node-444",
            "name": "Star Kabab",
            "category": "Restaurant",
            "description": "Tagged as amenity=restaurant on OpenStreetMap.",
            "lat": 23.75,
            "lng": 90.39,
        }
    ]
