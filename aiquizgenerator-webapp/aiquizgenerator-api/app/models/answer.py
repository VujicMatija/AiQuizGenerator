from sqlalchemy import Boolean, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Odgovor(Base):
    __tablename__ = "odgovor"

    odgovor_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    pokusaj_id: Mapped[int] = mapped_column(
        ForeignKey("pokusaj.pokusaj_id"),
        nullable=False,
    )
    pitanje_id: Mapped[int] = mapped_column(
        ForeignKey("pitanje.pitanje_id"),
        nullable=False,
    )
    odgovor: Mapped[str] = mapped_column(Text, nullable=False)
    tacan: Mapped[bool] = mapped_column(Boolean, nullable=False)