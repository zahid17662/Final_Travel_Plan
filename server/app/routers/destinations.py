from typing import List

from fastapi import APIRouter, Query

from app.schemas.schemas import DestinationSearchResult
from app.services.geocoding import search_destinations

router = APIRouter(prefix="/destinations", tags=["Destinations"])


@router.get("/search", response_model=List[DestinationSearchResult])
def search(q: str = Query(..., min_length=1, max_length=200), limit: int = Query(8, ge=1, le=20)):
    """Public, no auth: real-world place search for the pre-trip-creation "Where to?" box."""
    return search_destinations(q, limit=limit)
