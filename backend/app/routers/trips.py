import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.security import generate_id, get_current_user
from app.db.session import get_db
from app.schemas.schemas import (
    TripCreate,
    TripMemberCreate,
    TripMemberResponse,
    TripResponse,
    TripUpdate,
)

router = APIRouter(prefix="/trips", tags=["Trips"])

@router.get("", response_model=List[TripResponse])
def get_user_trips(
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: psycopg.Connection = Depends(get_db),
):
    user_id = current_user["id"]
    offset = (page - 1) * limit

    with db.cursor() as cur:
        # Fetch trips owned by user OR where user is a member
        query = """
            SELECT DISTINCT t.id, t.owner_id, t.title, t.destination, t.dates_str, t.start_date, t.end_date,
                   t.places_summary, t.status, t.privacy, t.photo_url, t.cover_url, t.collaborators, t.created_at
            FROM trips t
            LEFT JOIN trip_members tm ON t.id = tm.trip_id
            WHERE t.owner_id = %s OR tm.user_id = %s
        """
        params = [user_id, user_id]

        if status_filter:
            query += " AND t.status = %s"
            params.append(status_filter)

        query += " ORDER BY t.created_at DESC LIMIT %s OFFSET %s"
        params.extend([limit, offset])

        cur.execute(query, tuple(params))
        trips = cur.fetchall()

        # Seed welcome trips if completely empty on first run
        if not trips and page == 1 and not status_filter:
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
            ]
            for st in seed_trips:
                tid = generate_id()
                cur.execute(
                    """
                    INSERT INTO trips (id, owner_id, title, destination, dates_str, places_summary, status, privacy, photo_url, cover_url, start_date, collaborators)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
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
                        st["photo_url"],
                        st["start_date"],
                        json.dumps(st["collaborators"]),
                    ),
                )
                # Add owner to trip_members
                cur.execute(
                    "INSERT INTO trip_members (id, trip_id, user_id, role) VALUES (%s, %s, %s, 'owner')",
                    (generate_id(), tid, user_id),
                )
            db.commit()

            cur.execute(query, tuple(params))
            trips = cur.fetchall()

    result = []
    for t in trips:
        collabs = t["collaborators"]
        if isinstance(collabs, str):
            try:
                collabs = json.loads(collabs)
            except Exception:
                collabs = []
        result.append(
            TripResponse(
                id=t["id"],
                owner_id=t["owner_id"],
                title=t["title"],
                destination=t["destination"],
                dates_str=t["dates_str"],
                start_date=t["start_date"],
                end_date=t["end_date"],
                places_summary=t["places_summary"] or "0 places",
                status=t["status"],
                privacy=t["privacy"],
                photo_url=t["photo_url"],
                cover_url=t.get("cover_url", t["photo_url"]),
                collaborators=collabs or [],
                created_at=str(t["created_at"]) if t["created_at"] else None,
            )
        )
    return result


@router.post("", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(
    payload: TripCreate,
    current_user: dict = Depends(get_current_user),
    db: psycopg.Connection = Depends(get_db),
):
    user_id = current_user["id"]
    trip_id = generate_id()
    collaborators = payload.collaborators or [current_user["name"]]
    photo = payload.photo_url or payload.cover_url or "photo-1507525428034-b723cf961d3e"

    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO trips (id, owner_id, title, destination, dates_str, start_date, end_date, places_summary, status, privacy, photo_url, cover_url, collaborators)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, owner_id, title, destination, dates_str, start_date, end_date, places_summary, status, privacy, photo_url, cover_url, collaborators, created_at
            """,
            (
                trip_id,
                user_id,
                payload.title.strip(),
                payload.destination.strip(),
                payload.dates_str,
                payload.start_date,
                payload.end_date,
                payload.places_summary or "0 places",
                payload.status or "upcoming",
                payload.privacy or "friends",
                photo,
                photo,
                json.dumps(collaborators),
            ),
        )
        t = cur.fetchone()

        # Add creator as owner member
        cur.execute(
            "INSERT INTO trip_members (id, trip_id, user_id, role) VALUES (%s, %s, %s, 'owner')",
            (generate_id(), trip_id, user_id),
        )
        db.commit()

    return TripResponse(
        id=t["id"],
        owner_id=t["owner_id"],
        title=t["title"],
        destination=t["destination"],
        dates_str=t["dates_str"],
        start_date=t["start_date"],
        end_date=t["end_date"],
        places_summary=t["places_summary"] or "0 places",
        status=t["status"],
        privacy=t["privacy"],
        photo_url=t["photo_url"],
        cover_url=t.get("cover_url", t["photo_url"]),
        collaborators=collaborators,
        created_at=str(t["created_at"]),
    )


