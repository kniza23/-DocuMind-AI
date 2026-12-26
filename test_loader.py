from backend.app.services.pdf_loader import load_multiple_pdfs

PDF_DIRECTORY = "data/documents"

documents = load_multiple_pdfs(PDF_DIRECTORY)

print("=" * 50)
print("TEST PDF LOADER")
print("=" * 50)

print(f"Nombre de pages extraites : {len(documents)}")

for document in documents:

    print("\nSource :", document["metadata"]["source"])
    print("Page :", document["metadata"]["page"])

    print("Contenu :")
    print(document["content"][:300])

    print("-" * 50)