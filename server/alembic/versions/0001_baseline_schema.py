"""Baseline schema (17 tables, matches app/db/init_db.py).

Idempotent: every statement uses IF NOT EXISTS, so it is safe to run against a database
that was previously created with ``python -m app.db.init_db``.

Revision ID: 0001
Revises:
"""

from alembic import op

from app.db.init_db import SCHEMA_SQL

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

TABLES_IN_DROP_ORDER = (
    "reports",
    "saved_places",
    "notifications",
    "comments",
    "guide_places",
    "guides",
    "checklist_items",
    "expense_splits",
    "expenses",
    "reservations",
    "trip_places",
    "days",
    "places",
    "trip_destinations",
    "trip_members",
    "trips",
    "users",
)


def upgrade() -> None:
    for statement in (s.strip() for s in SCHEMA_SQL.split(";")):
        if statement:
            op.execute(statement)


def downgrade() -> None:
    for table in TABLES_IN_DROP_ORDER:
        op.execute(f'DROP TABLE IF EXISTS "{table}" CASCADE')
