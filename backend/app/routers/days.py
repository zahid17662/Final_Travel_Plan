from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.security import generate_id
from app.db.session import get_db
from app.schemas.schemas import DayCreate, DayResponse, DayUpdate

router = APIRouter(prefix="/trips/{trip_id}/days", tags=["Days & Itinerary"])

@router.get("", response_model=List[DayResponse])
def get_trip_days(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, trip_id, day_number, date, title, notes
            FROM days
            WHERE trip_id = %s
            ORDER BY day_number ASC
            """,
            (trip_id,),
        )
        days = cur.fetchall()

    return [DayResponse(**d) for d in days]


@router.post("", response_model=DayResponse, status_code=status.HTTP_201_CREATED)
def create_trip_day(
    trip_id: str,
    payload: DayCreate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    day_id = generate_id()
    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO days (id, trip_id, day_number, date, title, notes)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (trip_id, day_number) DO UPDATE
            SET date = EXCLUDED.date, title = EXCLUDED.title, notes = EXCLUDED.notes
            RETURNING id, trip_id, day_number, date, title, notes
            """,
            (day_id, trip_id, payload.day_number, payload.date, payload.title, payload.notes),
        )
        d = cur.fetchone()
        db.commit()

    return DayResponse(**d)


@router.put("/{day_id}", response_model=DayResponse)
def update_trip_day(
    trip_id: str,
    day_id: str,
    payload: DayUpdate,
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

    params.extend([day_id, trip_id])
    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE days
            SET {', '.join(updates)}
            WHERE id = %s AND trip_id = %s
            RETURNING id, trip_id, day_number, date, title, notes
            """,
            tuple(params),
        )
        d = cur.fetchone()
        if not d:
            raise HTTPException(status_code=404, detail="Day not found.")
        db.commit()

    return DayResponse(**d)


@router.delete("/{day_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip_day(
    trip_id: str,
    day_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM days WHERE id = %s AND trip_id = %s", (day_id, trip_id))
        db.commit()
    return None
