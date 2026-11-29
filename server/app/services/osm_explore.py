from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
import logging
import time
from typing import Any, Dict, List

import httpx

from app.services.geocoding import resolve_bbox

logger = logging.getLogger("osm_explore")

# Independent free, keyless Overpass mirrors, tried in order. The main instance
# (overpass-api.de) is the official one but is a single shared pool that's frequently at
# capacity; falling through to other community mirrors keeps a single overloaded instance from
# making every search fail.
_OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
_NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
_USER_AGENT = "TravelPlan/1.0 (explore search)"
_TIMEOUT_SECONDS = httpx.Timeout(2.5, connect=1.2)
_OVERPASS_TOTAL_DEADLINE_SECONDS = 3.5
_NOMINATIM_TIMEOUT_SECONDS = 4.5
_OVERPASS_COOLDOWN_SECONDS = 300.0
_CACHE_TTL_SECONDS = 3600.0
_CACHE_MAX_ENTRIES = 200

# (destination_lower, category) -> (cached_at, results).
_cache: Dict[tuple[str, str], tuple[float, List[Dict[str, Any]]]] = {}
# When every Overpass mirror fails, skip Overpass briefly so subsequent modal opens respond fast
# via Nominatim OSM tag search instead of burning 10+ seconds per request on dead mirrors.
_overpass_cooldown_until: float = 0.0

# category -> list of (tag_key, overpass_regex_value) selectors ORed together in the query.
_CATEGORY_TAGS: Dict[str, List[tuple[str, str]]] = {
    "attractions": [
        ("tourism", "attraction|museum|viewpoint|gallery|zoo|theme_park|artwork"),
        ("historic", ".*"),
    ],
    "restaurants": [
        ("amenity", "restaurant|cafe|fast_food|pub|bar"),
    ],
    "hotels": [
        ("tourism", "hotel|guest_house|hostel|apartment"),
    ],
}

# Fallback OpenStreetMap bracket queries on Nominatim when Overpass mirrors are unreachable.
_NOMINATIM_TAG_QUERIES: Dict[str, List[str]] = {
    "attractions": ["[tourism=attraction]", "[tourism=museum]"],
    "restaurants": ["[amenity=restaurant]", "[amenity=cafe]"],
    "hotels": ["[tourism=hotel]", "[tourism=guest_house]"],
}

_CATEGORY_LABELS = {
    "attraction": "Attraction",
    "museum": "Museum",
    "viewpoint": "Viewpoint",
    "gallery": "Gallery",
    "zoo": "Zoo",
    "theme_park": "Theme Park",
    "artwork": "Artwork",
    "restaurant": "Restaurant",
    "cafe": "Cafe",
    "fast_food": "Fast Food",
    "pub": "Pub",
    "bar": "Bar",
    "hotel": "Hotel",
    "guest_house": "Guest House",
    "hostel": "Hostel",
    "apartment": "Apartment",
}


def _build_query(bbox: tuple[float, float, float, float], selectors: List[tuple[str, str]], limit: int) -> str:
    south, north, west, east = bbox
    bbox_str = f"{south},{west},{north},{east}"
    clauses = "\n  ".join(
        f'node["{key}"~"{value}"]({bbox_str});\n  way["{key}"~"{value}"]({bbox_str});'
        for key, value in selectors
    )
    return f"[out:json][timeout:15];\n(\n  {clauses}\n);\nout center {limit};"


def _tag_label(key: str, value: str) -> str:
    if key == "historic":
        return "Historic Site"
    return _CATEGORY_LABELS.get(value, value.replace("_", " ").title())


def _map_element(element: Dict[str, Any], selectors: List[tuple[str, str]]) -> Dict[str, Any] | None:
    tags = element.get("tags") or {}
    name = tags.get("name")
    if not name:
        return None

    if "lat" in element and "lon" in element:
        lat, lng = element["lat"], element["lon"]
    else:
        center = element.get("center") or {}
        lat, lng = center.get("lat"), center.get("lon")
    if lat is None or lng is None:
        return None

    matched_key = matched_value = None
    for key, _ in selectors:
        if key in tags:
            matched_key, matched_value = key, tags[key]
            break
    if matched_key is None:
        return None

    return {
        "id": f"osm-{element.get('type')}-{element.get('id')}",
        "name": name,
        "category": _tag_label(matched_key, matched_value),
        "description": f"Tagged as {matched_key}={matched_value} on OpenStreetMap.",
        "lat": lat,
        "lng": lng,
    }


