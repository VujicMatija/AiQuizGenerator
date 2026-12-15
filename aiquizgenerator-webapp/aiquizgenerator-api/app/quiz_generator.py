import json
import os
from typing import Literal
from urllib.error import URLError
from urllib.request import Request, urlopen

from pydantic import BaseModel, Field, ValidationError, model_validator

from app.vector_store import get_material_chunks


OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_CHAT_URL = f"{OLLAMA_URL}/api/chat"
GENERATION_MODEL = os.getenv("GENERATION_MODEL", "qwen2.5:7b")
MAX_CHUNKS = 8
MAX_ATTEMPTS = 2
MAX_QUESTIONS = 20
REQUEST_TIMEOUT_SECONDS = 600

QuestionType = Literal["visestruki_izbor", "tacno_netacno", "kratak_odgovor"]
QUESTION_TYPES: tuple[str, ...] = ("visestruki_izbor", "tacno_netacno", "kratak_odgovor")
TRUE_FALSE_OPTIONS = ["Tačno", "Netačno"]

TYPE_INSTRUCTIONS = {
    "visestruki_izbor": (
        'tip "visestruki_izbor": tačno 4 različita ponuđena odgovora u "opcije", '
        '"tacan_odgovor" je doslovno jedan od njih'
    ),
    "tacno_netacno": (
        'tip "tacno_netacno": "tekst" je tvrdnja, "opcije" su ["Tačno", "Netačno"], '
        '"tacan_odgovor" je "Tačno" ili "Netačno"'
    ),
    "kratak_odgovor": (
        'tip "kratak_odgovor": "opcije" je null, '
        '"tacan_odgovor" je kratak odgovor od 1 do 5 reči'
    ),
}


class QuizGenerationError(Exception):
    pass

def normalize_answer(
    tip: str,
    opcije: list[str] | None,
    tacan_odgovor: str,
) -> tuple[list[str] | None, str]:
    answer = tacan_odgovor.strip()

    if tip == "visestruki_izbor":
        options = [option.strip() for option in opcije or []]
        if len(options) != 4 or len(set(options)) != 4 or not all(options):
            raise ValueError("Potrebne su tačno 4 različite opcije.")
        if answer not in options:
            raise ValueError("Tačan odgovor mora biti jedna od opcija.")
        return options, answer

    if tip == "tacno_netacno":
        lowered = answer.lower()
        if lowered.startswith("ta"):
            return list(TRUE_FALSE_OPTIONS), "Tačno"
        if lowered.startswith("ne"):
            return list(TRUE_FALSE_OPTIONS), "Netačno"
        raise ValueError("Odgovor mora biti Tačno ili Netačno.")

    if not answer:
        raise ValueError("Tačan odgovor ne sme biti prazan.")
    return None, answer

class GeneratedQuestion(BaseModel):
    tip: QuestionType
    tekst: str = Field(min_length=5)
    opcije: list[str] | None 
    tacan_odgovor: str = Field(min_length=1)
    objasnjenje: str = Field(min_length=5)

    @model_validator(mode="after")
    def check_by_type(self) -> "GeneratedQuestion":
        self.opcije, self.tacan_odgovor = normalize_answer(
            self.tip, self.opcije, self.tacan_odgovor
        )
        return self


class GeneratedQuiz(BaseModel):
    pitanja: list[GeneratedQuestion]




def select_chunks(chunks: list[str]) -> list[str]:
    if len(chunks) <= MAX_CHUNKS:
        return chunks

    step = len(chunks) / MAX_CHUNKS
    return [chunks[int(index * step)] for index in range(MAX_CHUNKS)]


def split_counts(count: int, types: list[str]) -> dict[str, int]:
    base, rest = divmod(count, len(types))
    counts = {
        question_type: base + (1 if index < rest else 0)
        for index, question_type in enumerate(types)
    }
    return {question_type: n for question_type, n in counts.items() if n > 0}


