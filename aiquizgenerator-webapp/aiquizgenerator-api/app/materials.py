import logging
from datetime import datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from sqlalchemy import select
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from pypdf.errors import PdfReadError
from sqlalchemy.orm import Session
from app.models.quiz import Kviz
from app.auth import get_current_user
from app.db.session import get_db
from app.material_processor import process_material
from app.models.material import Materijal
from app.models.user import Korisnik
from app.vector_store import add_chunks, delete_chunks, delete_material_chunks


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/materials", tags=["materials"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
COPY_CHUNK_BYTES = 1024 * 1024
ALLOWED_SUFFIXES = {".pdf", ".md"}


class MaterialResponse(BaseModel):
    material_id: int
    name: str
    type: str
    uploaded_at: datetime


def get_current_teacher(
    user: Korisnik = Depends(get_current_user),
) -> Korisnik:
    if user.uloga != "nastavnik" or not user.odobren:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Samo odobreni nastavnik može da otprema materijale.",
        )

    return user


@router.post(
    "",
    response_model=MaterialResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_material(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> MaterialResponse:
    original_name = Path(file.filename or "").name
    suffix = Path(original_name).suffix.lower()

    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Podržani su samo PDF i Markdown (.md) fajlovi.",
        )

    if not original_name or len(original_name) > 255:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Naziv fajla nije ispravan ili je predugačak.",
        )

    temp_path: Path | None = None
    total_bytes = 0

    try:
        with NamedTemporaryFile(
            mode="wb",
            suffix=suffix,
            delete=False,
        ) as temp_file:
            temp_path = Path(temp_file.name)

            while True:
                data = file.file.read(COPY_CHUNK_BYTES)
                if not data:
                    break

                total_bytes += len(data)
                if total_bytes > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="Maksimalna veličina fajla je 10 MB.",
                    )

                temp_file.write(data)

        if total_bytes == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Otpremljeni fajl je prazan.",
            )

        chunks = process_material(temp_path)

    except PdfReadError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="PDF nije ispravan ili iz njega nije moguće izdvojiti tekst.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)

    material = Materijal(
        korisnik_id=teacher.korisnik_id,
        naziv=original_name,
        tip=suffix.lstrip("."),
    )
    chunk_ids: list[str] = []

    try:
        db.add(material)
        db.flush()

        chunk_ids = [
            f"material-{material.materijal_id}-chunk-{index}"
            for index in range(len(chunks))
        ]
        metadatas = [
            {
                "material_id": material.materijal_id,
                "owner_id": teacher.korisnik_id,
                "chunk_index": index,
            }
            for index in range(len(chunks))
        ]

        add_chunks(chunk_ids, chunks, metadatas)
        db.commit()

    except Exception:
        db.rollback()

        if chunk_ids:
            try:
                delete_chunks(chunk_ids)
            except Exception:
                logger.exception(
                    "Nije uspelo uklanjanje Chroma delova za materijal %s.",
                    material.materijal_id,
                )

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Obrada materijala nije uspela. Proveri da li je Ollama pokrenuta i pokušaj ponovo.",
        )

    db.refresh(material)

    return MaterialResponse(
        material_id=material.materijal_id,
        name=material.naziv,
        type=material.tip,
        uploaded_at=material.datum_otpremanja,
    )
    
@router.get("", response_model=list[MaterialResponse])
def list_materials(
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> list[MaterialResponse]:
    materials = db.scalars(
        select(Materijal)
        .where(Materijal.korisnik_id == teacher.korisnik_id)
        .order_by(Materijal.datum_otpremanja.desc())
    ).all()

    return [
        MaterialResponse(
            material_id=material.materijal_id,
            name=material.naziv,
            type=material.tip,
            uploaded_at=material.datum_otpremanja,
        )
        for material in materials
    ]


def delete_material_record(db: Session, material: Materijal) -> None:
    material_id = material.materijal_id

    linked_quiz_id = db.scalar(
        select(Kviz.kviz_id)
        .where(Kviz.materijal_id == material_id)
        .limit(1)
    )
    if linked_quiz_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Materijal se ne može obrisati jer je povezan sa kvizom.",
        )

    db.delete(material)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    try:
        delete_material_chunks(material_id)
    except Exception:
        logger.exception(
            "Materijal %s je obrisan iz baze, ali brisanje Chroma delova nije uspelo.",
            material_id,
        )


@router.delete("/{material_id}")
def delete_material(
    material_id: int,
    db: Session = Depends(get_db),
    teacher: Korisnik = Depends(get_current_teacher),
) -> dict[str, bool]:
    material = db.scalar(
        select(Materijal).where(
            Materijal.materijal_id == material_id,
            Materijal.korisnik_id == teacher.korisnik_id,
        )
    )
    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Materijal nije pronađen.",
        )

    delete_material_record(db, material)
    return {"deleted": True}

