import time
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
import psycopg
from app.core.dependencies import require_admin
from app.core.security import generate_id, get_current_user
from app.db.session import get_db
from app.schemas.schemas import AdminStatsResponse, AdminUserUpdate, ReportCreate, ReportResponse, UserResponse

router = APIRouter(prefix="/admin", tags=["Administration & Moderation"])

@router.get("/stats", response_model=AdminStatsResponse)
def get_system_stats(
    admin_user: dict = Depends(require_admin),
    db: psycopg.Connection = Depends(get_db),
):
    start_t = time.perf_counter()
    with db.cursor() as cur:
        cur.execute("SELECT COUNT(*) AS total FROM users")
        total_users = cur.fetchone()["total"]

        cur.execute("SELECT COUNT(*) AS total FROM trips")
        total_trips = cur.fetchone()["total"]

        cur.execute("SELECT COUNT(*) AS total FROM guides")
        total_guides = cur.fetchone()["total"]

        cur.execute("SELECT COUNT(*) AS total FROM places")
        total_places = cur.fetchone()["total"]

        cur.execute("SELECT COUNT(*) AS total FROM reports WHERE status = 'pending'")
        pending_reports = cur.fetchone()["total"]

    latency_ms = round((time.perf_counter() - start_t) * 1000, 2)
    db_status = f"connected ({latency_ms}ms latency)"

    return AdminStatsResponse(
        total_users=total_users,
        total_trips=total_trips,
        total_guides=total_guides,
        total_places=total_places,
        pending_reports=pending_reports,
        neon_db_status=db_status,
    )


@router.get("/users", response_model=List[UserResponse])
def get_all_users(
    admin_user: dict = Depends(require_admin),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, email, name, handle, role, avatar_url, bio, is_active
            FROM users
            ORDER BY created_at DESC
            LIMIT 100
            """
        )
        users = cur.fetchall()

    return [UserResponse(**u) for u in users]


@router.patch("/users/{user_id}", response_model=UserResponse)
def update_user_status(
    user_id: str,
    payload: AdminUserUpdate,
    admin_user: dict = Depends(require_admin),
    db: psycopg.Connection = Depends(get_db),
):
    updates = []
    params = []
    if payload.role is not None:
        updates.append("role = %s")
        params.append(payload.role)
    if payload.is_active is not None:
        updates.append("is_active = %s")
        params.append(payload.is_active)

    if not updates:
        raise HTTPException(status_code=400, detail="No updates provided.")

    params.append(user_id)
    with db.cursor() as cur:
        cur.execute(
            f"""
            UPDATE users
            SET {', '.join(updates)}, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
            RETURNING id, email, name, handle, role, avatar_url, bio, is_active
            """,
            tuple(params),
        )
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        db.commit()

    return UserResponse(**user)


@router.get("/reports", response_model=List[ReportResponse])
def get_reports(
    admin_user: dict = Depends(require_admin),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, reporter_id, target_type, target_id, reason, status, created_at
            FROM reports
            ORDER BY created_at DESC
            LIMIT 100
            """
        )
        reports = cur.fetchall()

    return [
        ReportResponse(
            id=r["id"],
            reporter_id=r["reporter_id"],
            target_type=r["target_type"],
            target_id=r["target_id"],
            reason=r["reason"],
            status=r["status"],
            created_at=str(r["created_at"]) if r["created_at"] else None,
        )
        for r in reports
    ]


@router.patch("/reports/{report_id}", response_model=ReportResponse)
def update_report_status(
    report_id: str,
    status_update: str,
    admin_user: dict = Depends(require_admin),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            """
            UPDATE reports
            SET status = %s
            WHERE id = %s
            RETURNING id, reporter_id, target_type, target_id, reason, status, created_at
            """,
            (status_update, report_id),
        )
        r = cur.fetchone()
        if not r:
            raise HTTPException(status_code=404, detail="Report not found.")
        db.commit()

    return ReportResponse(
        id=r["id"],
        reporter_id=r["reporter_id"],
        target_type=r["target_type"],
        target_id=r["target_id"],
        reason=r["reason"],
        status=r["status"],
        created_at=str(r["created_at"]),
    )
