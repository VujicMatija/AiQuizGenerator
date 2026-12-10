from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import Korisnik
from app.security import hash_password

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Literal["student", "nastavnik"]

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        name = value.strip()
        if not name:
            raise ValueError("Ime je obavezno.")
        return name


class RegisterResponse(BaseModel):
    user_id: int
    name: str
    email: str
    role: Literal["student", "nastavnik"]
    approved: bool


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
) -> RegisterResponse:
    email = str(data.email).strip().lower()

    existing_user = db.scalar(
        select(Korisnik).where(Korisnik.email == email)
    )
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email adresa je vec registrovana.",
        )

    user = Korisnik(
        ime=data.name,
        email=email,
        lozinka_hash=hash_password(data.password),
        uloga=data.role,
        odobren=data.role == "student",
    )
    db.add(user)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if getattr(exc.orig, "sqlstate", None) == "23505":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email adresa je vec registrovana.",
            ) from exc
        raise

    db.refresh(user)

    return RegisterResponse(
        user_id=user.korisnik_id,
        name=user.ime,
        email=user.email,
        role=user.uloga,
        approved=user.odobren,
    )