from typing import Callable, Optional
from fastapi import Depends, HTTPException, Path, status
import psycopg
from app.core.security import get_current_user
from app.db.session import get_db

ROLE_HIERARCHY = {
    "owner": 3,
    "editor": 2,
    "viewer": 1,
}

def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    role = current_user.get("role", "user")
    if role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required.",
        )
    return current_user

def require_trip_role(min_role: str = "viewer") -> Callable:
    """
    Dependency factory to enforce trip role authorization:
    - owner (3)
    - editor (2)
    - viewer (1)
    """
    # Plain `def`: FastAPI runs it in a worker thread, so the blocking psycopg calls
    # below do not stall the event loop.
    def dependency(
        trip_id: str = Path(...),
        current_user: dict = Depends(get_current_user),
        db: psycopg.Connection = Depends(get_db),
    ) -> dict:
        user_id = current_user["id"]
        required_level = ROLE_HIERARCHY.get(min_role, 1)

        with db.cursor() as cur:
            # 1. Check if user is trip owner
            cur.execute(
                "SELECT id, owner_id, privacy FROM trips WHERE id = %s",
                (trip_id,),
            )
            trip = cur.fetchone()
            if not trip:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Trip not found.",
                )

            if trip["owner_id"] == user_id:
                return {**current_user, "trip_role": "owner", "trip": trip}

            # 2. Check trip_members table
            cur.execute(
                "SELECT role FROM trip_members WHERE trip_id = %s AND user_id = %s",
                (trip_id, user_id),
            )
            membership = cur.fetchone()

            if membership:
                user_role = membership["role"].lower()
                user_level = ROLE_HIERARCHY.get(user_role, 0)
                if user_level >= required_level:
                    return {**current_user, "trip_role": user_role, "trip": trip}
                else:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail=f"Insufficient permissions. Requires '{min_role}' role.",
                    )

            # 3. Non-members may only read PUBLIC trips. "friends" needs a friends graph that
            #    does not exist yet, so it is treated like "private" (members only).
            if min_role == "viewer" and trip.get("privacy") == "public":
                return {**current_user, "trip_role": "viewer", "trip": trip}

            # Super admin override
            if current_user.get("role") == "admin":
                return {**current_user, "trip_role": "admin", "trip": trip}

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this trip.",
            )

    return dependency
