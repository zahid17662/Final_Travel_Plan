import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.rate_limit import auth_rate_limit
from app.db.session import get_db
from app.main import app
from app.routers import auth as auth_router
from app.services import google_auth
from tests.fakes import ScriptedConnection

CLIENT_ID = "123-test.apps.googleusercontent.com"
TOKEN = "ya29.test-access-token"
USER_ROW = {
    "id": "user_1",
    "email": "rahim@gmail.com",
    "name": "Rahim",
    "handle": "@rahim",
    "role": "user",
    "avatar_url": "",
    "bio": "",
    "is_active": True,
    "token_version": 0,
}


@pytest.fixture(autouse=True)
def fresh_rate_limit():
    # The limiter is process-wide, so these requests must not count against other test files.
    auth_rate_limit.reset()
    yield
    auth_rate_limit.reset()
    app.dependency_overrides.clear()


def stub_google(monkeypatch, claims: dict, status: int = 200) -> None:
    def respond(method: str, url: str, body: dict) -> httpx.Response:
        return httpx.Response(status, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr(google_auth.httpx, "post", lambda url, **kw: respond("POST", url, claims))
    monkeypatch.setattr(google_auth.httpx, "get", lambda url, **kw: respond("GET", url, {"name": "Rahim"}))


def post_google(monkeypatch, results: list) -> tuple:
    db = ScriptedConnection(results)
    monkeypatch.setattr(auth_router, "GOOGLE_CLIENT_ID", CLIENT_ID)
    app.dependency_overrides[get_db] = lambda: db
    try:
        return TestClient(app).post("/auth/google", json={"access_token": TOKEN}), db
    finally:
        app.dependency_overrides.clear()


def good_claims(**overrides) -> dict:
    return {"aud": CLIENT_ID, "email": "Rahim@gmail.com", "email_verified": "true", **overrides}


def test_verified_google_user_gets_a_session(monkeypatch):
    stub_google(monkeypatch, good_claims())

    response, db = post_google(monkeypatch, [USER_ROW])

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "rahim@gmail.com"
    assert response.json()["token"]
    assert db.calls[0][1] == ("rahim@gmail.com",)


def test_first_google_sign_in_creates_the_account(monkeypatch):
    stub_google(monkeypatch, good_claims())

    response, db = post_google(monkeypatch, [None, None, USER_ROW])

    assert response.status_code == 200
    assert "INSERT INTO users" in db.calls[-1][0]


@pytest.mark.parametrize(
    "claims",
    [good_claims(aud="someone-elses-app"), good_claims(email_verified="false"), good_claims(email="")],
)
def test_untrustworthy_token_is_rejected(monkeypatch, claims):
    stub_google(monkeypatch, claims)

    response, db = post_google(monkeypatch, [USER_ROW])

    assert response.status_code == 401
    assert db.calls == []


def test_token_google_refuses_is_rejected(monkeypatch):
    stub_google(monkeypatch, {"error": "invalid_token"}, status=400)

    response, _ = post_google(monkeypatch, [USER_ROW])

    assert response.status_code == 401


def test_google_sign_in_is_off_without_a_client_id(monkeypatch):
    monkeypatch.setattr(auth_router, "GOOGLE_CLIENT_ID", "")
    app.dependency_overrides[get_db] = lambda: ScriptedConnection([])

    response = TestClient(app).post("/auth/google", json={"access_token": TOKEN})

    assert response.status_code == 503


@pytest.mark.parametrize("password", ["GoogleOAuthUser123!", "SocialUser123!"])
def test_old_shared_passwords_no_longer_log_in(password):
    db = ScriptedConnection([USER_ROW])
    app.dependency_overrides[get_db] = lambda: db
    try:
        response = TestClient(app).post("/auth/login", json={"email": USER_ROW["email"], "password": password})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
