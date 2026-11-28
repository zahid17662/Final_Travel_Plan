"""Provision (or promote) the platform administrator.

Usage (from ``backend/``)::

    ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='a-long-unique-passphrase' python -m app.db.seed_admin

Credentials are read from the environment only -- there is deliberately no default
administrator account. Re-running updates the password and keeps the role as ``admin``.
"""

import os
import sys

import psycopg

from app.core.config import DATABASE_URL
from app.core.security import generate_id, get_password_hash

MIN_PASSWORD_LENGTH = 12
CONN_STR = DATABASE_URL.replace("postgresql+psycopg://", "postgresql://")


def seed_admin(email: str, password: str, name: str) -> str:
    """Create the admin or promote/reset an existing user. Returns "created" or "updated"."""
    email = email.strip().lower()
    hashed = get_password_hash(password)
    with psycopg.connect(CONN_STR) as conn, conn.cursor() as cur:
        cur.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cur.fetchone():
            cur.execute(
                "UPDATE users SET role = 'admin', is_active = TRUE, hashed_password = %s WHERE email = %s",
                (hashed, email),
            )
            return "updated"
        handle = "@" + ("".join(ch for ch in name.lower() if ch.isalnum()) or "admin")
        cur.execute(
            """
            INSERT INTO users (id, email, hashed_password, name, handle, role, avatar_url, bio)
            VALUES (%s, %s, %s, %s, %s, 'admin', '', 'Platform administrator')
            """,
            (generate_id(), email, hashed, name, handle),
        )
        return "created"


def main() -> int:
    email = os.getenv("ADMIN_EMAIL", "").strip()
    password = os.getenv("ADMIN_PASSWORD", "")
    name = os.getenv("ADMIN_NAME", "Administrator").strip() or "Administrator"

    if "@" not in email:
        print("ERROR: set ADMIN_EMAIL to a valid email address.", file=sys.stderr)
        return 2
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"ERROR: ADMIN_PASSWORD must be at least {MIN_PASSWORD_LENGTH} characters.", file=sys.stderr)
        return 2

    result = seed_admin(email, password, name)
    print(f"Administrator {email} {result}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
