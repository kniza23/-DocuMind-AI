from pathlib import Path
from pypdf import PdfReader


def load_pdf(file_path: str) -> list:
    documents = []

    pdf_path = Path(file_path)
    reader = PdfReader(str(pdf_path))

    for page_number, page in enumerate(reader.pages, start=1):

        extracted_text = page.extract_text() or ""

        print(
            f"Page {page_number} : "
            f"{len(extracted_text.strip())} caractères extraits"
        )

        if extracted_text.strip():
            documents.append({
                "content": extracted_text.strip(),
                "metadata": {
                    "source": pdf_path.name,
                    "page": page_number
                }
            })

    return documents


def load_multiple_pdfs(directory: str) -> list:
    all_documents = []

    pdf_files = list(Path(directory).glob("*.pdf"))

    for pdf_file in pdf_files:
        documents = load_pdf(str(pdf_file))
        all_documents.extend(documents)

    return all_documents