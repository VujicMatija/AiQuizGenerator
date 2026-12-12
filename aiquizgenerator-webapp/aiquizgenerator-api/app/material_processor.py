from pathlib import Path

from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader


def extract_text(file_path: Path) -> str:
    if not file_path.is_file():
        raise FileNotFoundError(f"Fajl nije pronađen: {file_path}")

    suffix = file_path.suffix.lower()

    if suffix == ".pdf":
        reader = PdfReader(str(file_path))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif suffix == ".md":
        text = file_path.read_text(encoding="utf-8-sig")
    else:
        raise ValueError("Podržani su samo PDF i Markdown (.md) fajlovi.")

    text = text.strip()
    if not text:
        raise ValueError(
            "U fajlu nije pronađen tekst. Skenirani PDF-ovi zahtevaju OCR, "
            "koji još nije podešen."
        )

    return text


def split_text(text: str) -> list[str]:
    if not text.strip():
        raise ValueError("Tekst za podelu ne može biti prazan.")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=150,
    )
    return splitter.split_text(text)


def process_material(file_path: Path) -> list[str]:
    return split_text(extract_text(file_path))