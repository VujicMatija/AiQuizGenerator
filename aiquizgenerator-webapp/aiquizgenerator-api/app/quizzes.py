import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal, get_db
from app.materials import get_current_teacher
from app.models.answer import Odgovor
from app.models.attempt import Pokusaj
from app.models.material import Materijal
from app.models.question import Pitanje
from app.models.quiz import Kviz
from app.models.user import Korisnik
from app.quiz_generator import (
    MAX_QUESTIONS,
    QuestionType,
    generate_questions,
    normalize_answer,
)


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


class RetryQuizRequest(BaseModel):
    question_count: int = Field(ge=1, le=MAX_QUESTIONS)
    question_types: list[QuestionType] = Field(min_length=1, max_length=3)


@router.post(
    "/{quiz_id}/retry",
    response_model=QuizSummary,
    status_code=status.HTTP_202_ACCEPTED,
)
def retry_quiz(
    quiz_id: int,
    request: RetryQuizRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuizSummary:
    if len(set(request.question_types)) != len(request.question_types):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Tipovi pitanja ne smeju da se ponavljaju.",
        )

    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    if quiz.status != "neuspelo":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ponovo se može pokrenuti samo kviz čije pravljenje nije uspelo.",
        )

    db.execute(delete(Pitanje).where(Pitanje.kviz_id == quiz.kviz_id))
    quiz.status = "u_izradi"
    db.commit()
    db.refresh(quiz)

    background_tasks.add_task(
        build_quiz,
        quiz.kviz_id,
        quiz.materijal_id,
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
    

class QuestionInput(BaseModel):
    type: QuestionType
    text: str = Field(min_length=5, max_length=2000)
    options: list[str] | None = None
    correct_answer: str = Field(min_length=1, max_length=500)
    explanation: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def check_by_type(self) -> "QuestionInput":
        self.text = self.text.strip()
        self.options, self.correct_answer = normalize_answer(
            self.type, self.options, self.correct_answer
        )
        if self.explanation is not None:
            self.explanation = self.explanation.strip() or None
        return self


def require_draft(quiz: Kviz) -> None:
    if quiz.status != "nacrt":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Menjati se može samo kviz koji je u statusu nacrta.",
        )


def get_quiz_question(db: Session, quiz_id: int, question_id: int) -> Pitanje:
    question = db.scalar(
        select(Pitanje).where(
            Pitanje.pitanje_id == question_id,
            Pitanje.kviz_id == quiz_id,
        )
    )
    if question is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pitanje nije pronađeno.",
        )
    return question


def to_question_response(question: Pitanje) -> QuestionResponse:
    return QuestionResponse(
        question_id=question.pitanje_id,
        order=question.redni_broj,
        type=question.tip,
        text=question.tekst,
        options=question.opcije,
        correct_answer=question.tacan_odgovor,
        explanation=question.objasnjenje,
    )