def _map_nominatim_element(raw: Dict[str, Any]) -> Dict[str, Any] | None:
    name = str(raw.get("name") or "").strip()
    if not name:
        display_name = str(raw.get("display_name") or "")
        name = display_name.split(",")[0].strip()
    if not name or name.isdigit():
        return None

    try:
        lat = round(float(raw["lat"]), 6)
        lng = round(float(raw["lon"]), 6)
    except (KeyError, TypeError, ValueError):
        return None

    cat_key = str(raw.get("category") or "tourism").strip()
    cat_val = str(raw.get("type") or "attraction").strip()
    return {
        "id": f"osm-{raw.get('osm_type', 'node')}-{raw.get('osm_id', raw.get('place_id', name))}",
        "name": name,
        "category": _tag_label(cat_key, cat_val),
        "description": f"Tagged as {cat_key}={cat_val} on OpenStreetMap.",
        "lat": lat,
        "lng": lng,
    }


def _search_nominatim_pois(
    bbox: tuple[float, float, float, float],
    category: str,
    limit: int,
) -> List[Dict[str, Any]]:
    """Fallback OpenStreetMap POI search via Nominatim special tag phrases."""
    tag_queries = _NOMINATIM_TAG_QUERIES.get(category) or []
    if not tag_queries:
        return []

    south, north, west, east = bbox
    viewbox = f"{west},{north},{east},{south}"
    results: List[Dict[str, Any]] = []
    seen_names: set[str] = set()

    for tag_query in tag_queries:
        if len(results) >= min(limit, 8):
            break
        try:
            response = httpx.get(
                _NOMINATIM_URL,
                params={
                    "q": tag_query,
                    "format": "jsonv2",
                    "limit": min(limit, 15),
                    "viewbox": viewbox,
                    "bounded": 1,
                },
                headers={"User-Agent": _USER_AGENT, "Accept-Language": "en"},
                timeout=_NOMINATIM_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            rows = response.json()
        except Exception:
            continue

        if not isinstance(rows, list):
            continue

        for row in rows:
            mapped = _map_nominatim_element(row)
            if not mapped:
                continue
            norm = mapped["name"].lower()
            if norm in seen_names:
                continue
            seen_names.add(norm)
            results.append(mapped)
            if len(results) >= limit:
                break

    return results[:limit]


def _fetch_overpass_elements(query: str) -> List[Any] | None:
    for url in _OVERPASS_URLS:
        try:
            response = httpx.post(
                url,
                data={"data": query},
                headers={"User-Agent": _USER_AGENT},
                timeout=_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            return response.json().get("elements", [])
        except Exception:
            continue
    return None


def search_points_of_interest(destination: str, category: str, limit: int = 20) -> List[Dict[str, Any]]:
    """Searches real, tagged points of interest near a destination via OpenStreetMap.

    Tries Overpass mirrors first (bounded by a strict wall-clock deadline); if mirrors fail
    or time out, falls back to Nominatim OSM bracket tag queries within the resolved bounding
    box. Never raises and never fabricates ratings/reviews/descriptions.
    """
    global _overpass_cooldown_until

    selectors = _CATEGORY_TAGS.get(category)
    if not selectors:
        return []

    term = destination.strip()
    if term.lower().startswith("trip to "):
        term = term[8:].strip()
    if not term:
        return []

    cache_key = (term.lower(), category)
    cached = _cache.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    bbox = resolve_bbox(term)
    if bbox is None:
        return []

    results: List[Dict[str, Any]] = []
    now = time.monotonic()

    if now >= _overpass_cooldown_until:
        query = _build_query(bbox, selectors, limit)
        raw_elements: List[Any] | None = None
        executor = ThreadPoolExecutor(max_workers=1)
        future = executor.submit(_fetch_overpass_elements, query)
        try:
            raw_elements = future.result(timeout=_OVERPASS_TOTAL_DEADLINE_SECONDS)
        except FuturesTimeoutError:
            raw_elements = None
        finally:
            executor.shutdown(wait=False, cancel_futures=True)

        if raw_elements is not None:
            results = [m for e in raw_elements if (m := _map_element(e, selectors)) is not None][:limit]
        else:
            _overpass_cooldown_until = time.monotonic() + _OVERPASS_COOLDOWN_SECONDS
            logger.warning("Overpass lookup failed for destination (len=%d), category=%s", len(term), category)

    if not results:
        results = _search_nominatim_pois(bbox, category, limit)

    if results:
        if len(_cache) >= _CACHE_MAX_ENTRIES:
            _cache.clear()
        _cache[cache_key] = (time.monotonic(), results)

    return results
