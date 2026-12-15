from typing import Optional

from sqlalchemy import ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from sqlalchemy import CheckConstraint, ForeignKey, Integer, JSON, String, Text

class Pitanje(Base):
    __tablename__ = "pitanje"
    __table_args__ = (
        CheckConstraint(
            "tip IN ('visestruki_izbor', 'tacno_netacno', 'kratak_odgovor')",
            name="ck_pitanje_tip",
        ),
    )
    pitanje_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kviz_id: Mapped[int] = mapped_column(
        ForeignKey("kviz.kviz_id"),
        nullable=False,
    )
    tip: Mapped[str] = mapped_column(String(30), nullable=False)
    tekst: Mapped[str] = mapped_column(Text, nullable=False)
    opcije: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    tacan_odgovor: Mapped[str] = mapped_column(Text, nullable=False)
    objasnjenje: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    redni_broj: Mapped[int] = mapped_column(Integer, nullable=False)