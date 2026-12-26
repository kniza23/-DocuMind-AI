from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.app.services.rag_pipeline import ask_question
from backend.app.services.pdf_loader import load_multiple_pdfs
from backend.app.services.chunker import split_documents
from backend.app.services.vector_store import create_vector_store
from backend.app.services.quiz_generator import generate_quiz_from_pdf


# ==========================================
# CONFIGURATION
# ==========================================

DOCUMENTS_DIR = Path("data/documents")
DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)

print("DOSSIER PDF UTILISÉ :", DOCUMENTS_DIR.resolve())
print("PDF TROUVÉS :", list(DOCUMENTS_DIR.glob("*.pdf")))


# Stockage temporaire des QCM générés
ACTIVE_QUIZZES = {}


# ==========================================
# INITIALISATION FASTAPI
# ==========================================

app = FastAPI(
    title="Chatbot RAG PDF",
    description="Assistant intelligent pour interroger des documents PDF et générer des QCM",
    version="1.2.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# MODELES DE REQUETE
# ==========================================

class QuestionRequest(BaseModel):
    question: str
    sources: list[str] = Field(default_factory=list)


class RenameDocumentRequest(BaseModel):
    old_filename: str
    new_filename: str


class QuizGenerateRequest(BaseModel):
    filename: str
    number_of_questions: int = Field(default=5, ge=1, le=15)


class QuizCorrectionRequest(BaseModel):
    quiz_id: str
    answers: dict[str, str]


# ==========================================
# RECONSTRUCTION DE L'INDEX FAISS
# ==========================================

def rebuild_vector_store():

    documents = load_multiple_pdfs(str(DOCUMENTS_DIR))

    if not documents:

        from backend.app.services.vector_store import (
            INDEX_PATH,
            METADATA_PATH
        )

        if INDEX_PATH.exists():
            INDEX_PATH.unlink()

        if METADATA_PATH.exists():
            METADATA_PATH.unlink()

        return

    chunks = split_documents(documents)

    if not chunks:
        raise ValueError("Aucun contenu exploitable dans les PDF.")

    create_vector_store(chunks)


# ==========================================
# PAGE D'ACCUEIL
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Bienvenue dans le Chatbot RAG PDF"
    }


# ==========================================
# LISTE DES DOCUMENTS
# ==========================================

@app.get("/documents")
def get_documents():

    pdf_files = sorted(
        file.name
        for file in DOCUMENTS_DIR.glob("*.pdf")
    )

    return {
        "documents": pdf_files
    }


# ==========================================
# RENOMMER UN PDF
# ==========================================

@app.patch("/documents/rename")
def rename_document(request: RenameDocumentRequest):

    old_name = Path(request.old_filename).name
    new_name = Path(request.new_filename).name

    if old_name != request.old_filename or new_name != request.new_filename:
        raise HTTPException(
            status_code=400,
            detail="Nom de fichier invalide."
        )

    if not old_name.lower().endswith(".pdf") or not new_name.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Les fichiers doivent être des PDF."
        )

    old_path = DOCUMENTS_DIR / old_name
    new_path = DOCUMENTS_DIR / new_name

    if not old_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Document introuvable."
        )

    if new_path.exists():
        raise HTTPException(
            status_code=409,
            detail="Ce nom existe déjà."
        )

    try:

        old_path.rename(new_path)
        rebuild_vector_store()

        # Invalider les QCM associés à l'ancien nom
        for quiz_id in list(ACTIVE_QUIZZES.keys()):
            if ACTIVE_QUIZZES[quiz_id]["filename"] == old_name:
                del ACTIVE_QUIZZES[quiz_id]

        return {
            "message": "Document renommé avec succès.",
            "old_filename": old_name,
            "new_filename": new_name
        }

    except Exception as error:

        if new_path.exists() and not old_path.exists():
            new_path.rename(old_path)

        try:
            rebuild_vector_store()
        except Exception as rebuild_error:
            print("ERREUR RECONSTRUCTION INDEX :", rebuild_error)

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors du renommage : {str(error)}"
        )


# ==========================================
# SUPPRIMER UN PDF
# ==========================================

@app.delete("/documents/{filename}")
def delete_document(filename: str):

    safe_filename = Path(filename).name

    if safe_filename != filename:
        raise HTTPException(
            status_code=400,
            detail="Nom de fichier invalide."
        )

    file_path = DOCUMENTS_DIR / safe_filename

    if not file_path.is_file() or file_path.suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=404,
            detail="Document introuvable."
        )

    try:

        file_path.unlink()
        rebuild_vector_store()

        # Invalider les QCM associés au document supprimé
        for quiz_id in list(ACTIVE_QUIZZES.keys()):
            if ACTIVE_QUIZZES[quiz_id]["filename"] == safe_filename:
                del ACTIVE_QUIZZES[quiz_id]

        return {
            "message": "Document supprimé avec succès.",
            "filename": safe_filename
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors de la suppression : {str(error)}"
        )


# ==========================================
# IMPORTER UN PDF
# ==========================================

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):

    if not file.filename or Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Veuillez importer un fichier PDF."
        )

    filename = Path(file.filename).name
    file_path = DOCUMENTS_DIR / filename

    if file_path.exists():
        raise HTTPException(
            status_code=409,
            detail="Ce document existe déjà."
        )

    try:

        content = await file.read()

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Le fichier est vide."
            )

        if not content.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Le fichier fourni n'est pas un PDF valide."
            )

        file_path.write_bytes(content)

        documents = load_multiple_pdfs(str(DOCUMENTS_DIR))

        if not documents:
            raise ValueError(
                "Aucun texte exploitable trouvé dans les PDF."
            )

        chunks = split_documents(documents)

        if not chunks:
            raise ValueError("Aucun chunk généré.")

        create_vector_store(chunks)

        return {
            "message": "Document importé et indexé avec succès.",
            "filename": filename,
            "pages_extraites": len(documents),
            "chunks_generes": len(chunks)
        }

    except HTTPException:

        if file_path.exists():
            file_path.unlink()

        raise

    except Exception as error:

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors de l'importation : {str(error)}"
        )


