from backend.app.services.pdf_loader import load_multiple_pdfs
from backend.app.services.chunker import split_documents

documents = load_multiple_pdfs("data/documents")

chunks = split_documents(documents)

print("Nombre de pages :", len(documents))
print("Nombre de chunks :", len(chunks))

for i, chunk in enumerate(chunks[:5]):

    print("\nChunk :", i + 1)
    print("Source :", chunk["metadata"]["source"])
    print("Page :", chunk["metadata"]["page"])
    print("Contenu :", chunk["content"][:200])
    print("-" * 50)