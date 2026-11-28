import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.security import generate_id, get_current_user
from app.db.session import get_db
from app.schemas.schemas import (
    BudgetItemCreate,
    ChecklistItemCreate,
    ItineraryDayCreate,
    ItineraryItemCreate,
    TripCreate,
    TripResponse,
    TripUpdate,
)

router = APIRouter(prefix="/api", tags=["Trips & Itinerary"])

@router.get("/trips", response_model=List[TripResponse])
def get_user_trips(current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    user_id = current_user["id"]
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators, created_at
            FROM trips
            WHERE owner_id = %s
            ORDER BY created_at DESC
            """,
            (user_id,),
        )
        trips = cur.fetchall()

        # If user has no trips yet, seed default welcome trips
        if not trips:
            seed_trips = [
                {
                    "title": "Trip to London",
                    "destination": "London, United Kingdom",
                    "dates_str": "Nov 2 – 7",
                    "start_date": "2026-11-02",
                    "places_summary": "4 places",
                    "photo_url": "photo-1549483249-f0b359d1e289",
                    "status": "upcoming",
                    "collaborators": [current_user["name"], "Jon", "Ana", "Theo"],
                },
                {
                    "title": "Kyoto in Spring",
                    "destination": "Kyoto, Japan",
                    "dates_str": "Mar 28 – Apr 4",
                    "start_date": "2027-03-28",
                    "places_summary": "9 places",
                    "photo_url": "photo-1493976040374-85c8e12f0c0e",
                    "status": "upcoming",
                    "collaborators": [current_user["name"], "Aiko"],
                },
                {
                    "title": "Paris Weekend",
                    "destination": "Paris, France",
                    "dates_str": "Sep 26 – 30",
                    "start_date": "2026-09-26",
                    "places_summary": "13 places",
                    "photo_url": "photo-1585944285854-d06c019aaca3",
                    "status": "past",
                    "collaborators": [current_user["name"]],
                },
            ]
            for st in seed_trips:
                tid = generate_id()
                cur.execute(
                    """
                    INSERT INTO trips (id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        tid,
                        user_id,
                        st["title"],
                        st["destination"],
                        st["dates_str"],
                        st["places_summary"],
                        st["status"],
                        "friends",
                        st["photo_url"],
                        st["start_date"],
                        json.dumps(st["collaborators"]),
                    ),
                )
            cur.execute(
                """
                SELECT id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators, created_at
                FROM trips
                WHERE owner_id = %s
                ORDER BY created_at DESC
                """,
                (user_id,),
            )
            trips = cur.fetchall()

    result = []
    for t in trips:
        t_dict = dict(t)
        if isinstance(t_dict["collaborators"], str):
            t_dict["collaborators"] = json.loads(t_dict["collaborators"])
        result.append(TripResponse(**t_dict))
    return result


