import importlib

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from starlette.websockets import WebSocketDisconnect

import app.core.config as config
from app.core.sanitize import sanitize_text
from app.core.security import create_access_token, create_refresh_token
from app.db.session import get_db
from app.main import app
from app.schemas.schemas import (
    AdminUserUpdate,
    ChecklistItemCreate,
    DayCreate,
    TripMemberCreate,
    TripPlaceCreate,
    UserSignup,
)

ALLOWED_ORIGIN = "http://localhost:5173"


class _FakeCursor:
    """Minimal psycopg cursor: no existing users; INSERT INTO users echoes its parameters back."""

    def __init__(self, store):
        self._store = store
        self._row = None

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        return False

    def execute(self, sql, params=None):
        self._row = None
        if "INSERT INTO users" in sql:
            uid, email, _hash, name, handle, role, avatar, bio = params
            self._store["role"] = role
            self._row = {
                "id": uid, "email": email, "name": name, "handle": handle,
                "role": role, "avatar_url": avatar, "bio": bio, "is_active": True,
            }

    def fetchone(self):
        return self._row


class _FakeDb:
    def __init__(self):
        self.store = {}

    def cursor(self):
        return _FakeCursor(self.store)


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def fake_db():
    db = _FakeDb()
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.pop(get_db, None)


# ----------------------------- XSS sanitization -----------------------------
@pytest.mark.parametrize(
    "raw, expected",
    [
        ("<script>alert(1)</script>Buy tickets", "Buy tickets"),
        ("<b>Pack</b> <i>sunscreen</i>", "Pack sunscreen"),
        ('<img src=x onerror="alert(1)">Passport', "Passport"),
        ("click javascript:alert(1)", "click alert(1)"),
        ("Plain text & symbols < 5 > 3", "Plain text & symbols < 5 > 3"),
        ("null\x00byte", "nullbyte"),
    ],
)
def test_sanitize_text(raw, expected):
    assert sanitize_text(raw) == expected


def test_checklist_text_is_sanitized():
    item = ChecklistItemCreate(text="<script>steal()</script>Book hotel<b>!</b>")
    assert item.text == "Book hotel!"


def test_itinerary_notes_are_sanitized():
    place = TripPlaceCreate(name="<b>Louvre</b>", note="<img src=x onerror=alert(1)>Go early")
    assert place.name == "Louvre"
    assert place.note == "Go early"
    day = DayCreate(day_number=1, notes="<iframe src='//evil'></iframe>Rest day")
    assert day.notes == "Rest day"


def test_signup_name_is_sanitized():
    user = UserSignup(name="<script>x</script>Mia", email="mia@example.com", password="correct-horse-1")
    assert user.name == "Mia"


# ----------------------------- Schema strictness -----------------------------
def test_member_role_cannot_be_owner():
    with pytest.raises(ValidationError):
        TripMemberCreate(email_or_handle="a@b.co", role="owner")


def test_admin_role_update_is_restricted():
    with pytest.raises(ValidationError):
        AdminUserUpdate(role="superuser")


def test_signup_rejects_short_password():
    with pytest.raises(ValidationError):
        UserSignup(name="Mia", email="mia@example.com", password="short")


# ----------------------------- Auth hardening -----------------------------
@pytest.mark.parametrize("email", ["admin@evil.com", "first.user@example.com"])
def test_signup_never_grants_admin(client, fake_db, email):
    response = client.post("/auth/signup", json={"name": "Eve", "email": email, "password": "password-123"})
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "user"
    assert fake_db.store["role"] == "user"


def test_refresh_token_cannot_authenticate_api_calls(client, fake_db):
    refresh = create_refresh_token({"sub": "user-1"})
    response = client.get("/auth/me", headers={"Authorization": f"Bearer {refresh}"})
    assert response.status_code == 401


def test_access_token_still_reaches_auth_layer(client, fake_db):
    token = create_access_token({"sub": "user-1"})
    # Fake DB has no user row, so a *valid* token is rejected for a different reason (user missing).
    response = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401
    assert "inactive" in response.json()["detail"].lower() or "not found" in response.json()["detail"].lower()


def test_demo_oauth_is_disabled_by_default(client, fake_db):
    assert client.get("/auth/google/login", follow_redirects=False).status_code == 404


# ----------------------------- CORS -----------------------------
def test_cors_allows_configured_origin(client):
    response = client.options(
        "/health", headers={"Origin": ALLOWED_ORIGIN, "Access-Control-Request-Method": "GET"}
    )
    assert response.headers.get("access-control-allow-origin") == ALLOWED_ORIGIN


def test_cors_rejects_unknown_origin(client):
    response = client.options(
        "/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"}
    )
    assert "access-control-allow-origin" not in response.headers


# ----------------------------- Config guards -----------------------------
@pytest.fixture
def reload_config(monkeypatch):
    # Never let the developer's real backend/.env leak into these tests.
    monkeypatch.setattr("dotenv.load_dotenv", lambda *_a, **_k: False)
    yield lambda: importlib.reload(config)
    monkeypatch.undo()
    importlib.reload(config)


