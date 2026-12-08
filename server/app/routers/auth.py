import re
import secrets
from typing import Optional
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Response, status
from fastapi.responses import RedirectResponse
import psycopg
from app.core.rate_limit import auth_rate_limit
from app.core.config import COOKIE_SAMESITE, COOKIE_SECURE, ENABLE_DEMO_OAUTH, GOOGLE_CLIENT_ID
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    generate_id,
    get_current_user,
    get_password_hash,
    verify_password,
)
from app.db.session import get_db
from app.schemas.schemas import AuthResponse, GoogleLogin, UserLogin, UserResponse, UserSignup
from app.services.google_auth import GoogleAuthError, fetch_google_profile

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Earlier web builds registered every social sign-in with one of these, so they are public.
_LEGACY_SHARED_PASSWORDS = frozenset({"GoogleOAuthUser123!", "SocialUser123!"})

@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(auth_rate_limit)])
def signup(payload: UserSignup, response: Response, db: psycopg.Connection = Depends(get_db)):
    email = payload.email.lower().strip()
    
    with db.cursor() as cur:
        cur.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cur.fetchone():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists.",
            )

        user_id = generate_id()
        hashed_pw = get_password_hash(payload.password)
        base_handle = re.sub(r"[^a-zA-Z0-9]", "", payload.name.lower()) or email.split("@")[0]
        handle = f"@{base_handle}"
        cur.execute("SELECT 1 FROM users WHERE handle = %s", (handle,))
        if cur.fetchone():
            handle = f"@{base_handle}_{user_id[:6]}"

        # Public signup can NEVER grant elevated privileges. Administrators are
        # provisioned out-of-band with `python -m app.db.seed_admin`.
        role = "user"

        try:
            cur.execute(
                """
                INSERT INTO users (id, email, hashed_password, name, handle, role, avatar_url, bio)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, email, name, handle, role, avatar_url, bio, is_active, token_version
                """,
                (user_id, email, hashed_pw, payload.name.strip(), handle, role, "", "Ready to explore the world."),
            )
            user = cur.fetchone()
        except psycopg.errors.UniqueViolation:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists.",
            )

    access_token = create_access_token({"sub": user["id"], "email": user["email"], "role": user["role"], "tv": user.get("token_version", 0)})
    refresh_token = create_refresh_token({"sub": user["id"], "tv": user.get("token_version", 0)})

    # Set httpOnly cookies for security
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        max_age=60 * 60 * 24 * 7,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        max_age=60 * 60 * 24 * 30,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )

    user_resp = UserResponse(**user)
    return AuthResponse(user=user_resp, token=access_token, refresh_token=refresh_token)


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(auth_rate_limit)])
def login(payload: UserLogin, response: Response, db: psycopg.Connection = Depends(get_db)):
    email = payload.email.lower().strip()

    with db.cursor() as cur:
        cur.execute(
            "SELECT id, email, hashed_password, name, handle, role, avatar_url, bio, is_active, token_version FROM users WHERE email = %s",
            (email,),
        )
        user = cur.fetchone()

    if (
        not user
        or payload.password in _LEGACY_SHARED_PASSWORDS
        or not verify_password(payload.password, user["hashed_password"])
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact support.",
        )

    access_token = create_access_token({"sub": user["id"], "email": user["email"], "role": user.get("role", "user"), "tv": user.get("token_version", 0)})
    refresh_token = create_refresh_token({"sub": user["id"], "tv": user.get("token_version", 0)})

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        max_age=60 * 60 * 24 * 7,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        max_age=60 * 60 * 24 * 30,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )

    user_dict = {
        "id": user["id"],
        "email": user["email"],
        "name": user["name"],
        "handle": user["handle"],
        "role": user.get("role", "user"),
        "avatar_url": user["avatar_url"],
        "bio": user["bio"],
        "is_active": user["is_active"],
    }
    return AuthResponse(user=UserResponse(**user_dict), token=access_token, refresh_token=refresh_token)


@router.post("/google", response_model=AuthResponse, dependencies=[Depends(auth_rate_limit)])
def google_login(payload: GoogleLogin, response: Response, db: psycopg.Connection = Depends(get_db)):
    """Sign in, or sign up on first use, with a Google account Google has verified."""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google sign-in is not set up.")
    try:
        profile = fetch_google_profile(payload.access_token, GOOGLE_CLIENT_ID)
    except GoogleAuthError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google sign-in failed.")

    email = profile["email"]
    with db.cursor() as cur:
        cur.execute(
            "SELECT id, email, name, handle, role, avatar_url, bio, is_active, token_version FROM users WHERE email = %s",
            (email,),
        )
        user = cur.fetchone()

        if not user:
            user_id = generate_id()
            base_handle = re.sub(r"[^a-z0-9]", "", email.split("@")[0]) or "traveller"
            handle = f"@{base_handle}"
            cur.execute("SELECT 1 FROM users WHERE handle = %s", (handle,))
            if cur.fetchone():
                handle = f"@{base_handle}_{user_id[:6]}"
            cur.execute(
                """
                INSERT INTO users (id, email, hashed_password, name, handle, role, avatar_url, bio)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, email, name, handle, role, avatar_url, bio, is_active, token_version
                """,
                # Random password: this account is only reachable through Google.
                (user_id, email, get_password_hash(secrets.token_urlsafe(32)), profile["name"][:100],
                 handle, "user", profile["avatar_url"], "Ready to explore the world."),
            )
            user = cur.fetchone()

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact support.",
        )

    version = user.get("token_version", 0)
    access_token = create_access_token({"sub": user["id"], "email": user["email"], "role": user["role"], "tv": version})
    refresh = create_refresh_token({"sub": user["id"], "tv": version})
    for key, value, days in (("access_token", access_token, 7), ("refresh_token", refresh, 30)):
        response.set_cookie(
            key=key,
            value=value,
            httponly=True,
            max_age=60 * 60 * 24 * days,
            samesite=COOKIE_SAMESITE,
            secure=COOKIE_SECURE,
        )
    return AuthResponse(user=UserResponse(**user), token=access_token, refresh_token=refresh)


