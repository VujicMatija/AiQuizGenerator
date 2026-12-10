import json
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen

import chromadb


OLLAMA_EMBED_URL = "http://localhost:11434/api/embed"
EMBEDDING_MODEL = "bge-m3"
CHROMA_PATH = Path(__file__).resolve().parents[1] / "chroma_data"
COLLECTION_NAME = "material_chunks"

_client = chromadb.PersistentClient(path=str(CHROMA_PATH))
_collection = _client.get_or_create_collection(name=COLLECTION_NAME)


def embed_text(text: str) -> list[float]:
    if not text.strip():
        raise ValueError("Tekst za embedding ne može biti prazan.")

    body = json.dumps({
        "model": EMBEDDING_MODEL,
        "input": text,
    }).encode("utf-8")

    request = Request(
        OLLAMA_EMBED_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    with urlopen(request, timeout=60) as response:
        payload = json.loads(response.read().decode("utf-8"))

    if not isinstance(payload, dict):
        raise RuntimeError("Ollama je vratila neočekivan odgovor.")

    embeddings = payload.get("embeddings")
    if not isinstance(embeddings, list) or len(embeddings) != 1:
        raise RuntimeError("Ollama nije vratila očekivani embedding.")

    vector = embeddings[0]
    if not isinstance(vector, list) or not vector:
        raise RuntimeError("Embedding vektor je prazan ili neispravan.")

    return [float(value) for value in vector]


def add_chunk(
    chunk_id: str,
    text: str,
    metadata: dict[str, str | int | float | bool],
) -> None:
    _collection.upsert(
        ids=[chunk_id],
        documents=[text],
        embeddings=[embed_text(text)],
        metadatas=[metadata],
    )


def search_chunks(query: str, limit: int = 3) -> dict[str, Any]:
    if limit < 1:
        raise ValueError("Broj rezultata mora biti veći od nule.")

    return _collection.query(
        query_embeddings=[embed_text(query)],
        n_results=limit,
    )


def delete_chunks(chunk_ids: list[str]) -> None:
    if not chunk_ids:
        raise ValueError("Mora biti naveden bar jedan ID za brisanje.")

    _collection.delete(ids=chunk_ids)