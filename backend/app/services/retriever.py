import json
import faiss
import numpy as np

from pathlib import Path
from sentence_transformers import SentenceTransformer


# ==========================================
# CONFIGURATION
# ==========================================

VECTORSTORE_DIR = Path("vectorstore")

INDEX_PATH = VECTORSTORE_DIR / "faiss_index.bin"
METADATA_PATH = VECTORSTORE_DIR / "metadata.json"

MODEL_NAME = "all-MiniLM-L6-v2"

TOP_K_PER_SOURCE = 3
MIN_SCORE = 0.20

model = SentenceTransformer(MODEL_NAME)


# ==========================================
# NORMALISATION DES FILTRES
# ==========================================

def normalize_sources(source_filters=None):

    if source_filters is None:
        return None

    if isinstance(source_filters, str):
        source_filters = [source_filters]

    sources = {
        source.strip()
        for source in source_filters
        if isinstance(source, str) and source.strip()
    }

    return sources or None


# ==========================================
# CHARGEMENT DES DONNEES
# ==========================================

def load_vectorstore():

    if not INDEX_PATH.exists():
        raise FileNotFoundError("Index FAISS introuvable.")

    if not METADATA_PATH.exists():
        raise FileNotFoundError("Métadonnées introuvables.")

    index = faiss.read_index(str(INDEX_PATH))

    with open(METADATA_PATH, "r", encoding="utf-8") as file:
        chunks = json.load(file)

    if index.ntotal != len(chunks):
        raise ValueError(
            "Incohérence entre l'index FAISS et les métadonnées."
        )

    return index, chunks


# ==========================================
# RECHERCHE SEMANTIQUE MULTI-DOCUMENTS
# ==========================================

def search_documents(
    question: str,
    top_k: int = 6,
    source_filter=None,
    per_source_top_k: int = TOP_K_PER_SOURCE
):

    if not question or not question.strip():
        raise ValueError("La question ne peut pas être vide.")

    if top_k < 1 or per_source_top_k < 1:
        raise ValueError("Le nombre de résultats doit être positif.")

    selected_sources = normalize_sources(source_filter)

    if not selected_sources:
        return []

    index, chunks = load_vectorstore()

    if index.ntotal == 0:
        return []

    # =====================================
    # EMBEDDING DE LA QUESTION
    # =====================================

    question_embedding = model.encode(
        [question.strip()],
        convert_to_numpy=True,
        show_progress_bar=False
    )

    question_embedding = np.asarray(
        question_embedding,
        dtype="float32"
    )

    faiss.normalize_L2(question_embedding)

    # =====================================
    # RECHERCHE DANS FAISS
    # =====================================

    scores, indices = index.search(
        question_embedding,
        index.ntotal
    )

    candidates_by_source = {
        source: [] for source in selected_sources
    }

    for score, idx in zip(scores[0], indices[0]):

        if idx == -1:
            continue

        chunk = chunks[idx]

        metadata = chunk.get("metadata", {})

        source = metadata.get("source")
        page = metadata.get("page")

        if source not in selected_sources:
            continue

        if page is None:
            continue

        score = float(score)

        if score < MIN_SCORE:
            continue

        candidates_by_source[source].append({
            "content": chunk["content"],
            "source": source,
            "page": page,
            "score": score
        })

    # =====================================
    # SELECTION PAR DOCUMENT
    # =====================================

    results = []
    seen = set()

    for source, candidates in candidates_by_source.items():

        candidates.sort(
            key=lambda item: item["score"],
            reverse=True
        )

        selected = 0

        for candidate in candidates:

            identifier = (
                candidate["source"],
                candidate["page"],
                candidate["content"]
            )

            if identifier in seen:
                continue

            seen.add(identifier)

            results.append(candidate)

            selected += 1

            if selected >= per_source_top_k:
                break

    # =====================================
    # CLASSEMENT FINAL
    # =====================================

    results.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    results = results[:top_k]

    # =====================================
    # DEBUG
    # =====================================

    print("\n========== DEBUG RETRIEVER ==========")

    print("QUESTION :", question)
    print("DOCUMENTS :", selected_sources)
    print("RESULTATS :", len(results))

    for result in results:

        print(
            f"Source: {result['source']} | "
            f"Page: {result['page']} | "
            f"Score: {result['score']:.4f}"
        )

    print("=====================================\n")

    return results


# ==========================================
# RECUPERATION DES CHUNKS D'UN DOCUMENT
# ==========================================

def get_all_document_chunks(source_filter=None):

    selected_sources = normalize_sources(source_filter)

    if not selected_sources:
        return []

    if not METADATA_PATH.exists():
        raise FileNotFoundError("Métadonnées introuvables.")

    with open(METADATA_PATH, "r", encoding="utf-8") as file:
        chunks = json.load(file)

    results = []

    for chunk in chunks:

        metadata = chunk.get("metadata", {})

        source = metadata.get("source")
        page = metadata.get("page")

        if source not in selected_sources:
            continue

        if page is None:
            continue

        results.append({
            "content": chunk["content"],
            "source": source,
            "page": page
        })

    results.sort(
        key=lambda item: (item["source"], item["page"])
    )

    return results