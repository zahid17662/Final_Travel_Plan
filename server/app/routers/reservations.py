from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.rate_limit import reservation_parse_rate_limit
from app.core.security import generate_id
from app.db.session import get_db
from app.schemas.schemas import (
    ReservationCreate,
    ReservationParseRequest,
    ReservationParseResponse,
    ReservationResponse,
    ReservationUpdate,
)
from app.services.collaboration import collab_manager
from app.services.reservation_parser import ReservationParseError, parse_reservation_email

router = APIRouter(prefix="/trips/{trip_id}/reservations", tags=["Reservations"])

@router.post("/parse-email", response_model=ReservationParseResponse, dependencies=[Depends(reservation_parse_rate_limit)])
def parse_reservation_email_endpoint(
    trip_id: str,
    payload: ReservationParseRequest,
    user_context: dict = Depends(require_trip_role("editor")),
):
    try:
        result = parse_reservation_email(payload.email_text)
    except ReservationParseError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    return ReservationParseResponse(**result)

@router.get("", response_model=List[ReservationResponse])
def get_trip_reservations(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, trip_id, type, title, confirmation_no, starts_at, file_url, cost, notes, created_at
            FROM reservations
            WHERE trip_id = %s
            ORDER BY created_at DESC
            """,
            (trip_id,),
        )
        rows = cur.fetchall()

    return [
        ReservationResponse(
            id=r["id"],
            trip_id=r["trip_id"],
            type=r["type"],
            title=r["title"],
            confirmation_no=r["confirmation_no"],
            starts_at=r["starts_at"],
            file_url=r["file_url"],
            cost=float(r["cost"] or 0.0),
            notes=r["notes"],
            created_at=str(r["created_at"]) if r["created_at"] else None,
        )
        for r in rows
    ]


def _reservation_response(row) -> ReservationResponse:
    return ReservationResponse(
        id=row["id"],
        trip_id=row["trip_id"],
        type=row["type"],
        title=row["title"],
        confirmation_no=row["confirmation_no"],
        starts_at=row["starts_at"],
        file_url=row["file_url"],
        cost=float(row["cost"] or 0.0),
        notes=row["notes"],
        created_at=str(row["created_at"]) if row["created_at"] else None,
    )


@router.post("", response_model=ReservationResponse, status_code=status.HTTP_201_CREATED)
async def create_trip_reservation(
    trip_id: str,
    payload: ReservationCreate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    res_id = generate_id()
    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO reservations (id, trip_id, type, title, confirmation_no, starts_at, file_url, cost, notes)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, trip_id, type, title, confirmation_no, starts_at, file_url, cost, notes, created_at
            """,
            (
                res_id,
                trip_id,
                payload.type,
                payload.title.strip(),
                payload.confirmation_no,
                payload.starts_at,
                payload.file_url,
                payload.cost or 0.0,
                payload.notes,
            ),
        )
        row = cur.fetchone()
        db.commit()

    resp = _reservation_response(row)
    await collab_manager.broadcast(
        trip_id,
        {"type": "reservation_added", "reservation": resp.model_dump(), "actor": user_context.get("name", "Someone")},
    )
    return resp


@router.put("/{res_id}", response_model=ReservationResponse)
async def update_trip_reservation(
    trip_id: str,
    res_id: str,
    payload: ReservationUpdate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    updates = []
    params = []
    for field, val in payload.model_dump(exclude_unset=True).items():
        if val is not None:
            updates.append(f"{field} = %s")
            params.append(val)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    params.extend([res_id, trip_id])
    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE reservations
            SET {', '.join(updates)}
            WHERE id = %s AND trip_id = %s
            RETURNING id, trip_id, type, title, confirmation_no, starts_at, file_url, cost, notes, created_at
            """,
            tuple(params),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Reservation not found.")
        db.commit()

    resp = _reservation_response(row)
    await collab_manager.broadcast(
        trip_id,
        {"type": "reservation_updated", "reservation": resp.model_dump(), "actor": user_context.get("name", "Someone")},
    )
    return resp


@router.delete("/{res_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip_reservation(
    trip_id: str,
    res_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM reservations WHERE id = %s AND trip_id = %s", (res_id, trip_id))
        db.commit()

    await collab_manager.broadcast(
        trip_id,
        {"type": "reservation_deleted", "reservation_id": res_id, "actor": user_context.get("name", "Someone")},
    )
    return None
