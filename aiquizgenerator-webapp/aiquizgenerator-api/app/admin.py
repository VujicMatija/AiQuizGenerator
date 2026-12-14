from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db.session import get_db
from app.materials import delete_material_record
from app.models.attempt import Pokusaj
from app.models.material import Materijal
from app.models.question import Pitanje
from app.models.quiz import Kviz
from app.models.user import Korisnik
from app.quizzes import delete_quiz_cascade

router = APIRouter(prefix="/admin", tags=["admin"])


class TeacherResponse(BaseModel):
    user_id: int
    name: str
    email: str
    approved: bool


class AdminQuiz(BaseModel):
    quiz_id: int
    name: str
    status: str
    teacher_name: str
    material_name: str | None
    question_count: int
    attempt_count: int
    created_at: datetime


class AdminMaterial(BaseModel):
    material_id: int
    name: str
    type: str
    owner_name: str
    quiz_count: int
    uploaded_at: datetime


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


@router.delete("/teachers/{user_id}")
def reject_teacher(
    user_id: int,
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> dict[str, bool]:
    teacher = db.get(Korisnik, user_id)

    if teacher is None or teacher.uloga != "nastavnik":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nastavnik nije pronađen.",
        )
    if teacher.odobren:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Odobren nastavnik se ne može odbiti.",
        )

    db.delete(teacher)
    db.commit()
    return {"deleted": True}


@router.get("/quizzes", response_model=list[AdminQuiz])
def list_all_quizzes(
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> list[AdminQuiz]:
    question_count = (
        select(func.count(Pitanje.pitanje_id))
        .where(Pitanje.kviz_id == Kviz.kviz_id)
        .correlate(Kviz)
        .scalar_subquery()
    )
    attempt_count = (
        select(func.count(Pokusaj.pokusaj_id))
        .where(Pokusaj.kviz_id == Kviz.kviz_id)
        .correlate(Kviz)
        .scalar_subquery()
    )

    rows = db.execute(
        select(Kviz, Korisnik.ime, Materijal.naziv, question_count, attempt_count)
        .join(Korisnik, Korisnik.korisnik_id == Kviz.korisnik_id)
        .outerjoin(Materijal, Materijal.materijal_id == Kviz.materijal_id)
        .order_by(Kviz.datum_kreiranja.desc())
    ).all()

    return [
        AdminQuiz(
            quiz_id=quiz.kviz_id,
            name=quiz.naziv,
            status=quiz.status,
            teacher_name=teacher_name,
            material_name=material_name,
            question_count=questions,
            attempt_count=attempts,
            created_at=quiz.datum_kreiranja,
        )
        for quiz, teacher_name, material_name, questions, attempts in rows
    ]


@router.delete("/quizzes/{quiz_id}")
def admin_delete_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> dict[str, bool]:
    quiz = db.get(Kviz, quiz_id)
    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kviz nije pronađen.",
        )

    delete_quiz_cascade(db, quiz)
    return {"deleted": True}


@router.get("/materials", response_model=list[AdminMaterial])
def list_all_materials(
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> list[AdminMaterial]:
    quiz_count = (
        select(func.count(Kviz.kviz_id))
        .where(Kviz.materijal_id == Materijal.materijal_id)
        .correlate(Materijal)
        .scalar_subquery()
    )

    rows = db.execute(
        select(Materijal, Korisnik.ime, quiz_count)
        .join(Korisnik, Korisnik.korisnik_id == Materijal.korisnik_id)
        .order_by(Materijal.datum_otpremanja.desc())
    ).all()

    return [
        AdminMaterial(
            material_id=material.materijal_id,
            name=material.naziv,
            type=material.tip,
            owner_name=owner_name,
            quiz_count=quizzes,
            uploaded_at=material.datum_otpremanja,
        )
        for material, owner_name, quizzes in rows
    ]


@router.delete("/materials/{material_id}")
def admin_delete_material(
    material_id: int,
    db: Session = Depends(get_db),
    admin: Korisnik = Depends(get_current_admin),
) -> dict[str, bool]:
    material = db.get(Materijal, material_id)
    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materijal nije pronađen.",
        )

    delete_material_record(db, material)
    return {"deleted": True}
