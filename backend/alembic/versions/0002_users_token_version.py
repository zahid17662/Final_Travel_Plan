"""Add users.token_version for logout / refresh-token revocation.

Idempotent (IF NOT EXISTS). Existing tokens carry no ``tv`` claim and are treated as
version 0, so nobody is signed out when this migration is applied.

Revision ID: 0002
Revises: 0001
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0")


def downgrade() -> None:
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS token_version")
