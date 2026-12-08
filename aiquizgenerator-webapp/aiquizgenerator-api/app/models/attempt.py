from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Pokusaj(Base):
    __tablename__ = "pokusaj"

    pokusaj_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    korisnik_id: Mapped[int] = mapped_column(
        ForeignKey("korisnik.korisnik_id"),
        nullable=False,
    )
    kviz_id: Mapped[int] = mapped_column(
        ForeignKey("kviz.kviz_id"),
        nullable=False,
    )
    poeni: Mapped[int] = mapped_column(Integer, nullable=False)
    datum_predaje: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )