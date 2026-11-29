import logging
import time
from typing import Any, Dict, List

import httpx

logger = logging.getLogger("geocoding")

_NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
_USER_AGENT = "TravelPlan/1.0 (destination search)"
_TIMEOUT_SECONDS = 5.0
_CACHE_TTL_SECONDS = 300.0
_CACHE_MAX_ENTRIES = 200

# query (lowercased) -> (cached_at, results). Keeps requests to Nominatim's free, keyless
# endpoint well within its usage policy for repeated/overlapping searches.
_cache: Dict[str, tuple[float, List[Dict[str, Any]]]] = {}

# query (lowercased) -> (cached_at, bbox). Separate from _cache since it stores a different
# shape (a single bounding box, not a results list).
_bbox_cache: Dict[str, tuple[float, tuple[float, float, float, float] | None]] = {}

_CITY_TYPES = {"city", "town", "village", "municipality", "hamlet", "suburb"}


def _destination_type(addresstype: str) -> str:
    if addresstype == "country":
        return "country"
    if addresstype in _CITY_TYPES:
        return "city"
    return "region"


def _map_result(raw: Dict[str, Any]) -> Dict[str, Any] | None:
    display_name = raw.get("display_name") or ""
    parts = [p.strip() for p in display_name.split(",") if p.strip()]
    if not parts:
        return None
    name = parts[0]
    addresstype = str(raw.get("addresstype") or "").lower()
    sub = ", ".join(parts[1:]) if len(parts) > 1 else "Country"
    try:
        lat = round(float(raw["lat"]), 6)
        lng = round(float(raw["lon"]), 6)
    except (KeyError, TypeError, ValueError):
        return None
    return {
        "id": f"nominatim-{raw.get('place_id', name)}",
        "name": name,
        "sub": sub,
        "type": _destination_type(addresstype),
        "lat": lat,
        "lng": lng,
    }


def search_destinations(query: str, limit: int = 8) -> List[Dict[str, Any]]:
    """Searches real-world places (cities, countries, regions) via Nominatim (OpenStreetMap).

    Never raises: a down/slow/erroring geocoder is low-stakes here (the "Plan new trip"
    search just shows fewer suggestions and falls back to typing a destination manually), so
    any failure is logged and swallowed, returning [].
    """
    term = query.strip()
    if not term:
        return []

    cache_key = term.lower()
    cached = _cache.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    try:
        response = httpx.get(
            _NOMINATIM_URL,
            params={"q": term, "format": "jsonv2", "addressdetails": 0, "limit": limit},
            headers={"User-Agent": _USER_AGENT, "Accept-Language": "en"},
            timeout=_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        raw_results = response.json()
    except Exception:
        logger.warning("Nominatim lookup failed for query (len=%d)", len(term))
        return []

    results = [m for r in raw_results if (m := _map_result(r)) is not None]

    if len(_cache) >= _CACHE_MAX_ENTRIES:
        _cache.clear()
    _cache[cache_key] = (time.monotonic(), results)

    return results


def resolve_bbox(query: str) -> tuple[float, float, float, float] | None:
    """Resolves a destination name to a (south, north, west, east) bounding box via Nominatim.

    Used to scope an Overpass POI search to the right area. Never raises: a down/slow/erroring
    geocoder just means the Explore search comes back empty, same failure philosophy as
    search_destinations().
    """
    term = query.strip()
    if not term:
        return None

    cache_key = term.lower()
    cached = _bbox_cache.get(cache_key)
    if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    try:
        response = httpx.get(
            _NOMINATIM_URL,
            params={"q": term, "format": "jsonv2", "addressdetails": 0, "limit": 1},
            headers={"User-Agent": _USER_AGENT, "Accept-Language": "en"},
            timeout=_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        raw_results = response.json()
    except Exception:
        logger.warning("Nominatim bbox lookup failed for query (len=%d)", len(term))
        return None

    bbox: tuple[float, float, float, float] | None = None
    if raw_results:
        raw_bbox = raw_results[0].get("boundingbox")
        if raw_bbox and len(raw_bbox) == 4:
            try:
                south, north, west, east = (float(v) for v in raw_bbox)
                bbox = (south, north, west, east)
            except (TypeError, ValueError):
                bbox = None

    if len(_bbox_cache) >= _CACHE_MAX_ENTRIES:
        _bbox_cache.clear()
    _bbox_cache[cache_key] = (time.monotonic(), bbox)

    return bbox
