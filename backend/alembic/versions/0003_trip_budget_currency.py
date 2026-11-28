"""Add trips.budget_target / trips.currency so the planner's Budget pane can persist to the
backend instead of localStorage only.

Idempotent (IF NOT EXISTS). Existing trips get budget_target=0 (no target set yet) and
currency='USD', matching the frontend's current defaults.

Revision ID: 0003
Revises: 0002
"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE trips ADD COLUMN IF NOT EXISTS budget_target NUMERIC(12, 2) NOT NULL DEFAULT 0")
    op.execute("ALTER TABLE trips ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'USD'")


def downgrade() -> None:
    op.execute("ALTER TABLE trips DROP COLUMN IF EXISTS currency")
    op.execute("ALTER TABLE trips DROP COLUMN IF EXISTS budget_target")
