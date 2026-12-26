import json
from pathlib import Path

from backend.app.services.pdf_loader import load_pdf
from backend.app.services.llm_service import generate_quiz


# ==========================================
# GENERATION DE QCM A PARTIR D'UN PDF
# ==========================================

DOCUMENTS_DIR = Path("data/documents")


def generate_quiz_from_pdf(
    filename: str,
    number_of_questions: int = 5
) -> dict:

    # Vérifier le nombre de questions
    if not 1 <= number_of_questions <= 15:
        raise ValueError(
            "Le nombre de questions doit être entre 1 et 15."
        )

    # Vérifier le nom du fichier
    if Path(filename).name != filename or not filename.lower().endswith(".pdf"):
        raise ValueError("Nom de fichier PDF invalide.")

    pdf_path = DOCUMENTS_DIR / filename

    if not pdf_path.exists():
        raise FileNotFoundError("PDF introuvable.")

    # Extraire le contenu du PDF
    documents = load_pdf(str(pdf_path))

    if not documents:
        raise ValueError(
            "Aucun texte exploitable trouvé dans ce PDF."
        )

    # Construire le contexte
    context = "\n\n".join(
        f"Page {doc['metadata']['page']} :\n{doc['content']}"
        for doc in documents
    )

    # Générer le QCM avec Ollama
    quiz_json = generate_quiz(
        context=context,
        number_of_questions=number_of_questions
    )

    # Convertir la réponse JSON
    try:
        quiz = json.loads(quiz_json)

    except json.JSONDecodeError:
        raise RuntimeError(
            "Impossible de lire le QCM généré par Ollama."
        )

    # Vérifier la structure
    questions = quiz.get("questions")

    if not isinstance(questions, list):
        raise RuntimeError("Format du QCM invalide.")

    if len(questions) != number_of_questions:
        raise RuntimeError(
            "Le nombre de questions générées est incorrect."
        )

    # Vérifier chaque question
    for question in questions:

        if not all(
            key in question
            for key in [
                "question",
                "options",
                "correct_answer",
                "explanation"
            ]
        ):
            raise RuntimeError("Une question est incomplète.")

        options = question["options"]

        if not isinstance(options, dict) or set(options.keys()) != {
            "A", "B", "C", "D"
        }:
            raise RuntimeError(
                "Les propositions d'une question sont invalides."
            )

        if question["correct_answer"] not in ["A", "B", "C", "D"]:
            raise RuntimeError(
                "La bonne réponse d'une question est invalide."
            )

    return {
        "filename": filename,
        "number_of_questions": len(questions),
        "questions": questions
    }