@router.post("/trips", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(payload: TripCreate, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    user_id = current_user["id"]
    trip_id = generate_id()
    collaborators = payload.collaborators or [current_user["name"]]

    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO trips (id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators, created_at
            """,
            (
                trip_id,
                user_id,
                payload.title,
                payload.destination,
                payload.dates_str,
                payload.places_summary or "0 places",
                payload.status or "upcoming",
                payload.privacy or "friends",
                payload.photo_url or "photo-1507525428034-b723cf961d3e",
                payload.start_date,
                json.dumps(collaborators),
            ),
        )
        trip = cur.fetchone()

        # Seed initial Day 1
        day_id = generate_id()
        cur.execute(
            """
            INSERT INTO itinerary_days (id, trip_id, day_number, title, notes)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (day_id, trip_id, 1, "Day 1 - Arrival & Exploring", "Welcome to your trip!"),
        )

    t_dict = dict(trip)
    if isinstance(t_dict["collaborators"], str):
        t_dict["collaborators"] = json.loads(t_dict["collaborators"])
    return TripResponse(**t_dict)


@router.get("/trips/{trip_id}")
def get_trip_detail(trip_id: str, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute("SELECT * FROM trips WHERE id = %s", (trip_id,))
        trip = cur.fetchone()
        if not trip:
            raise HTTPException(status_code=404, detail="Trip not found.")

        # Get days
        cur.execute("SELECT * FROM itinerary_days WHERE trip_id = %s ORDER BY day_number ASC", (trip_id,))
        days = cur.fetchall()

        # Get all items
        day_ids = [d["id"] for d in days]
        items_by_day = {}
        if day_ids:
            cur.execute(
                "SELECT * FROM itinerary_items WHERE day_id = ANY(%s) ORDER BY order_index ASC",
                (day_ids,),
            )
            for it in cur.fetchall():
                items_by_day.setdefault(it["day_id"], []).append(dict(it))

        # Get budget
        cur.execute("SELECT * FROM budget_items WHERE trip_id = %s ORDER BY created_at DESC", (trip_id,))
        budget = [dict(b) for b in cur.fetchall()]

        # Get checklist
        cur.execute("SELECT * FROM checklist_items WHERE trip_id = %s", (trip_id,))
        checklist = [dict(c) for c in cur.fetchall()]

    trip_dict = dict(trip)
    if isinstance(trip_dict["collaborators"], str):
        trip_dict["collaborators"] = json.loads(trip_dict["collaborators"])

    days_list = []
    for d in days:
        d_dict = dict(d)
        d_dict["items"] = items_by_day.get(d["id"], [])
        days_list.append(d_dict)

    trip_dict["days"] = days_list
    trip_dict["budget"] = budget
    trip_dict["checklist"] = checklist
    return trip_dict


@router.patch("/trips/{trip_id}", response_model=TripResponse)
def update_trip(
    trip_id: str,
    payload: TripUpdate,
    current_user: dict = Depends(get_current_user),
    db: psycopg.Connection = Depends(get_db),
):
    updates = []
    params = []
    if payload.title is not None:
        updates.append("title = %s")
        params.append(payload.title)
    if payload.destination is not None:
        updates.append("destination = %s")
        params.append(payload.destination)
    if payload.dates_str is not None:
        updates.append("dates_str = %s")
        params.append(payload.dates_str)
    if payload.start_date is not None:
        updates.append("start_date = %s")
        params.append(payload.start_date)
    if payload.places_summary is not None:
        updates.append("places_summary = %s")
        params.append(payload.places_summary)
    if payload.status is not None:
        updates.append("status = %s")
        params.append(payload.status)
    if payload.privacy is not None:
        updates.append("privacy = %s")
        params.append(payload.privacy)
    if payload.photo_url is not None:
        updates.append("photo_url = %s")
        params.append(payload.photo_url)
    if payload.collaborators is not None:
        updates.append("collaborators = %s")
        params.append(json.dumps(payload.collaborators))

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    params.extend([trip_id, current_user["id"]])
    with db.cursor() as cur:
        query = f"""
            UPDATE trips
            SET {', '.join(updates)}
            WHERE id = %s AND owner_id = %s
            RETURNING id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, start_date, collaborators, created_at
        """
        cur.execute(query, tuple(params))
        trip = cur.fetchone()
        if not trip:
            raise HTTPException(status_code=404, detail="Trip not found or unauthorized.")

    t_dict = dict(trip)
    if isinstance(t_dict["collaborators"], str):
        t_dict["collaborators"] = json.loads(t_dict["collaborators"])
    return TripResponse(**t_dict)


@router.delete("/trips/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(trip_id: str, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute("DELETE FROM trips WHERE id = %s AND owner_id = %s", (trip_id, current_user["id"]))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Trip not found or unauthorized.")
    return None


@router.post("/trips/{trip_id}/days", status_code=status.HTTP_201_CREATED)
def add_itinerary_day(trip_id: str, payload: ItineraryDayCreate, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    day_id = generate_id()
    with db.cursor() as cur:
        cur.execute("SELECT id FROM trips WHERE id = %s AND owner_id = %s", (trip_id, current_user["id"]))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Trip not found.")
        cur.execute(
            """
            INSERT INTO itinerary_days (id, trip_id, day_number, date_str, title, notes)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, trip_id, day_number, date_str, title, notes
            """,
            (day_id, trip_id, payload.day_number, payload.date_str, payload.title or f"Day {payload.day_number}", payload.notes or ""),
        )
        day = cur.fetchone()
    return dict(day)


@router.post("/trips/{trip_id}/days/{day_id}/items", status_code=status.HTTP_201_CREATED)
def add_itinerary_item(trip_id: str, day_id: str, payload: ItineraryItemCreate, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    item_id = generate_id()
    with db.cursor() as cur:
        cur.execute("SELECT id FROM trips WHERE id = %s AND owner_id = %s", (trip_id, current_user["id"]))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Trip not found.")
        cur.execute(
            """
            INSERT INTO itinerary_items (id, day_id, name, category, kind, start_time, end_time, cost, address, notes, lat, lng, order_index)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                item_id,
                day_id,
                payload.name,
                payload.category or "Attraction",
                payload.kind or "attraction",
                payload.start_time,
                payload.end_time,
                payload.cost or 0.0,
                payload.address,
                payload.notes,
                payload.lat,
                payload.lng,
                payload.order_index or 0,
            ),
        )
        item = cur.fetchone()
    return dict(item)


@router.delete("/trips/{trip_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_itinerary_item(trip_id: str, item_id: str, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute(
            """
            DELETE FROM itinerary_items
            WHERE id = %s AND day_id IN (SELECT id FROM itinerary_days WHERE trip_id = %s AND trip_id IN (SELECT id FROM trips WHERE owner_id = %s))
            """,
            (item_id, trip_id, current_user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Item not found or unauthorized.")
    return None


@router.post("/trips/{trip_id}/budget", status_code=status.HTTP_201_CREATED)
def add_budget_item(trip_id: str, payload: BudgetItemCreate, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    budget_id = generate_id()
    with db.cursor() as cur:
        cur.execute("SELECT id FROM trips WHERE id = %s AND owner_id = %s", (trip_id, current_user["id"]))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Trip not found.")
        cur.execute(
            """
            INSERT INTO budget_items (id, trip_id, category, amount, currency, description, paid_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (budget_id, trip_id, payload.category, payload.amount, payload.currency or "USD", payload.description, payload.paid_by or current_user["name"]),
        )
        item = cur.fetchone()
    return dict(item)


@router.delete("/trips/{trip_id}/budget/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget_item(trip_id: str, budget_id: str, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute(
            """
            DELETE FROM budget_items
            WHERE id = %s AND trip_id = %s AND trip_id IN (SELECT id FROM trips WHERE owner_id = %s)
            """,
            (budget_id, trip_id, current_user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Budget item not found or unauthorized.")
    return None


@router.post("/trips/{trip_id}/checklist", status_code=status.HTTP_201_CREATED)
def add_checklist_item(trip_id: str, payload: ChecklistItemCreate, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    checklist_id = generate_id()
    with db.cursor() as cur:
        cur.execute("SELECT id FROM trips WHERE id = %s AND owner_id = %s", (trip_id, current_user["id"]))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Trip not found.")
        cur.execute(
            """
            INSERT INTO checklist_items (id, trip_id, title, is_completed, assigned_to)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING *
            """,
            (checklist_id, trip_id, payload.title, payload.is_completed or False, payload.assigned_to or current_user["name"]),
        )
        item = cur.fetchone()
    return dict(item)


@router.patch("/trips/{trip_id}/checklist/{item_id}")
def update_checklist_item(trip_id: str, item_id: str, is_completed: bool, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute(
            """
            UPDATE checklist_items
            SET is_completed = %s
            WHERE id = %s AND trip_id = %s AND trip_id IN (SELECT id FROM trips WHERE owner_id = %s)
            RETURNING *
            """,
            (is_completed, item_id, trip_id, current_user["id"]),
        )
        item = cur.fetchone()
        if not item:
            raise HTTPException(status_code=404, detail="Checklist item not found or unauthorized.")
    return dict(item)


@router.delete("/trips/{trip_id}/checklist/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_checklist_item(trip_id: str, item_id: str, current_user: dict = Depends(get_current_user), db: psycopg.Connection = Depends(get_db)):
    with db.cursor() as cur:
        cur.execute(
            """
            DELETE FROM checklist_items
            WHERE id = %s AND trip_id = %s AND trip_id IN (SELECT id FROM trips WHERE owner_id = %s)
            """,
            (item_id, trip_id, current_user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Checklist item not found or unauthorized.")
    return None