def build_messages(chunks: list[str], counts: dict[str, int]) -> list[dict[str, str]]:
    material = "\n\n---\n\n".join(chunks)
    requested = "\n".join(
        f"- {n} pitanja, {TYPE_INSTRUCTIONS[question_type]}"
        for question_type, n in counts.items()
    )

    system = (
        "Ti si asistent koji nastavnicima pravi pitanja za kviz. "
        "Pišeš isključivo na srpskom jeziku, latinicom. "
        "Pitanja zasnivaš samo na datom materijalu i ne izmišljaš činjenice. "
        "Odgovaraš isključivo JSON objektom."
    )
    user = (
        f"Napravi pitanja na osnovu materijala ispod.\n\n"
        f"Potrebno:\n{requested}\n\n"
        "Za svako pitanje napiši kratko \"objasnjenje\" (1-2 rečenice) "
        "zašto je odgovor tačan, oslanjajući se na materijal.\n"
        "Pitanja treba da pokriju različite delove materijala i da se ne ponavljaju.\n\n"
        'Vrati JSON oblika: {"pitanja": [{"tip": "...", "tekst": "...", '
        '"opcije": [...] ili null, "tacan_odgovor": "...", "objasnjenje": "..."}]}\n\n'
        f"MATERIJAL:\n{material}"
    )

    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def call_ollama(messages: list[dict[str, str]]) -> str:
    body = json.dumps({
        "model": GENERATION_MODEL,
        "messages": messages,
        "stream": False,
        "format": GeneratedQuiz.model_json_schema(),
        "options": {"temperature": 0.3, "num_ctx": 8192},
    }).encode("utf-8")

    request = Request(
        OLLAMA_CHAT_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except URLError as exc:
        raise QuizGenerationError(
            "Ollama nije dostupna. Proveri da li je pokrenuta."
        ) from exc

    content = payload.get("message", {}).get("content")
    if not isinstance(content, str) or not content.strip():
        raise ValueError("Ollama je vratila prazan odgovor.")

    return content


def parse_questions(raw: str) -> list[GeneratedQuestion]:
    data = json.loads(raw)
    items = data.get("pitanja") if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise ValueError("Odgovor nema listu 'pitanja'.")

    questions: list[GeneratedQuestion] = []
    for item in items:
        try:
            questions.append(GeneratedQuestion.model_validate(item))
        except ValidationError:
            continue

    return questions


def generate_questions(
    material_id: int,
    owner_id: int,
    count: int,
    types: list[str],
) -> list[GeneratedQuestion]:
    if not 1 <= count <= MAX_QUESTIONS:
        raise ValueError(f"Broj pitanja mora biti između 1 i {MAX_QUESTIONS}.")
    if not types or len(set(types)) != len(types):
        raise ValueError("Izaberi bar jedan tip pitanja, bez ponavljanja.")
    if any(question_type not in QUESTION_TYPES for question_type in types):
        raise ValueError("Nepoznat tip pitanja.")

    chunks = select_chunks(get_material_chunks(material_id, owner_id))
    if not chunks:
        raise QuizGenerationError("Materijal nema sačuvan tekst za pravljenje pitanja.")

    counts = split_counts(count, types)
    messages = build_messages(chunks, counts)
    last_error: Exception | None = None

    for _ in range(MAX_ATTEMPTS):
        try:
            questions = parse_questions(call_ollama(messages))
        except (ValueError, json.JSONDecodeError) as exc:
            last_error = exc
            continue

        by_type = {
            question_type: [q for q in questions if q.tip == question_type]
            for question_type in counts
        }
        if all(len(by_type[t]) >= n for t, n in counts.items()):
            return [q for t, n in counts.items() for q in by_type[t][:n]]

        last_error = ValueError("Model nije vratio dovoljno ispravnih pitanja.")

    raise QuizGenerationError(
        "Pravljenje pitanja nije uspelo ni posle ponovnog pokušaja."
    ) from last_error