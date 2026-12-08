from sqlalchemy import Boolean, CheckConstraint, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Korisnik(Base):
    __tablename__ = "korisnik"
    __table_args__ = (
        CheckConstraint(
            "uloga IN ('student', 'nastavnik', 'administrator')",
            name="ck_korisnik_uloga",
        ),
    )

    korisnik_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ime: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    lozinka_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    uloga: Mapped[str] = mapped_column(String(20), nullable=False)
    odobren: Mapped[bool] = mapped_column(Boolean, nullable=False)