# ==========================================
# POSER UNE QUESTION SUR PLUSIEURS PDF
# ==========================================

@app.post("/ask")
def ask(request: QuestionRequest):

    # Vérifier la question
    if not request.question.strip():
        raise HTTPException(
            status_code=400,
            detail="La question ne peut pas être vide."
        )

    # Vérifier la sélection
    if not request.sources:
        raise HTTPException(
            status_code=400,
            detail="Veuillez sélectionner au moins un document PDF."
        )

    # Vérifier les documents existants
    available_documents = {
        file.name
        for file in DOCUMENTS_DIR.glob("*.pdf")
    }

    selected_documents = set(request.sources)

    invalid_documents = selected_documents - available_documents

    if invalid_documents:
        raise HTTPException(
            status_code=404,
            detail=(
                "Document(s) introuvable(s) : "
                + ", ".join(sorted(invalid_documents))
            )
        )

    # Éviter les doublons dans la sélection
    sources = list(dict.fromkeys(request.sources))

    # Appeler le pipeline RAG
    try:

        result = ask_question(
            request.question,
            source_filters=sources
        )

        return {
            "question": request.question,
            "selected_documents": sources,
            "answer": result["answer"],
            "sources": result["sources"]
        }

    except Exception as error:

        print("ERREUR RAG :", error)

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors du traitement de la question : {str(error)}"
        )


# ==========================================
# GENERER UN QCM A PARTIR D'UN PDF
# ==========================================

@app.post("/quiz/generate")
def generate_quiz(request: QuizGenerateRequest):

    filename = Path(request.filename).name

    if filename != request.filename or not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Nom de fichier PDF invalide."
        )

    if not (DOCUMENTS_DIR / filename).is_file():
        raise HTTPException(
            status_code=404,
            detail="Document PDF introuvable."
        )

    try:

        # Générer le QCM
        quiz = generate_quiz_from_pdf(
            filename=filename,
            number_of_questions=request.number_of_questions
        )

        # Créer un identifiant unique
        quiz_id = str(uuid4())

        # Ajouter un identifiant à chaque question
        for index, question in enumerate(quiz["questions"], start=1):
            question["id"] = f"q{index}"

        # Conserver les bonnes réponses côté backend
        ACTIVE_QUIZZES[quiz_id] = {
            "filename": filename,
            "questions": quiz["questions"]
        }

        # Ne pas transmettre les bonnes réponses au frontend
        public_questions = []

        for question in quiz["questions"]:

            public_questions.append({
                "id": question["id"],
                "question": question["question"],
                "options": question["options"]
            })

        return {
            "quiz_id": quiz_id,
            "filename": filename,
            "number_of_questions": len(public_questions),
            "questions": public_questions
        }

    except FileNotFoundError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        print("ERREUR GENERATION QCM :", error)

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors de la génération du QCM : {str(error)}"
        )


# ==========================================
# CORRIGER UN QCM
# ==========================================

@app.post("/quiz/correct")
def correct_quiz(request: QuizCorrectionRequest):

    # Vérifier que le QCM existe
    quiz_data = ACTIVE_QUIZZES.get(request.quiz_id)

    if quiz_data is None:
        raise HTTPException(
            status_code=404,
            detail="QCM introuvable ou expiré. Veuillez générer un nouveau QCM."
        )

    # Vérifier que le document existe toujours
    if not (DOCUMENTS_DIR / quiz_data["filename"]).is_file():
        del ACTIVE_QUIZZES[request.quiz_id]

        raise HTTPException(
            status_code=404,
            detail="Le document associé à ce QCM n'existe plus."
        )

    questions = quiz_data["questions"]

    valid_question_ids = {
        question["id"]
        for question in questions
    }

    # Vérifier les identifiants des questions
    invalid_ids = set(request.answers.keys()) - valid_question_ids

    if invalid_ids:
        raise HTTPException(
            status_code=400,
            detail="Certaines réponses correspondent à des questions invalides."
        )

    # Vérifier les réponses envoyées
    for answer in request.answers.values():

        if answer not in ["A", "B", "C", "D", ""]:
            raise HTTPException(
                status_code=400,
                detail="Une réponse contient une option invalide."
            )

    score = 0
    corrections = []

    # Corriger chaque question
    for question in questions:

        question_id = question["id"]

        user_answer = request.answers.get(question_id, "")
        correct_answer = question["correct_answer"]

        is_correct = user_answer == correct_answer

        if is_correct:
            score += 1

        corrections.append({
            "id": question_id,
            "question": question["question"],
            "options": question["options"],
            "user_answer": user_answer,
            "correct_answer": correct_answer,
            "is_correct": is_correct,
            "explanation": question["explanation"]
        })

    total_questions = len(questions)

    percentage = round(
        (score / total_questions) * 100,
        2
    )

    # Supprimer le QCM après sa correction
    del ACTIVE_QUIZZES[request.quiz_id]

    return {
        "filename": quiz_data["filename"],
        "score": score,
        "total_questions": total_questions,
        "percentage": percentage,
        "corrections": corrections
    }