@router.get("/{trip_id}", response_model=TripResponse)
def get_trip(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, owner_id, title, destination, dates_str, start_date, end_date, places_summary,
                   status, privacy, photo_url, cover_url, collaborators, created_at
            FROM trips
            WHERE id = %s
            """,
            (trip_id,),
        )
        t = cur.fetchone()
        if not t:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")

    collabs = t["collaborators"]
    if isinstance(collabs, str):
        try:
            collabs = json.loads(collabs)
        except Exception:
            collabs = []

    return TripResponse(
        id=t["id"],
        owner_id=t["owner_id"],
        title=t["title"],
        destination=t["destination"],
        dates_str=t["dates_str"],
        start_date=t["start_date"],
        end_date=t["end_date"],
        places_summary=t["places_summary"] or "0 places",
        status=t["status"],
        privacy=t["privacy"],
        photo_url=t["photo_url"],
        cover_url=t.get("cover_url", t["photo_url"]),
        collaborators=collabs or [],
        created_at=str(t["created_at"]) if t["created_at"] else None,
    )


@router.put("/{trip_id}", response_model=TripResponse)
def update_trip(
    trip_id: str,
    payload: TripUpdate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("privacy") is not None and user_context.get("trip_role") not in ("owner", "admin"):
        raise HTTPException(status_code=403, detail="Only the trip owner can change privacy.")

    updates = []
    params = []

    for field, val in changes.items():
        if field == "collaborators" and val is not None:
            updates.append("collaborators = %s")
            params.append(json.dumps(val))
        elif val is not None:
            updates.append(f"{field} = %s")
            params.append(val)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    updates.append("updated_at = CURRENT_TIMESTAMP")
    params.append(trip_id)

    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE trips
            SET {', '.join(updates)}
            WHERE id = %s
            RETURNING id, owner_id, title, destination, dates_str, start_date, end_date, places_summary, status, privacy, photo_url, cover_url, collaborators, created_at
            """,
            tuple(params),
        )
        t = cur.fetchone()
        db.commit()

    collabs = t["collaborators"]
    if isinstance(collabs, str):
        try:
            collabs = json.loads(collabs)
        except Exception:
            collabs = []

    return TripResponse(
        id=t["id"],
        owner_id=t["owner_id"],
        title=t["title"],
        destination=t["destination"],
        dates_str=t["dates_str"],
        start_date=t["start_date"],
        end_date=t["end_date"],
        places_summary=t["places_summary"] or "0 places",
        status=t["status"],
        privacy=t["privacy"],
        photo_url=t["photo_url"],
        cover_url=t.get("cover_url", t["photo_url"]),
        collaborators=collabs or [],
        created_at=str(t["created_at"]) if t["created_at"] else None,
    )


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("owner")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM trips WHERE id = %s", (trip_id,))
        db.commit()
    return None


# ----------------- Collaborators / Members -----------------
@router.get("/{trip_id}/members", response_model=List[TripMemberResponse])
def get_trip_members(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT tm.id, tm.trip_id, tm.user_id, tm.role, tm.created_at, u.name, u.email
            FROM trip_members tm
            JOIN users u ON tm.user_id = u.id
            WHERE tm.trip_id = %s
            ORDER BY tm.created_at ASC
            """,
            (trip_id,),
        )
        rows = cur.fetchall()

    return [
        TripMemberResponse(
            id=r["id"],
            trip_id=r["trip_id"],
            user_id=r["user_id"],
            name=r["name"],
            email=r["email"],
            role=r["role"],
            created_at=str(r["created_at"]) if r["created_at"] else None,
        )
        for r in rows
    ]


@router.post("/{trip_id}/members", response_model=TripMemberResponse)
def add_trip_member(
    trip_id: str,
    payload: TripMemberCreate,
    user_context: dict = Depends(require_trip_role("owner")),
    db: psycopg.Connection = Depends(get_db),
):
    identifier = payload.email_or_handle.strip().lower()
    with db.cursor() as cur:
        # Find user by email or handle
        cur.execute(
            "SELECT id, name, email FROM users WHERE LOWER(email) = %s OR LOWER(handle) = %s",
            (identifier, identifier if identifier.startswith("@") else f"@{identifier}"),
        )
        target_user = cur.fetchone()
        if not target_user:
            raise HTTPException(status_code=404, detail="User not found with provided email or handle.")

        member_id = generate_id()
        cur.execute(
            """
            INSERT INTO trip_members (id, trip_id, user_id, role)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (trip_id, user_id) DO UPDATE SET role = EXCLUDED.role
            RETURNING id, trip_id, user_id, role, created_at
            """,
            (member_id, trip_id, target_user["id"], payload.role),
        )
        saved = cur.fetchone()

        # Update collaborators list in trips table
        cur.execute("SELECT collaborators FROM trips WHERE id = %s", (trip_id,))
        t_row = cur.fetchone()
        collabs = t_row["collaborators"] if t_row else []
        if isinstance(collabs, str):
            try: collabs = json.loads(collabs)
            except Exception: collabs = []
        if target_user["name"] not in collabs:
            collabs.append(target_user["name"])
            cur.execute("UPDATE trips SET collaborators = %s WHERE id = %s", (json.dumps(collabs), trip_id))

        db.commit()

    return TripMemberResponse(
        id=saved["id"],
        trip_id=saved["trip_id"],
        user_id=target_user["id"],
        name=target_user["name"],
        email=target_user["email"],
        role=saved["role"],
        created_at=str(saved["created_at"]),
    )


@router.delete("/{trip_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_trip_member(
    trip_id: str,
    user_id: str,
    user_context: dict = Depends(require_trip_role("owner")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM trip_members WHERE trip_id = %s AND user_id = %s", (trip_id, user_id))
        db.commit()
    return None
