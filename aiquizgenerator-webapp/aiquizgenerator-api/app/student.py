import re
import unicodedata
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db.session import get_db
from app.models.answer import Odgovor
from app.models.attempt import Pokusaj
from app.models.question import Pitanje
from app.models.quiz import Kviz
from app.models.user import Korisnik


router = APIRouter(prefix="/student", tags=["student"])


# ---------- Pydantic modeli ----------

class PublishedQuiz(BaseModel):
    quiz_id: int
    name: str
    teacher_name: str
    question_count: int
    created_at: datetime


class StudentQuestion(BaseModel):
    question_id: int
    order: int
    type: str
    text: str
    options: list[str] | None


class StudentQuiz(BaseModel):
    quiz_id: int
    name: str
    questions: list[StudentQuestion]


class AnswerInput(BaseModel):
    question_id: int
    answer: str = Field(max_length=500)


class SubmitAttemptRequest(BaseModel):
    answers: list[AnswerInput] = Field(max_length=100)


class QuestionResult(BaseModel):
    question_id: int
    order: int
    type: str
    text: str
    options: list[str] | None
    your_answer: str | None
    correct_answer: str
    correct: bool
    explanation: str | None


class AttemptSummary(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_name: str
    points: int
    max_points: int
    submitted_at: datetime


class AttemptResult(AttemptSummary):
    questions: list[QuestionResult]


# ---------- Pomocne funkcije ----------

def get_current_student(
    user: Korisnik = Depends(get_current_user),
) -> Korisnik:
    if user.uloga != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ova radnja je dostupna samo studentima.",
        )
    return user


def normalize_text(value: str) -> str:
    text = value.strip().lower().replace("đ", "dj")
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    text = re.sub(r"\s+", " ", text)
    return text.rstrip(".!?,;:")


def is_correct(question: Pitanje, answer: str) -> bool:
    if question.tip == "kratak_odgovor":
        return normalize_text(answer) == normalize_text(question.tacan_odgovor)
    return answer.strip() == question.tacan_odgovor.strip()


def get_published_quiz(db: Session, quiz_id: int) -> Kviz:
    quiz = db.scalar(
        select(Kviz).where(Kviz.kviz_id == quiz_id, Kviz.status == "objavljen")
    )
    if quiz is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kviz nije pronađen ili nije objavljen.",
        )
    return quiz


def get_quiz_questions(db: Session, quiz_id: int) -> list[Pitanje]:
    return list(
        db.scalars(
            select(Pitanje)
            .where(Pitanje.kviz_id == quiz_id)
            .order_by(Pitanje.redni_broj)
        ).all()
    )


def build_attempt_result(db: Session, attempt: Pokusaj) -> AttemptResult:
    quiz = db.get(Kviz, attempt.kviz_id)
    questions = get_quiz_questions(db, attempt.kviz_id)
    answers = {
        answer.pitanje_id: answer
        for answer in db.scalars(
            select(Odgovor).where(Odgovor.pokusaj_id == attempt.pokusaj_id)
        ).all()
    }

    return AttemptResult(
        attempt_id=attempt.pokusaj_id,
        quiz_id=attempt.kviz_id,
        quiz_name=quiz.naziv if quiz else "Obrisan kviz",
        points=attempt.poeni,
        max_points=len(questions),
        submitted_at=attempt.datum_predaje,
        questions=[
            QuestionResult(
                question_id=q.pitanje_id,
                order=q.redni_broj,
                type=q.tip,
                text=q.tekst,
                options=q.opcije,
                your_answer=answers[q.pitanje_id].odgovor if q.pitanje_id in answers else None,
                correct_answer=q.tacan_odgovor,
                correct=answers[q.pitanje_id].tacan if q.pitanje_id in answers else False,
                explanation=q.objasnjenje,
            )
            for q in questions
        ],
    )


# ---------- Rute ----------

