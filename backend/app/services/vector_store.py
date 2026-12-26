from pathlib import Path
import json
import faiss
import numpy as np

from sentence_transformers import SentenceTransformer


# ==========================================
# CONFIGURATION
# ==========================================

VECTORSTORE_DIR = Path("vectorstore")
VECTORSTORE_DIR.mkdir(exist_ok=True)

INDEX_PATH = VECTORSTORE_DIR / "faiss_index.bin"
METADATA_PATH = VECTORSTORE_DIR / "metadata.json"

MODEL_NAME = "all-MiniLM-L6-v2"


# ==========================================
# CHARGEMENT DU MODELE
# ==========================================

model = SentenceTransformer(MODEL_NAME)


# ==========================================
# CREATION DU VECTOR STORE
# ==========================================

def create_vector_store(chunks):

    if not chunks:
        raise ValueError("Aucun chunk à indexer.")

    # Vérifier les données
    for chunk in chunks:

        if not chunk.get("content"):
            raise ValueError("Un chunk possède un contenu vide.")

        if not chunk.get("metadata"):
            raise ValueError("Métadonnées manquantes.")

        if not chunk["metadata"].get("source"):
            raise ValueError("Nom du document manquant.")

        if not chunk["metadata"].get("page"):
            raise ValueError("Numéro de page manquant.")

    # Extraire les textes
    texts = [chunk["content"] for chunk in chunks]

    # Générer les embeddings
    embeddings = model.encode(
        texts,
        convert_to_numpy=True,
        show_progress_bar=True
    )

    # Conversion float32
    embeddings = np.asarray(
        embeddings,
        dtype="float32"
    )

    # Normalisation
    faiss.normalize_L2(embeddings)

    # Création de l'index
    dimension = embeddings.shape[1]

    index = faiss.IndexFlatIP(dimension)

    # Ajouter les vecteurs
    index.add(embeddings)

    # Vérification
    if index.ntotal != len(chunks):
        raise ValueError(
            "Le nombre de vecteurs ne correspond pas "
            "au nombre de chunks."
        )

    # Sauvegarder l'index
    faiss.write_index(
        index,
        str(INDEX_PATH)
    )

    # Sauvegarder les métadonnées
    with open(
        METADATA_PATH,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            chunks,
            file,
            ensure_ascii=False,
            indent=4
        )

    print("\n================================")
    print("INDEX FAISS CREE AVEC SUCCES")
    print("================================")

    print(f"Nombre de chunks : {len(chunks)}")
    print(f"Nombre de vecteurs : {index.ntotal}")
    print(f"Dimension : {dimension}")