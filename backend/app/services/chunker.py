# ==========================================
# CONFIGURATION
# ==========================================

CHUNK_SIZE = 600
CHUNK_OVERLAP = 100
MIN_CHUNK_LENGTH = 80


# ==========================================
# DECOUPAGE DES DOCUMENTS
# ==========================================

def split_documents(documents):

    chunks = []

    for document in documents:

        content = document.get("content", "")
        metadata = document.get("metadata", {})

        if not content or not content.strip():
            continue

        source = metadata.get("source")
        page = metadata.get("page")

        if not source or page is None:
            continue

        # Découpage du texte
        start = 0

        while start < len(content):

            end = start + CHUNK_SIZE

            chunk = content[start:end].strip()

            if len(chunk) >= MIN_CHUNK_LENGTH:

                chunks.append({
                    "content": chunk,
                    "metadata": {
                        "source": source,
                        "page": page
                    }
                })

            if end >= len(content):
                break

            start = end - CHUNK_OVERLAP

    print("\n================================")
    print("DECOUPAGE TERMINE")
    print("================================")

    print(f"Pages traitées : {len(documents)}")
    print(f"Chunks générés : {len(chunks)}")

    return chunks