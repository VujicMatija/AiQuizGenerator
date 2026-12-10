from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import Korisnik
from app.security import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    COOKIE_SECURE,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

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


class UserResponse(BaseModel):
    user_id: int
    name: str
    email: str
    role: Literal["student", "nastavnik", "administrator"]
    approved: bool


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
) -> UserResponse:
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
    return user_response(user)


@router.post("/login", response_model=UserResponse)
def login(
    data: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    email = str(data.email).strip().lower()

    user = db.scalar(
        select(Korisnik).where(Korisnik.email == email)
    )
    if user is None or not verify_password(data.password, user.lozinka_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Pogresan email ili lozinka.",
        )

    if not user.odobren:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Nalog jos nije odobren.",
        )

    token = create_access_token(user.korisnik_id, user.uloga)

    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        expires=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )

    return user_response(user)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> Korisnik:
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Niste prijavljeni.",
        )

    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Neispravan ili istekao JWT token.",
        ) from None

    user = db.get(Korisnik, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Korisnik ne postoji.",
        )

    return user


@router.get("/me", response_model=UserResponse)
def get_me(user: Korisnik = Depends(get_current_user)) -> UserResponse:
    return user_response(user)


@router.post("/logout")
def logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(
        key="access_token",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
    )
    return {"logged_out": True}


def user_response(user: Korisnik) -> UserResponse:
    return UserResponse(
        user_id=user.korisnik_id,
        name=user.ime,
        email=user.email,
        role=user.uloga,
        approved=user.odobren,
    )