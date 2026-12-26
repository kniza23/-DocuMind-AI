from backend.app.services.pdf_loader import load_multiple_pdfs
from backend.app.services.chunker import split_documents
from backend.app.services.vector_store import create_vector_store


# 1. Extraction des PDF
documents = load_multiple_pdfs("data/documents")

# 2. Découpage en chunks
chunks = split_documents(documents)

# 3. Création des embeddings et de l'index FAISS
create_vector_store(chunks)