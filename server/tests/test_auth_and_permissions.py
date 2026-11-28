from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    get_password_hash,
    verify_password,
)
from app.core.dependencies import ROLE_HIERARCHY

def test_password_hashing():
    raw = "MySuperSecretPassword123!"
    hashed = get_password_hash(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_tokens():
    payload = {"sub": "user_12345", "email": "test@example.com", "role": "editor"}
    token = create_access_token(payload)
    decoded = decode_access_token(token)
    assert decoded is not None
    assert decoded["sub"] == "user_12345"
    assert decoded["email"] == "test@example.com"
    assert decoded["role"] == "editor"

def test_refresh_token():
    payload = {"sub": "user_9999"}
    ref_token = create_refresh_token(payload)
    decoded = decode_access_token(ref_token)
    assert decoded is not None
    assert decoded["sub"] == "user_9999"
    assert decoded["type"] == "refresh"

def test_role_hierarchy():
    assert ROLE_HIERARCHY["owner"] > ROLE_HIERARCHY["editor"]
    assert ROLE_HIERARCHY["editor"] > ROLE_HIERARCHY["viewer"]
