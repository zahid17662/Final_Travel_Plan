from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
import psycopg
from app.core.security import generate_id, get_current_user
from app.db.session import get_db
from app.schemas.schemas import GuideCreate, GuideResponse

router = APIRouter(prefix="/guides", tags=["Travel Guides"])

@router.get("", response_model=List[GuideResponse])
def get_guides(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    db: psycopg.Connection = Depends(get_db),
):
    offset = (page - 1) * limit
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, author_id, author_name, title, blurb, cover_url, status, likes, views, created_at
            FROM guides
            WHERE status = 'published'
            ORDER BY likes DESC, views DESC
            LIMIT %s OFFSET %s
            """,
            (limit, offset),
        )
        guides = cur.fetchall()

        # If empty on first launch, seed default guides
        if not guides and page == 1:
            seeds = [
                {
                    "id": "kyoto-guide",
                    "title": "Kyoto in 5 Days: Temples & Tea Houses",
                    "blurb": "Temples, tea houses, and the quietest mornings in Japan.",
                    "cover_url": "photo-1493976040374-85c8e12f0c0e",
                    "author_name": "Aiko Tanaka",
                    "likes": 124,
                    "views": 1420,
                },
                {
                    "id": "paris-first-time",
                    "title": "Paris for First-Timers",
                    "blurb": "Cafés, museums, and hidden courtyards along the Seine.",
                    "cover_url": "photo-1502602898657-3e91760cbb34",
                    "author_name": "Mia Laurent",
                    "likes": 89,
                    "views": 980,
                },
                {
                    "id": "amalfi-coast",
                    "title": "Amalfi Coast Scenic Escape",
                    "blurb": "Lemon groves, cliffside villages, and slow lunches by the sea.",
                    "cover_url": "photo-1533105079780-92b9be482077",
                    "author_name": "Jess Page",
                    "likes": 67,
                    "views": 640,
                },
            ]
            for s in seeds:
                cur.execute(
                    """
                    INSERT INTO guides (id, author_name, title, blurb, cover_url, status, likes, views)
                    VALUES (%s, %s, %s, %s, %s, 'published', %s, %s)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (s["id"], s["author_name"], s["title"], s["blurb"], s["cover_url"], s["likes"], s["views"]),
                )
            db.commit()
            cur.execute(
                """
                SELECT id, author_id, author_name, title, blurb, cover_url, status, likes, views, created_at
                FROM guides
                WHERE status = 'published'
                ORDER BY likes DESC, views DESC
                LIMIT %s OFFSET %s
                """,
                (limit, offset),
            )
            guides = cur.fetchall()

    return [
        GuideResponse(
            id=g["id"],
            author_id=g["author_id"],
            author_name=g["author_name"] or "Traveler",
            title=g["title"],
            blurb=g["blurb"] or "",
            cover_url=g["cover_url"],
            status=g["status"],
            likes=g["likes"] or 0,
            views=g["views"] or 0,
            created_at=str(g["created_at"]) if g["created_at"] else None,
        )
        for g in guides
    ]


@router.post("", response_model=GuideResponse, status_code=status.HTTP_201_CREATED)
def create_guide(
    payload: GuideCreate,
    current_user: dict = Depends(get_current_user),
    db: psycopg.Connection = Depends(get_db),
):
    guide_id = payload.id or generate_id()
    with db.cursor() as cur:
        cur.execute(
            """
            INSERT INTO guides (id, author_id, author_name, title, blurb, cover_url, status, likes, views)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 0, 0)
            RETURNING id, author_id, author_name, title, blurb, cover_url, status, likes, views, created_at
            """,
            (
                guide_id,
                current_user["id"],
                current_user["name"],
                payload.title.strip(),
                payload.blurb.strip(),
                payload.cover_url,
                payload.status or "published",
            ),
        )
        g = cur.fetchone()
        db.commit()

    return GuideResponse(
        id=g["id"],
        author_id=g["author_id"],
        author_name=g["author_name"],
        title=g["title"],
        blurb=g["blurb"],
        cover_url=g["cover_url"],
        status=g["status"],
        likes=g["likes"],
        views=g["views"],
        created_at=str(g["created_at"]),
    )


@router.get("/{guide_id}", response_model=GuideResponse)
def get_guide_by_id(
    guide_id: str,
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute(
            "UPDATE guides SET views = views + 1 WHERE id = %s RETURNING id, author_id, author_name, title, blurb, cover_url, status, likes, views, created_at",
            (guide_id,),
        )
        g = cur.fetchone()
        db.commit()

    if not g:
        raise HTTPException(status_code=404, detail="Guide not found.")

    return GuideResponse(
        id=g["id"],
        author_id=g["author_id"],
        author_name=g["author_name"] or "Traveler",
        title=g["title"],
        blurb=g["blurb"] or "",
        cover_url=g["cover_url"],
        status=g["status"],
        likes=g["likes"] or 0,
        views=g["views"] or 0,
        created_at=str(g["created_at"]) if g["created_at"] else None,
    )


@router.post("/{guide_id}/like")
def like_guide(
    guide_id: str,
    current_user: dict = Depends(get_current_user),
    db: psycopg.Connection = Depends(get_db),
):
    with db.cursor() as cur:
        cur.execute("UPDATE guides SET likes = likes + 1 WHERE id = %s RETURNING likes", (guide_id,))
        row = cur.fetchone()
        db.commit()
    if not row:
        raise HTTPException(status_code=404, detail="Guide not found.")
    return {"likes": row["likes"]}