def test_wildcard_cors_origin_is_rejected(monkeypatch, reload_config):
    monkeypatch.setenv("CORS_ORIGINS", "*")
    with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
        reload_config()


def test_missing_database_url_raises(monkeypatch, reload_config):
    monkeypatch.delenv("DATABASE_URL")
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        reload_config()


def test_production_requires_strong_secret(monkeypatch, reload_config):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", "too-short")
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        reload_config()


def test_production_defaults_are_secure(monkeypatch, reload_config):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", "x" * 48)
    monkeypatch.setenv("ALGORITHM", "HS256")
    reloaded = reload_config()
    assert reloaded.COOKIE_SECURE is True
    assert reloaded.ENABLE_API_DOCS is False
    assert reloaded.ENABLE_DEMO_OAUTH is False


def test_unsupported_jwt_algorithm_is_rejected(monkeypatch, reload_config):
    monkeypatch.setenv("ALGORITHM", "none")
    with pytest.raises(RuntimeError, match="ALGORITHM"):
        reload_config()


# ----------------------------- WebSocket auth -----------------------------
def test_websocket_rejects_unauthenticated_clients(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/trips/some-trip"):
            pass


def test_websocket_rejects_refresh_tokens(client):
    refresh = create_refresh_token({"sub": "user-1"})
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/trips/some-trip", subprotocols=["bearer", refresh]):
            pass


# ----------------------------- Rate limiting -----------------------------
def test_login_is_rate_limited(client, fake_db):
    from app.core.rate_limit import auth_rate_limit

    auth_rate_limit.reset()
    body = {"email": "nobody@example.com", "password": "wrong-password"}
    statuses = [client.post("/auth/login", json=body).status_code for _ in range(11)]
    auth_rate_limit.reset()
    assert statuses[:10] == [401] * 10
    assert statuses[10] == 429


# ----------------------------- Trip visibility -----------------------------
class _ScriptedCursor:
    def __init__(self, rows):
        self._rows = list(rows)

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        return False

    def execute(self, *_a, **_k):
        pass

    def fetchone(self):
        return self._rows.pop(0) if self._rows else None


class _ScriptedDb:
    def __init__(self, rows):
        self._rows = rows

    def cursor(self):
        return _ScriptedCursor(self._rows)


def _viewer_access(privacy):
    from fastapi import HTTPException

    from app.core.dependencies import require_trip_role

    trip = {"id": "t1", "owner_id": "owner", "privacy": privacy}
    db = _ScriptedDb([trip, None])  # trip row, then "not a member"
    try:
        return require_trip_role("viewer")(trip_id="t1", current_user={"id": "stranger", "role": "user"}, db=db)
    except HTTPException as exc:
        return exc.status_code


def test_public_trip_is_readable_by_non_members():
    assert _viewer_access("public")["trip_role"] == "viewer"


@pytest.mark.parametrize("privacy", ["friends", "private"])
def test_friends_and_private_trips_are_members_only(privacy):
    assert _viewer_access(privacy) == 403


# ----------------------------- Token revocation -----------------------------
class _RevocationCursor:
    def __init__(self, db):
        self._db = db
        self._row = None

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        return False

    def execute(self, sql, params=None):
        self._row = None
        if sql.startswith("UPDATE users SET token_version"):
            self._db.row["token_version"] += 1
        elif sql.startswith("SELECT") and "FROM users WHERE id" in sql:
            self._row = dict(self._db.row)

    def fetchone(self):
        return self._row


class _RevocationDb:
    def __init__(self):
        self.row = {
            "id": "u1", "email": "a@b.co", "name": "A", "handle": "@a", "role": "user",
            "avatar_url": "", "bio": "", "is_active": True, "token_version": 0,
        }

    def cursor(self):
        return _RevocationCursor(self)


@pytest.fixture
def revocation_db():
    db = _RevocationDb()
    app.dependency_overrides[get_db] = lambda: db
    yield db
    app.dependency_overrides.pop(get_db, None)


def test_logout_revokes_existing_tokens(client, revocation_db):
    token = create_access_token({"sub": "u1", "tv": 0})
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/auth/me", headers=headers).status_code == 200

    assert client.post("/auth/logout", headers=headers).status_code == 200
    assert revocation_db.row["token_version"] == 1

    assert client.get("/auth/me", headers=headers).status_code == 401


def test_tokens_without_version_claim_stay_valid_until_revoked(client, revocation_db):
    legacy = create_access_token({"sub": "u1"})  # issued before token_version existed
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {legacy}"}).status_code == 200


def test_refresh_token_is_rejected_after_logout(client, revocation_db):
    from app.core.rate_limit import auth_rate_limit

    auth_rate_limit.reset()
    refresh = create_refresh_token({"sub": "u1", "tv": 0})
    client.cookies.set("refresh_token", refresh)
    assert client.post("/auth/refresh").status_code == 200

    client.post("/auth/logout", headers={"Authorization": f"Bearer {create_access_token({'sub': 'u1', 'tv': 0})}"})
    client.cookies.set("refresh_token", refresh)
    assert client.post("/auth/refresh").status_code == 401
    auth_rate_limit.reset()