@router.get("/quizzes", response_model=list[PublishedQuiz])
def list_published_quizzes(
    db: Session = Depends(get_db),
    student: Korisnik = Depends(get_current_student),
) -> list[PublishedQuiz]:
    question_count = (
        select(func.count(Pitanje.pitanje_id))
        .where(Pitanje.kviz_id == Kviz.kviz_id)
        .correlate(Kviz)
        .scalar_subquery()
    )

    rows = db.execute(
        select(Kviz, Korisnik.ime, question_count)
        .join(Korisnik, Korisnik.korisnik_id == Kviz.korisnik_id)
        .where(Kviz.status == "objavljen")
        .order_by(Kviz.datum_kreiranja.desc())
    ).all()

    return [
        PublishedQuiz(
            quiz_id=quiz.kviz_id,
            name=quiz.naziv,
            teacher_name=teacher_name,
            question_count=count,
            created_at=quiz.datum_kreiranja,
        )
        for quiz, teacher_name, count in rows
    ]


@router.get("/quizzes/{quiz_id}", response_model=StudentQuiz)
def get_quiz_for_solving(
    quiz_id: int,
    db: Session = Depends(get_db),
    student: Korisnik = Depends(get_current_student),
) -> StudentQuiz:
    quiz = get_published_quiz(db, quiz_id)

    return StudentQuiz(
        quiz_id=quiz.kviz_id,
        name=quiz.naziv,
        questions=[
            StudentQuestion(
                question_id=q.pitanje_id,
                order=q.redni_broj,
                type=q.tip,
                text=q.tekst,
                options=q.opcije,
            )
            for q in get_quiz_questions(db, quiz.kviz_id)
        ],
    )


@router.post(
    "/quizzes/{quiz_id}/attempts",
    response_model=AttemptResult,
    status_code=status.HTTP_201_CREATED,
)
def submit_attempt(
    quiz_id: int,
    request: SubmitAttemptRequest,
    db: Session = Depends(get_db),
    student: Korisnik = Depends(get_current_student),
) -> AttemptResult:
    quiz = get_published_quiz(db, quiz_id)
    questions = {q.pitanje_id: q for q in get_quiz_questions(db, quiz.kviz_id)}

    submitted: dict[int, str] = {}
    for item in request.answers:
        if item.question_id not in questions:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Odgovor se odnosi na pitanje koje nije u ovom kvizu.",
            )
        if item.question_id in submitted:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Isto pitanje je odgovoreno više puta.",
            )
        if item.answer.strip():
            submitted[item.question_id] = item.answer.strip()

    graded = {
        question_id: is_correct(questions[question_id], answer)
        for question_id, answer in submitted.items()
    }

    attempt = Pokusaj(
        korisnik_id=student.korisnik_id,
        kviz_id=quiz.kviz_id,
        poeni=sum(graded.values()),
    )

    try:
        db.add(attempt)
        db.flush()

        for question_id, answer in submitted.items():
            db.add(
                Odgovor(
                    pokusaj_id=attempt.pokusaj_id,
                    pitanje_id=question_id,
                    odgovor=answer,
                    tacan=graded[question_id],
                )
            )

        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(attempt)
    return build_attempt_result(db, attempt)


@router.get("/attempts", response_model=list[AttemptSummary])
def list_my_attempts(
    db: Session = Depends(get_db),
    student: Korisnik = Depends(get_current_student),
) -> list[AttemptSummary]:
    question_count = (
        select(func.count(Pitanje.pitanje_id))
        .where(Pitanje.kviz_id == Pokusaj.kviz_id)
        .correlate(Pokusaj)
        .scalar_subquery()
    )

    rows = db.execute(
        select(Pokusaj, Kviz.naziv, question_count)
        .join(Kviz, Kviz.kviz_id == Pokusaj.kviz_id)
        .where(Pokusaj.korisnik_id == student.korisnik_id)
        .order_by(Pokusaj.datum_predaje.desc())
    ).all()

    return [
        AttemptSummary(
            attempt_id=attempt.pokusaj_id,
            quiz_id=attempt.kviz_id,
            quiz_name=quiz_name,
            points=attempt.poeni,
            max_points=max_points,
            submitted_at=attempt.datum_predaje,
        )
        for attempt, quiz_name, max_points in rows
    ]


@router.get("/attempts/{attempt_id}", response_model=AttemptResult)
def get_my_attempt(
    attempt_id: int,
    db: Session = Depends(get_db),
    student: Korisnik = Depends(get_current_student),
) -> AttemptResult:
    attempt = db.scalar(
        select(Pokusaj).where(
            Pokusaj.pokusaj_id == attempt_id,
            Pokusaj.korisnik_id == student.korisnik_id,
        )
    )
    if attempt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pokušaj nije pronađen.",
        )

    return build_attempt_result(db, attempt)