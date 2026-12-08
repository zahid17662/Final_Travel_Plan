import os

from dotenv import load_dotenv

load_dotenv()

_ALLOWED_JWT_ALGORITHMS = frozenset({"HS256", "HS384", "HS512"})
_MIN_PRODUCTION_SECRET_LENGTH = 32
_TRUE_VALUES = frozenset({"1", "true", "yes", "on"})


def _require_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(
            f"Required environment variable {name} is not set. "
            "Copy backend/.env.example to backend/.env and fill it in."
        )
    return value


def _env_flag(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in _TRUE_VALUES


ENVIRONMENT = os.getenv("ENVIRONMENT", "development").strip().lower()
IS_PRODUCTION = ENVIRONMENT == "production"

DATABASE_URL = _require_env("DATABASE_URL")
SECRET_KEY = _require_env("SECRET_KEY")
ALGORITHM = _require_env("ALGORITHM") if IS_PRODUCTION else os.getenv("ALGORITHM", "HS256")

if ALGORITHM not in _ALLOWED_JWT_ALGORITHMS:
    raise RuntimeError(f"ALGORITHM must be one of {sorted(_ALLOWED_JWT_ALGORITHMS)}, got {ALGORITHM!r}.")

if IS_PRODUCTION and len(SECRET_KEY) < _MIN_PRODUCTION_SECRET_LENGTH:
    raise RuntimeError(
        f"SECRET_KEY must be at least {_MIN_PRODUCTION_SECRET_LENGTH} characters in production. "
        'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(48))"'
    )

ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:8443,http://localhost:5173").split(",")
    if origin.strip()
]
if "*" in CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must list explicit origins; '*' is not allowed with credentialed requests.")
if IS_PRODUCTION and not CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must be set to your frontend origin(s) in production.")

# Cookies are only sent over HTTPS when this is on. Defaults to on in production.
COOKIE_SECURE = _env_flag("COOKIE_SECURE", default=IS_PRODUCTION)
# Cross-site frontend/backend deployments (e.g. Vercel + Render) need SameSite=None (requires COOKIE_SECURE).
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "none" if IS_PRODUCTION else "lax").strip().lower()

# The /auth/{provider}/login endpoint is a passwordless DEMO flow. Never enable it in production.
ENABLE_DEMO_OAUTH = _env_flag("ENABLE_DEMO_OAUTH", default=False)
# Public OAuth client ID for "Continue with Google". Same value as the frontend's VITE_GOOGLE_CLIENT_ID.
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
# Swagger/ReDoc exposure.
ENABLE_API_DOCS = _env_flag("ENABLE_API_DOCS", default=not IS_PRODUCTION)

# Optional: powers the AI Assistant (server/app/services/ai_assistant.py). Without it the
# /ai-assist endpoint returns 502 rather than failing app startup.
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip() or "gemini-3.1-flash-lite"
