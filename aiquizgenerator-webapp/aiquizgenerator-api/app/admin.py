from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db.session import get_db
from app.models.user import Korisnik

router = APIRouter(prefix="/admin", tags=["admin"])


class TeacherResponse(BaseModel):
    user_id: int
    name: str
    email: str
    approved: bool


def get_current_admin(
    user: Korisnik = Depends(get_current_user),
) -> Korisnik:
    if user.uloga != "administrator" or not user.odobren:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Samo odobreni administrator ima pristup.",
        )

    return user


@router.get(
    "/teachers/pending",
    response_model=list[TeacherResponse],
)
def list_pending_teachers(
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> list[TeacherResponse]:
    teachers = db.scalars(
        select(Korisnik)
        .where(
            Korisnik.uloga == "nastavnik",
            Korisnik.odobren.is_(False),
        )
        .order_by(Korisnik.korisnik_id)
    ).all()

    return [
        TeacherResponse(
            user_id=teacher.korisnik_id,
            name=teacher.ime,
            email=teacher.email,
            approved=teacher.odobren,
        )
        for teacher in teachers
    ]


@router.patch(
    "/teachers/{user_id}/approve",
    response_model=TeacherResponse,
)
def approve_teacher(
    user_id: int,
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> TeacherResponse:
    teacher = db.get(Korisnik, user_id)

    if teacher is None or teacher.uloga != "nastavnik":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nastavnik nije pronađen.",
        )

    teacher.odobren = True
    db.commit()
    db.refresh(teacher)

    return TeacherResponse(
        user_id=teacher.korisnik_id,
        name=teacher.ime,
        email=teacher.email,
        approved=teacher.odobren,
    )
    