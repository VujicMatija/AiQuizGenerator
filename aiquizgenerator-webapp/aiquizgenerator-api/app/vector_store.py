import json
import os
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen

import chromadb


OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_EMBED_URL = f"{OLLAMA_URL}/api/embed"
EMBEDDING_MODEL = "bge-m3"
CHROMA_PATH = Path(__file__).resolve().parents[1] / "chroma_data"
COLLECTION_NAME = "material_chunks"
EMBED_BATCH_SIZE = 32
EMBED_TIMEOUT_SECONDS = 300

_client = chromadb.PersistentClient(path=str(CHROMA_PATH))
_collection = _client.get_or_create_collection(name=COLLECTION_NAME)


def _embed_batch(texts: list[str]) -> list[list[float]]:
    body = json.dumps({
        "model": EMBEDDING_MODEL,
        "input": texts,
    }).encode("utf-8")

    request = Request(
        OLLAMA_EMBED_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    with urlopen(request, timeout=EMBED_TIMEOUT_SECONDS) as response:
        payload = json.loads(response.read().decode("utf-8"))

    if not isinstance(payload, dict):
        raise RuntimeError("Ollama je vratila neočekivan odgovor.")

    embeddings = payload.get("embeddings")
    if not isinstance(embeddings, list) or len(embeddings) != len(texts):
        raise RuntimeError("Ollama nije vratila očekivani broj embedding-a.")

    vectors: list[list[float]] = []
    for vector in embeddings:
        if not isinstance(vector, list) or not vector:
            raise RuntimeError("Embedding vektor je prazan ili neispravan.")
        vectors.append([float(value) for value in vector])

    return vectors


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        raise ValueError("Lista tekstova za embedding ne može biti prazna.")
    if any(not text.strip() for text in texts):
        raise ValueError("Tekst za embedding ne može biti prazan.")

    vectors: list[list[float]] = []
    for start in range(0, len(texts), EMBED_BATCH_SIZE):
        vectors.extend(_embed_batch(texts[start:start + EMBED_BATCH_SIZE]))

    return vectors

def embed_text(text: str) -> list[float]:
    return embed_texts([text])[0]


def add_chunks(
    chunk_ids: list[str],
    texts: list[str],
    metadatas: list[dict[str, str | int | float | bool]],
) -> None:
    if not chunk_ids or len(chunk_ids) != len(texts) or len(texts) != len(metadatas):
        raise ValueError("ID-jevi, tekstovi i metadata moraju imati isti broj stavki.")
    if len(set(chunk_ids)) != len(chunk_ids):
        raise ValueError("ID-jevi tekstualnih delova moraju biti jedinstveni.")

    embeddings = embed_texts(texts)
    _collection.upsert(
        ids=chunk_ids,
        documents=texts,
        embeddings=embeddings,
        metadatas=metadatas,
    )


def add_chunk(
    chunk_id: str,
    text: str,
    metadata: dict[str, str | int | float | bool],
) -> None:
    add_chunks([chunk_id], [text], [metadata])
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
    
def delete_material_chunks(material_id: int) -> None:
    if material_id < 1:
        raise ValueError("ID materijala mora biti pozitivan.")

    _collection.delete(where={"material_id": material_id})
    
def get_material_chunks(material_id: int, owner_id: int) -> list[str]:
    result = _collection.get(
        where={
            "$and": [
                {"material_id": material_id},
                {"owner_id": owner_id},
            ]
        },
        include=["documents", "metadatas"],
    )

    documents = result.get("documents") or []
    metadatas = result.get("metadatas") or []

    pairs = sorted(
        zip(metadatas, documents),
        key=lambda pair: int(pair[0].get("chunk_index", 0)),
    )
    return [document for _, document in pairs if document]