@router.post(
    "/{quiz_id}/questions",
    response_model=QuestionResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_question(
    quiz_id: int,
    data: QuestionInput,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuestionResponse:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    require_draft(quiz)

    last_order = db.scalar(
        select(func.max(Pitanje.redni_broj)).where(Pitanje.kviz_id == quiz_id)
    )

    question = Pitanje(
        kviz_id=quiz_id,
        tip=data.type,
        tekst=data.text,
        opcije=data.options,
        tacan_odgovor=data.correct_answer,
        objasnjenje=data.explanation,
        redni_broj=(last_order or 0) + 1,
    )
    db.add(question)
    db.commit()
    db.refresh(question)

    return to_question_response(question)


@router.put(
    "/{quiz_id}/questions/{question_id}",
    response_model=QuestionResponse,
)
def update_question(
    quiz_id: int,
    question_id: int,
    data: QuestionInput,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuestionResponse:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    require_draft(quiz)
    question = get_quiz_question(db, quiz_id, question_id)

    question.tip = data.type
    question.tekst = data.text
    question.opcije = data.options
    question.tacan_odgovor = data.correct_answer
    question.objasnjenje = data.explanation
    db.commit()
    db.refresh(question)

    return to_question_response(question)


@router.delete("/{quiz_id}/questions/{question_id}")
def delete_question(
    quiz_id: int,
    question_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> dict[str, bool]:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    require_draft(quiz)
    question = get_quiz_question(db, quiz_id, question_id)

    db.delete(question)
    db.flush()

    remaining = db.scalars(
        select(Pitanje)
        .where(Pitanje.kviz_id == quiz_id)
        .order_by(Pitanje.redni_broj)
    ).all()
    for order, item in enumerate(remaining, start=1):
        item.redni_broj = order

    db.commit()
    return {"deleted": True}


def delete_quiz_cascade(db: Session, quiz: Kviz) -> None:
    attempt_ids = select(Pokusaj.pokusaj_id).where(Pokusaj.kviz_id == quiz.kviz_id)

    try:
        db.execute(delete(Odgovor).where(Odgovor.pokusaj_id.in_(attempt_ids)))
        db.execute(delete(Pokusaj).where(Pokusaj.kviz_id == quiz.kviz_id))
        db.execute(delete(Pitanje).where(Pitanje.kviz_id == quiz.kviz_id))
        db.delete(quiz)
        db.commit()
    except Exception:
        db.rollback()
        raise


@router.delete("/{quiz_id}")
def delete_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> dict[str, bool]:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    delete_quiz_cascade(db, quiz)
    return {"deleted": True}


@router.patch("/{quiz_id}/publish", response_model=QuizSummary)
def publish_quiz(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuizSummary:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)
    require_draft(quiz)

    question_count = db.scalar(
        select(func.count(Pitanje.pitanje_id)).where(Pitanje.kviz_id == quiz_id)
    ) or 0
    if question_count == 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Kviz mora imati bar jedno pitanje da bi bio objavljen.",
        )

    quiz.status = "objavljen"
    db.commit()
    db.refresh(quiz)

    return to_summary(quiz, question_count)


class QuestionStat(BaseModel):
    question_id: int
    order: int
    text: str
    correct_count: int
    wrong_count: int
    error_rate: float


class QuizStats(BaseModel):
    quiz_id: int
    attempt_count: int
    student_count: int
    max_points: int
    average_points: float
    average_percent: float
    questions: list[QuestionStat]


@router.get("/{quiz_id}/stats", response_model=QuizStats)
def get_quiz_stats(
    quiz_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> QuizStats:
    quiz = get_teacher_quiz(db, quiz_id, teacher.korisnik_id)

    questions = db.scalars(
        select(Pitanje)
        .where(Pitanje.kviz_id == quiz.kviz_id)
        .order_by(Pitanje.redni_broj)
    ).all()

    attempt_count, student_count, average = db.execute(
        select(
            func.count(Pokusaj.pokusaj_id),
            func.count(func.distinct(Pokusaj.korisnik_id)),
            func.avg(Pokusaj.poeni),
        ).where(Pokusaj.kviz_id == quiz.kviz_id)
    ).one()

    correct_by_question: dict[int, int] = dict(
        db.execute(
            select(Odgovor.pitanje_id, func.count(Odgovor.odgovor_id))
            .join(Pokusaj, Pokusaj.pokusaj_id == Odgovor.pokusaj_id)
            .where(Pokusaj.kviz_id == quiz.kviz_id, Odgovor.tacan.is_(True))
            .group_by(Odgovor.pitanje_id)
        ).all()
    )

    max_points = len(questions)
    average_points = round(float(average or 0), 2)

    question_stats = []
    for question in questions:
        correct = correct_by_question.get(question.pitanje_id, 0)
        wrong = attempt_count - correct
        question_stats.append(
            QuestionStat(
                question_id=question.pitanje_id,
                order=question.redni_broj,
                text=question.tekst,
                correct_count=correct,
                wrong_count=wrong,
                error_rate=round(wrong / attempt_count * 100, 1) if attempt_count else 0.0,
            )
        )

    question_stats.sort(key=lambda stat: (-stat.error_rate, stat.order))

    return QuizStats(
        quiz_id=quiz.kviz_id,
        attempt_count=attempt_count,
        student_count=student_count,
        max_points=max_points,
        average_points=average_points,
        average_percent=round(average_points / max_points * 100, 1) if max_points else 0.0,
        questions=question_stats,
    )
