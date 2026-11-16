from app.services.route_optimizer import haversine_distance, optimize_places_route

def test_haversine_distance():
    # Distance between Paris (48.8566, 2.3522) and London (51.5074, -0.1278) ~ 343 km
    dist = haversine_distance(48.8566, 2.3522, 51.5074, -0.1278)
    assert 340 <= dist <= 350

def test_haversine_same_point():
    assert haversine_distance(40.7128, -74.0060, 40.7128, -74.0060) == 0.0

def test_optimize_empty_places():
    result = optimize_places_route([])
    assert result["places"] == []
    assert result["total_distance_km"] == 0.0
    assert result["estimated_travel_minutes"] == 0

def test_optimize_single_place():
    places = [{"id": "p1", "name": "Eiffel Tower", "lat": 48.8584, "lng": 2.2945}]
    result = optimize_places_route(places)
    assert len(result["places"]) == 1
    assert result["total_distance_km"] == 0.0

def test_optimize_three_places():
    places = [
        {"id": "p1", "name": "Eiffel Tower", "lat": 48.8584, "lng": 2.2945},
        {"id": "p2", "name": "Notre-Dame", "lat": 48.8530, "lng": 2.3499},
        {"id": "p3", "name": "Arc de Triomphe", "lat": 48.8738, "lng": 2.2950},
    ]
    result = optimize_places_route(places)
    assert len(result["places"]) == 3
    assert result["total_distance_km"] > 0
    assert len(result["legs"]) == 2
    # Verify positions are set as floats 1.0, 2.0, 3.0
    assert result["places"][0]["position"] == 1.0
    assert result["places"][1]["position"] == 2.0
    assert result["places"][2]["position"] == 3.0
