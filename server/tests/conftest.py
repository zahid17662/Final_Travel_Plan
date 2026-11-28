"""Hermetic test configuration.

Runs before any ``app`` module is imported, so the test suite NEVER reads the developer's
real ``.env`` and can never touch the production/Neon database.
"""

import os

os.environ["ENVIRONMENT"] = "development"
os.environ["DATABASE_URL"] = "postgresql://test:test@127.0.0.1:1/test"
os.environ["SECRET_KEY"] = "pytest-only-secret-key-0123456789-abcdefghij"
os.environ["ALGORITHM"] = "HS256"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
for _name in ("COOKIE_SECURE", "COOKIE_SAMESITE", "ENABLE_DEMO_OAUTH", "ENABLE_API_DOCS", "DATABASE_URL_DIRECT"):
    os.environ.pop(_name, None)
