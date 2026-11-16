import uuid
from typing import Dict, List, Optional
import psycopg

def get_or_cache_place(db: psycopg.Connection, place_data: Dict) -> Dict:
    """
    Checks if a place exists in Neon DB by external_id or name.
    If not, creates it and caches it.
    """
    name = place_data.get("name", "").strip()
    ext_id = place_data.get("external_id") or f"ext_{uuid.uuid4().hex[:10]}"
    category = place_data.get("category", "Attraction")
    lat = place_data.get("lat")
    lng = place_data.get("lng")
    address = place_data.get("address", "")
    rating = place_data.get("rating", 4.7)
    photo_url = place_data.get("photo_url", "")

    with db.cursor() as cur:
        # Check by external_id or exact name
        cur.execute(
            "SELECT id, name, lat, lng, category, external_id, address, rating, photo_url FROM places WHERE external_id = %s OR name = %s LIMIT 1",
            (ext_id, name),
        )
        existing = cur.fetchone()
        if existing:
            return dict(existing)

        new_id = str(uuid.uuid4())
        cur.execute(
            """
            INSERT INTO places (id, name, lat, lng, category, external_id, address, rating, photo_url)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id, name, lat, lng, category, external_id, address, rating, photo_url
            """,
            (new_id, name, lat, lng, category, ext_id, address, rating, photo_url),
        )
        inserted = cur.fetchone()
        db.commit()
        return dict(inserted)

def search_cached_places(db: psycopg.Connection, query: str, limit: int = 20) -> List[Dict]:
    q = f"%{query.strip().lower()}%"
    with db.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, lat, lng, category, external_id, address, rating, photo_url
            FROM places
            WHERE LOWER(name) LIKE %s OR LOWER(address) LIKE %s OR LOWER(category) LIKE %s
            ORDER BY rating DESC
            LIMIT %s
            """,
            (q, q, q, limit),
        )
        rows = cur.fetchall()
        return [dict(r) for r in rows]
