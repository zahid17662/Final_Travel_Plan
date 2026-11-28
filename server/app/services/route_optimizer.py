import math
from typing import Dict, List, Optional, Tuple

def haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate the great circle distance between two points on the earth in km."""
    R = 6371.0  # Earth radius in kilometers
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2.0) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


def optimize_places_route(places: List[Dict]) -> Dict:
    """
    Nearest-Neighbor TSP heuristic for a single day's itinerary places.
    Takes a list of place dicts containing: 'id', 'name', 'lat', 'lng'.
    Returns optimized order, total distance in km, estimated travel time, and legs.
    """
    if not places:
        return {
            "places": [],
            "total_distance_km": 0.0,
            "estimated_travel_minutes": 0,
            "legs": [],
        }

    # Filter places that have coordinates
    valid_places = [p for p in places if p.get("lat") is not None and p.get("lng") is not None]
    unpositioned = [p for p in places if p.get("lat") is None or p.get("lng") is None]

    if not valid_places:
        return {
            "places": places,
            "total_distance_km": 0.0,
            "estimated_travel_minutes": 0,
            "legs": [],
        }

    # Nearest-neighbor algorithm
    ordered = [valid_places[0]]
    unvisited = valid_places[1:]
    legs = []
    total_km = 0.0

    while unvisited:
        current = ordered[-1]
        c_lat, c_lng = float(current["lat"]), float(current["lng"])
        
        nearest_idx = 0
        min_dist = float("inf")
        for i, cand in enumerate(unvisited):
            d = haversine_distance(c_lat, c_lng, float(cand["lat"]), float(cand["lng"]))
            if d < min_dist:
                min_dist = d
                nearest_idx = i

        next_place = unvisited.pop(nearest_idx)
        # Average urban speed ~ 30 km/h + 5 min buffer per stop
        minutes = max(3, round((min_dist / 30.0) * 60) + 2)
        legs.append({
            "from_id": current["id"],
            "from_name": current.get("name", "Unknown"),
            "to_id": next_place["id"],
            "to_name": next_place.get("name", "Unknown"),
            "distance_km": round(min_dist, 2),
            "duration_minutes": minutes,
        })
        total_km += min_dist
        ordered.append(next_place)

    # Append any unpositioned items at the end with fractional position
    final_places = ordered + unpositioned
    for i, p in enumerate(final_places):
        p["position"] = float(i + 1)

    est_minutes = sum(l["duration_minutes"] for l in legs)

    return {
        "places": final_places,
        "total_distance_km": round(total_km, 2),
        "estimated_travel_minutes": est_minutes,
        "legs": legs,
    }
