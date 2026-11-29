import json
import logging
from contextlib import asynccontextmanager
from fastapi import APIRouter, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.core.config import CORS_ORIGINS, ENABLE_API_DOCS
from app.core.security import decode_access_token
from app.db.session import pool
from app.routers.admin import router as admin_router
from app.routers.ai import router as ai_router
from app.routers.auth import router as auth_router
from app.routers.destinations import router as destinations_router
from app.routers.explore import router as explore_router
from app.routers.checklists import router as checklists_router
from app.routers.days import router as days_router
from app.routers.expenses import router as expenses_router
from app.routers.guides import router as guides_router
from app.routers.places import router as places_router
from app.routers.reservations import router as reservations_router
from app.routers.trips import router as trips_router
from app.services.collaboration import collab_manager

# Set up logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("travelplan")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up Travel Plan Modular Monolith...")
    yield
    logger.info("Shutting down Travel Plan backend...")
    try:
        pool.close()
    except Exception:
        pass

app = FastAPI(
    title="Travel Plan Modular Monolith API",
    description="Layered FastAPI Backend for Travel Plan: Auth, Trips, Itinerary, Places, Expenses, Guides, Real-time Collaboration & Admin Panel.",
    version="1.0.0",
    docs_url="/docs" if ENABLE_API_DOCS else None,
    redoc_url="/redoc" if ENABLE_API_DOCS else None,
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Global Exception Handler (Image 4, Section 10)
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "status_code": exc.status_code, "path": str(request.url.path)},
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": "Internal server error occurred. Please try again later.",
            "status_code": 500,
            "path": str(request.url.path),
        },
    )

# ----------------- Versioned API Router (/api/v1) -----------------
api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(auth_router)
api_v1.include_router(trips_router)
api_v1.include_router(days_router)
api_v1.include_router(places_router)
api_v1.include_router(expenses_router)
api_v1.include_router(reservations_router)
api_v1.include_router(checklists_router)
api_v1.include_router(guides_router)
api_v1.include_router(admin_router)
api_v1.include_router(ai_router)
api_v1.include_router(destinations_router)
api_v1.include_router(explore_router)

app.include_router(api_v1)

# Backward-compatibility routes (/auth and /api)
app.include_router(auth_router)
app.include_router(trips_router, prefix="/api")
app.include_router(days_router, prefix="/api")
app.include_router(places_router, prefix="/api")
app.include_router(expenses_router, prefix="/api")
app.include_router(reservations_router, prefix="/api")
app.include_router(checklists_router, prefix="/api")
app.include_router(guides_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(ai_router, prefix="/api")
app.include_router(destinations_router, prefix="/api")
app.include_router(explore_router, prefix="/api")

# ----------------- Real-time Collaboration WebSocket Hub -----------------
WS_POLICY_VIOLATION = 1008
WS_MAX_MESSAGE_CHARS = 8192
WS_ALLOWED_EVENTS = frozenset(
    {"place_added", "place_moved", "place_deleted", "route_optimized", "cursor_presence", "message"}
)
HEALTH_DB_TIMEOUT_SECONDS = 10.0


def _ws_token(websocket: WebSocket) -> str | None:
    """Read the JWT from the `Sec-WebSocket-Protocol: bearer, <jwt>` header (keeps it out of URLs/logs)."""
    header = websocket.headers.get("sec-websocket-protocol", "")
    parts = [p.strip() for p in header.split(",") if p.strip()]
    if len(parts) == 2 and parts[0] == "bearer":
        return parts[1]
    return None


def _authenticate_ws(websocket: WebSocket, trip_id: str) -> dict | None:
    """Return the user dict if the token is valid and the user may view the trip, else None."""
    token = _ws_token(websocket)
    payload = decode_access_token(token) if token else None
    if not payload or "sub" not in payload or payload.get("type") == "refresh":
        return None
    try:
        with pool.connection() as conn:
            user = conn.execute(
                "SELECT id, name, role, is_active, token_version FROM users WHERE id = %s", (payload["sub"],)
            ).fetchone()
            if not user or not user["is_active"]:
                return None
            if payload.get("tv", 0) != user["token_version"]:
                return None
            trip = conn.execute("SELECT owner_id, privacy FROM trips WHERE id = %s", (trip_id,)).fetchone()
            if not trip:
                return None
            if user["role"] == "admin" or trip["owner_id"] == user["id"]:
                return user
            member = conn.execute(
                "SELECT 1 AS ok FROM trip_members WHERE trip_id = %s AND user_id = %s", (trip_id, user["id"])
            ).fetchone()
            return user if member else None
    except Exception:
        logger.exception("WebSocket authentication failed")
        return None


@app.websocket("/ws/trips/{trip_id}")
async def trip_collaboration_ws(websocket: WebSocket, trip_id: str):
    """
    Live real-time collaboration hub:
    Broadcasts place_added, place_moved, place_deleted, presence, and route_optimized events!
    """
    user = await run_in_threadpool(_authenticate_ws, websocket, trip_id)
    if user is None:
        await websocket.close(code=WS_POLICY_VIOLATION)
        return

    client_name = user["name"]
    user_info = {"name": client_name}

    await collab_manager.connect(trip_id, websocket, user_info, subprotocol="bearer")
    try:
        while True:
            text = await websocket.receive_text()
            if len(text) > WS_MAX_MESSAGE_CHARS:
                continue
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                continue
            if not isinstance(data, dict) or data.get("type") not in WS_ALLOWED_EVENTS:
                continue
            data["actor"] = client_name
            await collab_manager.broadcast(trip_id, data, exclude=websocket)
    except WebSocketDisconnect:
        collab_manager.disconnect(trip_id, websocket)
        await collab_manager.broadcast(
            trip_id,
            {
                "type": "user_left",
                "user": user_info,
                "online_count": len(collab_manager.active_connections.get(trip_id, [])),
            },
        )
    except Exception as e:
        logger.warning(f"WebSocket error on trip {trip_id}: {e}")
        collab_manager.disconnect(trip_id, websocket)


# ----------------- System & Health Endpoints -----------------
@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Travel Plan Modular Monolith API",
        "version": "1.0.0",
        "database": "Neon PostgreSQL (Connection Pooling Enabled)",
        "docs": "/docs",
        "v1_endpoints": "/api/v1",
        "websocket": "/ws/trips/{trip_id}",
    }

@app.get("/health")
def healthcheck():
    """Liveness + database readiness. Returns 503 when the database is unreachable."""
    try:
        with pool.connection(timeout=HEALTH_DB_TIMEOUT_SECONDS) as conn:
            conn.execute("SELECT 1")
    except Exception:
        logger.exception("Health check: database unreachable")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "degraded", "database": "unreachable", "version": "1.0.0"},
        )
    return {"status": "healthy", "database": "connected", "version": "1.0.0"}
