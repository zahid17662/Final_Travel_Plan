from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.dependencies import require_trip_role
from app.core.security import generate_id
from app.db.session import get_db
from app.schemas.schemas import ChecklistItemCreate, ChecklistItemResponse, ChecklistItemUpdate
from app.services.collaboration import collab_manager

router = APIRouter(prefix="/trips/{trip_id}/checklists", tags=["Checklists"])

@router.get("", response_model=List[ChecklistItemResponse])
def get_trip_checklist_items(
    trip_id: str,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, trip_id, text, "group", done, assigned_to
            FROM checklist_items
            WHERE trip_id = %s
            ORDER BY id ASC
            """,
            (trip_id,),
        )
        rows = cur.fetchall()

    return [
        ChecklistItemResponse(
            id=r["id"],
            trip_id=r["trip_id"],
            text=r["text"],
            group=r["group"] or "General",
            done=bool(r["done"]),
            assigned_to=r["assigned_to"],
        )
        for r in rows
    ]


def _checklist_response(row) -> ChecklistItemResponse:
    return ChecklistItemResponse(
        id=row["id"],
        trip_id=row["trip_id"],
        text=row["text"],
        group=row["group"] or "General",
        done=bool(row["done"]),
        assigned_to=row["assigned_to"],
    )


@router.post("", response_model=ChecklistItemResponse, status_code=status.HTTP_201_CREATED)
async def create_trip_checklist_item(
    trip_id: str,
    payload: ChecklistItemCreate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    item_id = generate_id()
    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO checklist_items (id, trip_id, text, "group", done, assigned_to)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, trip_id, text, "group", done, assigned_to
            """,
            (item_id, trip_id, payload.text.strip(), payload.group or "General", payload.done or False, payload.assigned_to),
        )
        row = cur.fetchone()
        db.commit()

    resp = _checklist_response(row)
    await collab_manager.broadcast(
        trip_id,
        {"type": "checklist_item_added", "item": resp.model_dump(), "actor": user_context.get("name", "Someone")},
    )
    return resp


@router.put("/{item_id}", response_model=ChecklistItemResponse)
async def update_trip_checklist_item(
    trip_id: str,
    item_id: str,
    payload: ChecklistItemUpdate,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    updates = []
    params = []
    for field, val in payload.model_dump(exclude_unset=True).items():
        if field == "group":
            updates.append('"group" = %s')
            params.append(val)
        elif val is not None:
            updates.append(f"{field} = %s")
            params.append(val)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    params.extend([item_id, trip_id])
    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE checklist_items
            SET {', '.join(updates)}
            WHERE id = %s AND trip_id = %s
            RETURNING id, trip_id, text, "group", done, assigned_to
            """,
            tuple(params),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Checklist item not found.")
        db.commit()

    resp = _checklist_response(row)
    await collab_manager.broadcast(
        trip_id,
        {"type": "checklist_item_updated", "item": resp.model_dump(), "actor": user_context.get("name", "Someone")},
    )
    return resp


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trip_checklist_item(
    trip_id: str,
    item_id: str,
    user_context: dict = Depends(require_trip_role("editor")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("DELETE FROM checklist_items WHERE id = %s AND trip_id = %s", (item_id, trip_id))
        db.commit()

    await collab_manager.broadcast(
        trip_id,
        {"type": "checklist_item_deleted", "item_id": item_id, "actor": user_context.get("name", "Someone")},
    )
    return None
