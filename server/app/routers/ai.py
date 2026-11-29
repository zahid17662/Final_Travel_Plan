from fastapi import APIRouter, Depends, HTTPException, status
import psycopg

from app.core.dependencies import require_trip_role
from app.core.rate_limit import ai_rate_limit
from app.core.security import get_current_user
from app.db.session import get_db
from app.schemas.schemas import (
    AIAssistRequest,
    AIAssistResponse,
    AIStatelessAssistRequest,
)
from app.services.ai_assistant import AIAssistantError, generate_suggestions

router = APIRouter(tags=["AI Assistant"])


@router.post(
    "/trips/{trip_id}/ai-assist",
    response_model=AIAssistResponse,
    dependencies=[Depends(ai_rate_limit)],
)
def ai_assist(
    trip_id: str,
    payload: AIAssistRequest,
    user_context: dict = Depends(require_trip_role("viewer")),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("SELECT destination FROM trips WHERE id = %s", (trip_id,))
        trip = cur.fetchone()
        if not trip:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")

        cur.execute("SELECT name, category FROM trip_places WHERE trip_id = %s", (trip_id,))
        existing_places = [dict(r) for r in cur.fetchall()]

    try:
        result = generate_suggestions(
            destination=trip["destination"],
            existing_places=existing_places,
            prompt=payload.prompt,
        )
    except AIAssistantError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    return AIAssistResponse(**result)


@router.post(
    "/ai-assist",
    response_model=AIAssistResponse,
    dependencies=[Depends(ai_rate_limit)],
)
def ai_assist_stateless(
    payload: AIStatelessAssistRequest,
    current_user: dict = Depends(get_current_user),
):
    """Fallback for local/demo trips that exist in client storage before syncing to Postgres."""
    existing = [{"name": p.name, "category": p.category or "Attraction"} for p in payload.existing_places]
    try:
        result = generate_suggestions(
            destination=payload.destination,
            existing_places=existing,
            prompt=payload.prompt,
        )
    except AIAssistantError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    return AIAssistResponse(**result)
