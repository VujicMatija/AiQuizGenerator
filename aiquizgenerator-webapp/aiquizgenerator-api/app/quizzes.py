import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal, get_db
from app.materials import get_current_teacher
from app.models.material import Materijal
from app.models.question import Pitanje
from app.models.quiz import Kviz
from app.models.user import Korisnik
from app.quiz_generator import MAX_QUESTIONS, QuestionType, generate_questions


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/quizzes", tags=["quizzes"])

QUIZ_STATUSES = ("u_izradi", "nacrt", "objavljen", "neuspelo")


class CreateQuizRequest(BaseModel):
    material_id: int
    name: str = Field(min_length=1, max_length=255)
    question_count: int = Field(ge=1, le=MAX_QUESTIONS)
    question_types: list[QuestionType] = Field(min_length=1, max_length=3)


class QuizSummary(BaseModel):
    quiz_id: int
    name: str
    status: str
    material_id: int
    created_at: datetime
    question_count: int


class QuestionResponse(BaseModel):
    question_id: int
    order: int
    type: str
    text: str
    options: list[str] | None
    correct_answer: str
    explanation: str | None


class QuizDetail(QuizSummary):
    questions: list[QuestionResponse]


def build_quiz(
    quiz_id: int,
    material_id: int,
    owner_id: int,
    count: int,
    types: list[str],
) -> None:
    db = SessionLocal()
    try:
        try:
            questions = generate_questions(material_id, owner_id, count, types)

            for order, question in enumerate(questions, start=1):
                db.add(
                    Pitanje(
                        kviz_id=quiz_id,
                        tip=question.tip,
                        tekst=question.tekst,
                        opcije=question.opcije,
                        tacan_odgovor=question.tacan_odgovor,
                        objasnjenje=question.objasnjenje,
                        redni_broj=order,
                    )
                )

            quiz = db.get(Kviz, quiz_id)
            if quiz is None:
                db.rollback()
                return

            quiz.status = "nacrt"
            db.commit()

        except Exception:
            db.rollback()
            logger.exception("Pravljenje kviza %s nije uspelo.", quiz_id)

            quiz = db.get(Kviz, quiz_id)
            if quiz is not None:
                quiz.status = "neuspelo"
                db.commit()
    finally:
        db.close()


def get_teacher_quiz(db: Session, quiz_id: int, teacher_id: int) -> Kviz:
    quiz = db.scalar(
        select(Kviz).where(
            Kviz.kviz_id == quiz_id,
            Kviz.korisnik_id == teacher_id,
        )
    )
    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kviz nije pronađen.",
        )
    return quiz


def to_summary(quiz: Kviz, question_count: int) -> QuizSummary:
    return QuizSummary(
        quiz_id=quiz.kviz_id,
        name=quiz.naziv,
        status=quiz.status,
        material_id=quiz.materijal_id,
        created_at=quiz.datum_kreiranja,
        question_count=question_count,
    )


@router.post(
    "",
    response_model=QuizSummary,
    status_code=status.HTTP_202_ACCEPTED,
)
def create_quiz(
    request: CreateQuizRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuizSummary:
    if len(set(request.question_types)) != len(request.question_types):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Tipovi pitanja ne smeju da se ponavljaju.",
        )

    material = db.scalar(
        select(Materijal).where(
            Materijal.materijal_id == request.material_id,
            Materijal.korisnik_id == teacher.korisnik_id,
        )
    )
    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materijal nije pronađen.",
        )

    quiz = Kviz(
        korisnik_id=teacher.korisnik_id,
        materijal_id=material.materijal_id,
        naziv=request.name.strip(),
        status="u_izradi",
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)

    background_tasks.add_task(
        build_quiz,
        quiz.kviz_id,
        material.materijal_id,
        teacher.korisnik_id,
        request.question_count,
        list(request.question_types),
    )

    return to_summary(quiz, 0)


@router.get("", response_model=list[QuizSummary])
def list_quizzes(
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> list[QuizSummary]:
    question_count = (
        select(func.count(Pitanje.pitanje_id))
        .where(Pitanje.kviz_id == Kviz.kviz_id)
        .correlate(Kviz)
        .scalar_subquery()
    )

    rows = db.execute(
        select(Kviz, question_count)
        .where(Kviz.korisnik_id == teacher.korisnik_id)
        .order_by(Kviz.datum_kreiranja.desc())
    ).all()

    return [to_summary(quiz, count) for quiz, count in rows]


@router.get("/{quiz_id}", response_model=QuizDetail)
def get_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuizDetail:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)

    questions = db.scalars(
        select(Pitanje)
        .where(Pitanje.kviz_id == quiz.kviz_id)
        .order_by(Pitanje.redni_broj)
    ).all()

    return QuizDetail(
        **to_summary(quiz, len(questions)).model_dump(),
        questions=[
            QuestionResponse(
                question_id=q.pitanje_id,
                order=q.redni_broj,
                type=q.tip,
                text=q.tekst,
                options=q.opcije,
                correct_answer=q.tacan_odgovor,
                explanation=q.objasnjenje,
            )
            for q in questions
        ],
    )