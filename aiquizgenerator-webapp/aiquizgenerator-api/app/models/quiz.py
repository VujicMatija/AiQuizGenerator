from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, func

class Kviz(Base):
    __tablename__ = "kviz"
    __table_args__ = (
        CheckConstraint(
            "status IN ('u_izradi', 'nacrt', 'objavljen', 'neuspelo')",
            name="ck_kviz_status",
        ),
    )

    kviz_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    korisnik_id: Mapped[int] = mapped_column(
        ForeignKey("korisnik.korisnik_id"),
        nullable=False,
    )
    materijal_id: Mapped[int] = mapped_column(
        ForeignKey("materijal.materijal_id"),
        nullable=False,
    )
    naziv: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    datum_kreiranja: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )