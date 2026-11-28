from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.security import generate_id, get_current_user
from app.db.session import get_db
from app.schemas.schemas import (
    PlaceReorderPayload,
    RouteOptimizeResponse,
    TripPlaceCreate,
    TripPlaceResponse,
    TripPlaceUpdate,
)
from app.services.collaboration import collab_manager
from app.services.places_service import get_or_cache_place, search_cached_places
from app.services.route_optimizer import optimize_places_route

router = APIRouter(prefix="", tags=["Places & Itinerary Items"])

# ----------------- Global Places Search & Cache -----------------
@router.get("/places/search")
def search_places(
    q: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=50),
    db: psycopg.Connection = Depends(get_db),
):
    """Search cached places from Neon DB."""
    results = search_cached_places(db, q, limit=limit)
    return {"places": results}


# ----------------- Trip Places -----------------
@router.get("/trips/{trip_id}/places", response_model=List[TripPlaceResponse])
def get_trip_places(
    trip_id: str,
    day_id: Optional[str] = Query(None, description="Filter by day_id or 'unassigned'"),
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        if day_id == "unassigned":
            cur.execute(
                """
                SELECT id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
                FROM trip_places
                WHERE trip_id = %s AND day_id IS NULL
                ORDER BY position ASC
                """,
                (trip_id,),
            )
        elif day_id:
            cur.execute(
                """
                SELECT id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
                FROM trip_places
                WHERE trip_id = %s AND day_id = %s
                ORDER BY position ASC
                """,
                (trip_id, day_id),
            )
        else:
            cur.execute(
                """
                SELECT id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
                FROM trip_places
                WHERE trip_id = %s
                ORDER BY position ASC
                """,
                (trip_id,),
            )
        rows = cur.fetchall()

    return [
        TripPlaceResponse(
            id=r["id"],
            trip_id=r["trip_id"],
            place_id=r["place_id"],
            day_id=r["day_id"],
            name=r["name"],
            category=r["category"] or "Attraction",
            position=float(r["position"]),
            note=r["note"],
            time=r["time"],
            cost=float(r["cost"] or 0.0),
            lat=r["lat"],
            lng=r["lng"],
            address=r["address"],
        )
        for r in rows
    ]


@router.post("/trips/{trip_id}/places", response_model=TripPlaceResponse, status_code=status.HTTP_201_CREATED)
async def add_trip_place(
    trip_id: str,
    payload: TripPlaceCreate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    trip_place_id = generate_id()

    # 1. Cache the place in the master `places` table
    cached = get_or_cache_place(
        db,
        {
            "name": payload.name,
            "category": payload.category or "Attraction",
            "lat": payload.lat,
            "lng": payload.lng,
            "address": payload.address,
        },
    )

    # 2. Compute fractional position if not provided: max(position) + 1.0
    with db.cursor() as cur:
        if payload.position is None:
            if payload.day_id:
                cur.execute("SELECT MAX(position) AS mx FROM trip_places WHERE trip_id = %s AND day_id = %s", (trip_id, payload.day_id))
            else:
                cur.execute("SELECT MAX(position) AS mx FROM trip_places WHERE trip_id = %s AND day_id IS NULL", (trip_id,))
            max_row = cur.fetchone()
            position = float(max_row["mx"] or 0.0) + 1.0
        else:
            position = float(payload.position)

        cur.execute(
            """
            INSERT INTO trip_places (id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
            """,
            (
                trip_place_id,
                trip_id,
                cached["id"],
                payload.day_id,
                payload.name.strip(),
                payload.category or "Attraction",
                position,
                payload.note,
                payload.time,
                payload.cost or 0.0,
                payload.lat,
                payload.lng,
                payload.address,
            ),
        )
        inserted = cur.fetchone()

        # Update places_summary on trip
        cur.execute("SELECT COUNT(*) AS total FROM trip_places WHERE trip_id = %s", (trip_id,))
        count_row = cur.fetchone()
        tot = count_row["total"] if count_row else 1
        cur.execute("UPDATE trips SET places_summary = %s WHERE id = %s", (f"{tot} places", trip_id))
        db.commit()

    resp = TripPlaceResponse(
        id=inserted["id"],
        trip_id=inserted["trip_id"],
        place_id=inserted["place_id"],
        day_id=inserted["day_id"],
        name=inserted["name"],
        category=inserted["category"],
        position=float(inserted["position"]),
        note=inserted["note"],
        time=inserted["time"],
        cost=float(inserted["cost"] or 0.0),
        lat=inserted["lat"],
        lng=inserted["lng"],
        address=inserted["address"],
    )

    # Real-time WebSocket broadcast
    await collab_manager.broadcast(
        trip_id,
        {
            "type": "place_added",
            "place": resp.model_dump(),
            "actor": user_context.get("name", "Someone"),
        },
    )

    return resp


@router.put("/trips/{trip_id}/places/{place_id}", response_model=TripPlaceResponse)
async def update_trip_place(
    trip_id: str,
    place_id: str,
    payload: TripPlaceUpdate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    updates = []
    params = []

    for field, val in payload.model_dump(exclude_unset=True).items():
        if val is not None:
            updates.append(f"{field} = %s")
            params.append(val)
        elif field == "day_id" and val is None:
            # Allows moving a place back to unassigned 'Places to visit'!
            updates.append("day_id = NULL")

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    params.extend([place_id, trip_id])
    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE trip_places
            SET {', '.join(updates)}
            WHERE id = %s AND trip_id = %s
            RETURNING id, trip_id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
            """,
            tuple(params),
        )
        p = cur.fetchone()
        if not p:
            raise HTTPException(status_code=404, detail="Place not found in this trip.")
        db.commit()

    resp = TripPlaceResponse(
        id=p["id"],
        trip_id=p["trip_id"],
        place_id=p["place_id"],
        day_id=p["day_id"],
        name=p["name"],
        category=p["category"],
        position=float(p["position"]),
        note=p["note"],
        time=p["time"],
        cost=float(p["cost"] or 0.0),
        lat=p["lat"],
        lng=p["lng"],
        address=p["address"],
    )

    # Real-time WebSocket broadcast
    await collab_manager.broadcast(
        trip_id,
        {
            "type": "place_moved",
            "place": resp.model_dump(),
            "actor": user_context.get("name", "Someone"),
        },
    )

    return resp


@router.post("/trips/{trip_id}/places/reorder")
async def reorder_places(
    trip_id: str,
    payload: PlaceReorderPayload,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    """
    Fractional positions reordering: updates position and optional day_id for multiple places.
    """
    with db.cursor() as cur:
        for item in payload.items:
            if item.day_id is not None:
                cur.execute(
                    "UPDATE trip_places SET position = %s, day_id = %s WHERE id = %s AND trip_id = %s",
                    (item.position, item.day_id, item.id, trip_id),
                )
            else:
                cur.execute(
                    "UPDATE trip_places SET position = %s WHERE id = %s AND trip_id = %s",
                    (item.position, item.id, trip_id),
                )
        db.commit()

    await collab_manager.broadcast(
        trip_id,
        {
            "type": "places_reordered",
            "items": [it.model_dump() for it in payload.items],
            "actor": user_context.get("name", "Someone"),
        },
    )

    return {"status": "success", "updated_count": len(payload.items)}


@router.delete("/trips/{trip_id}/places/{place_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip_place(
    trip_id: str,
    place_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM trip_places WHERE id = %s AND trip_id = %s", (place_id, trip_id))
        cur.execute("SELECT COUNT(*) AS total FROM trip_places WHERE trip_id = %s", (trip_id,))
        count_row = cur.fetchone()
        tot = count_row["total"] if count_row else 0
        cur.execute("UPDATE trips SET places_summary = %s WHERE id = %s", (f"{tot} places", trip_id))
        db.commit()

    await collab_manager.broadcast(
        trip_id,
        {
            "type": "place_deleted",
            "place_id": place_id,
            "actor": user_context.get("name", "Someone"),
        },
    )
    return None


# ----------------- Smart Feature: Nearest-Neighbor Route Optimizer -----------------
@router.post("/trips/{trip_id}/days/{day_id}/optimize-route", response_model=RouteOptimizeResponse)
async def optimize_day_route(
    trip_id: str,
    day_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    """
    Nearest-neighbor algorithm over lat/lng for a day's places.
    Rearranges places in the optimal sequence and updates their fractional positions!
    """
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, place_id, day_id, name, category, position, note, time, cost, lat, lng, address
            FROM trip_places
            WHERE trip_id = %s AND day_id = %s
            ORDER BY position ASC
            """,
            (trip_id, day_id),
        )
        rows = cur.fetchall()

    if not rows:
        raise HTTPException(status_code=400, detail="No places found in this day to optimize.")

    # `cost` is NUMERIC in Postgres -> psycopg hands back Decimal, which the JSON response
    # below cannot serialize; normalize before it flows into optimize_places_route's output.
    places_dicts = [{**dict(r), "cost": float(r["cost"] or 0.0)} for r in rows]
    result = optimize_places_route(places_dicts)

    # Persist the newly optimized fractional positions
    with db.cursor() as cur:
        for p in result["places"]:
            cur.execute(
                "UPDATE trip_places SET position = %s WHERE id = %s AND trip_id = %s",
                (p["position"], p["id"], trip_id),
            )
        db.commit()

    await collab_manager.broadcast(
        trip_id,
        {
            "type": "route_optimized",
            "day_id": day_id,
            "optimized_places": result["places"],
            "total_distance_km": result["total_distance_km"],
            "estimated_travel_minutes": result["estimated_travel_minutes"],
            "actor": user_context.get("name", "Someone"),
        },
    )

    return RouteOptimizeResponse(
        places=result["places"],
        total_distance_km=result["total_distance_km"],
        estimated_travel_minutes=result["estimated_travel_minutes"],
        legs=result["legs"],
    )
