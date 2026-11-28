"""Backfill checklist_items.text/"group"/done on a table created before they existed.

Discovered while hydrating the planner's Checklist pane against a real dev database whose
checklist_items table predates these columns (it only had title/is_completed). Idempotent.

Revision ID: 0004
Revises: 0003
"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS text VARCHAR(255)")
    op.execute('ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS "group" VARCHAR(50) DEFAULT \'General\'')
    op.execute("ALTER TABLE checklist_items ADD COLUMN IF NOT EXISTS done BOOLEAN DEFAULT FALSE")
    op.execute("UPDATE checklist_items SET text = title WHERE text IS NULL AND title IS NOT NULL")
    op.execute("UPDATE checklist_items SET done = is_completed WHERE done IS NULL AND is_completed IS NOT NULL")


def downgrade() -> None:
    op.execute("ALTER TABLE checklist_items DROP COLUMN IF EXISTS done")
    op.execute('ALTER TABLE checklist_items DROP COLUMN IF EXISTS "group"')
    op.execute("ALTER TABLE checklist_items DROP COLUMN IF EXISTS text")
