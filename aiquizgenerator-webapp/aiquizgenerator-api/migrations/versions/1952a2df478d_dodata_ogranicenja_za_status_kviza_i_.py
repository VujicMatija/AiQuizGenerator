"""dodata ogranicenja za status kviza i tip pitanja

Revision ID: 1952a2df478d
Revises: b4c57d721a08
Create Date: 2026-12-15 13:31:30.703916

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1952a2df478d'
down_revision: Union[str, Sequence[str], None] = 'b4c57d721a08'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_check_constraint(
        "ck_kviz_status",
        "kviz",
        "status IN ('u_izradi', 'nacrt', 'objavljen', 'neuspelo')",
    )
    op.create_check_constraint(
        "ck_pitanje_tip",
        "pitanje",
        "tip IN ('visestruki_izbor', 'tacno_netacno', 'kratak_odgovor')",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_pitanje_tip", "pitanje", type_="check")
    op.drop_constraint("ck_kviz_status", "kviz", type_="check")