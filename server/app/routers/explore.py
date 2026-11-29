from typing import List, Literal

from fastapi import APIRouter, Query

from app.schemas.schemas import ExploreSearchResult
from app.services.osm_explore import search_points_of_interest

router = APIRouter(prefix="/explore", tags=["Explore"])

ExploreCategory = Literal["attractions", "restaurants", "hotels"]


@router.get("/search", response_model=List[ExploreSearchResult])
def search(
    destination: str = Query(..., min_length=1, max_length=200),
    category: ExploreCategory = Query(...),
    limit: int = Query(20, ge=1, le=30),
):
    """Public, no auth: real points of interest for the Explore modals (Attractions/Restaurants/Hotels)."""
    return search_points_of_interest(destination, category, limit=limit)