@router.post("/refresh",response_model=AuthResponse, dependencies=[Depends(auth_rate_limit)])
def refresh_token(
    response: Response,
    refresh_token: str = Cookie(None),
    db: psycopg.Connection = Depends(get_db),
):
    if not refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh token.")

    payload = decode_access_token(refresh_token)
    if not payload or payload.get("type") != "refresh" or "sub" not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    user_id = payload["sub"]
    with db.cursor() as cur:
        cur.execute(
            "SELECT id, email, name, handle, role, avatar_url, bio, is_active, token_version FROM users WHERE id = %s",
            (user_id,),
        )
        user = cur.fetchone()

    if not user or not user["is_active"]:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive.")
    if payload.get("tv", 0) != user.get("token_version", 0):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has been revoked.")

    new_access_token = create_access_token({"sub": user["id"], "email": user["email"], "role": user.get("role", "user"), "tv": user.get("token_version", 0)})
    new_refresh_token = create_refresh_token({"sub": user["id"], "tv": user.get("token_version", 0)})

    response.set_cookie(
        key="access_token",
        value=new_access_token,
        httponly=True,
        max_age=60 * 60 * 24 * 7,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )

    return AuthResponse(
        user=UserResponse(**user),
        token=new_access_token,
        refresh_token=new_refresh_token,
    )


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    user_data = {
        "id": current_user["id"],
        "email": current_user["email"],
        "name": current_user["name"],
        "handle": current_user["handle"],
        "role": current_user.get("role", "user"),
        "avatar_url": current_user["avatar_url"],
        "bio": current_user["bio"],
    }
    return {"user": user_data}


@router.post("/logout")
def logout(
    response: Response,
    authorization: Optional[str] = Header(None),
    access_token: Optional[str] = Cookie(None),
    refresh_token: Optional[str] = Cookie(None),
    db: psycopg.Connection = Depends(get_db),
):
    """Revoke every outstanding token for the caller (bumps users.token_version) and clear cookies."""
    bearer = authorization.split(" ", 1)[1] if authorization and authorization.startswith("Bearer ") else None
    for candidate in (bearer, access_token, refresh_token):
        payload = decode_access_token(candidate) if candidate else None
        if payload and "sub" in payload:
            with db.cursor() as cur:
                cur.execute("UPDATE users SET token_version = token_version + 1 WHERE id = %s", (payload["sub"],))
            break
    response.delete_cookie(key="access_token", secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE)
    response.delete_cookie(key="refresh_token", secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE)
    return {"message": "Successfully logged out."}


@router.get("/{provider}/login")
def oauth_login(provider: str, response: Response, db: psycopg.Connection = Depends(get_db)):
    """DEMO-ONLY passwordless sign-in. Disabled unless ENABLE_DEMO_OAUTH=true."""
    if not ENABLE_DEMO_OAUTH:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found.")
    if provider.lower() not in {"google", "apple", "facebook"}:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unknown provider.")
    provider_name = provider.capitalize()
    demo_email = f"{provider.lower()}.user@travelplan.app"

    with db.cursor() as cur:
        cur.execute("SELECT id, email, name, handle, role, avatar_url, bio, token_version FROM users WHERE email = %s", (demo_email,))
        user = cur.fetchone()

        if not user:
            user_id = generate_id()
            hashed_pw = get_password_hash("SocialAuthSecretDemo123!")
            handle = f"@{provider.lower()}_traveler"
            cur.execute(
                """
                INSERT INTO users (id, email, hashed_password, name, handle, role, avatar_url, bio)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, email, name, handle, role, avatar_url, bio, token_version
                """,
                (user_id, demo_email, hashed_pw, f"{provider_name} Traveler", handle, "user", "", "Signed in via OAuth"),
            )
            user = cur.fetchone()

    token = create_access_token({"sub": user["id"], "email": user["email"], "role": user["role"], "tv": user.get("token_version", 0)})
    redirect_res = RedirectResponse(url="/#/home", status_code=status.HTTP_302_FOUND)
    redirect_res.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        max_age=60 * 60 * 24 * 7,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
    )
    return redirect_res
