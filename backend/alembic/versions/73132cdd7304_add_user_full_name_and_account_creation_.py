"""Add user full name and account creation timestamp

Revision ID: 73132cdd7304
Revises: 3043237474ce
Create Date: 2026-12-23 23:04:55.739152

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision: str = "73132cdd7304"
down_revision: Union[str, Sequence[str], None] = "3043237474ce"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add profile fields while preserving existing user data."""

    # Add optional full name
    op.add_column(
        "users",
        sa.Column(
            "full_name",
            sa.String(length=100),
            nullable=True,
        ),
    )

    # Keep creation dates unknown for existing accounts
    op.add_column(
        "users",
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    # Set automatic timestamps for future registrations
    op.alter_column(
        "users",
        "created_at",
        existing_type=sa.DateTime(timezone=True),
        server_default=sa.text("now()"),
        existing_nullable=True,
    )


def downgrade() -> None:
    """Remove profile fields."""

    op.drop_column("users", "created_at")
    op.drop_column("users", "full_name")