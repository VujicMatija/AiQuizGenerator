from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Materijal(Base):
    __tablename__ = "materijal"

    materijal_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    korisnik_id: Mapped[int] = mapped_column(
        ForeignKey("korisnik.korisnik_id"),
        nullable=False,
    )
    naziv: Mapped[str] = mapped_column(String(255), nullable=False)
    tip: Mapped[str] = mapped_column(String(50), nullable=False)
    datum_otpremanja: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )