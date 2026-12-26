import requests
import json


# ==========================================
# CONFIGURATION
# ==========================================

OLLAMA_URL = "http://localhost:11434/api/chat"

MODEL_NAME = "qwen2.5:1.5b"

MAX_CONTEXT_LENGTH = 10000


# ==========================================
# FONCTION COMMUNE OLLAMA
# ==========================================

def call_ollama(payload, timeout=300):

    try:

        response = requests.post(
            OLLAMA_URL,
            json=payload,
            timeout=timeout
        )

        response.raise_for_status()

        return response.json()["message"]["content"].strip()

    except requests.exceptions.RequestException as error:

        print("ERREUR OLLAMA :", error)

        if error.response is not None:
            print(error.response.text)

        raise RuntimeError(
            f"Erreur de communication avec Ollama : {error}"
        )

    except (KeyError, ValueError) as error:

        print("ERREUR REPONSE OLLAMA :", error)

        raise RuntimeError(
            "La réponse reçue depuis Ollama est invalide."
        )


# ==========================================
# GENERATION DE REPONSE
# ==========================================

def generate_answer(question: str, context: str) -> str:

    if not context or not context.strip():
        return "Aucune information pertinente trouvée dans les documents."

    context = context[:MAX_CONTEXT_LENGTH]

    system_prompt = """
Tu es un assistant spécialisé dans l'analyse
et l'interrogation de documents PDF.

REGLES STRICTES :

1. Utilise exclusivement les informations du contexte.
2. Réponds directement à la question.
3. N'invente aucune information.
4. Ne complète pas avec tes connaissances générales.
5. Si l'information est absente, indique-le clairement.
6. Ne mélange pas les informations provenant de documents différents.
7. Lorsque plusieurs documents apportent des informations,
   distingue clairement leurs contributions.
8. Réponds dans la même langue que la question.
9. Fournis une réponse claire, précise et structurée.

Les documents et leurs extraits constituent
ta seule source d'information.
"""

    user_prompt = f"""
CONTEXTE DES DOCUMENTS :

{context}

QUESTION :

{question}

Réponds en utilisant uniquement les extraits fournis.
"""

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "stream": False,
        "options": {
            "temperature": 0.1,
            "num_ctx": 4096,
            "num_predict": 700
        }
    }

    return call_ollama(payload)


# ==========================================
# GENERATION DE RESUME
# ==========================================

def generate_summary(context: str) -> str:

    if not context or not context.strip():
        return "Aucun contenu disponible pour le résumé."

    context = context[:MAX_CONTEXT_LENGTH]

    system_prompt = """
Tu es un assistant spécialisé dans le résumé
de documents PDF.

REGLES :

- Résume uniquement les informations fournies.
- Identifie les idées principales.
- Conserve les définitions et notions importantes.
- N'invente aucune information.
- Évite les répétitions.
- Organise le résumé avec des titres.
- Réponds en français.
"""

    user_prompt = f"""
Voici les extraits du document :

{context}

Produis un résumé structuré des idées principales.
"""

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "stream": False,
        "options": {
            "temperature": 0.1,
            "num_ctx": 4096,
            "num_predict": 700
        }
    }

    return call_ollama(payload)


# ==========================================
# GENERATION DE QCM
# ==========================================

def generate_quiz(context: str, number_of_questions: int = 5) -> str:

    if not context or not context.strip():
        raise ValueError("Aucun contenu disponible pour générer le QCM.")

    if not 1 <= number_of_questions <= 15:
        raise ValueError("Le nombre de questions doit être entre 1 et 15.")

    context = context[:8000]

    system_prompt = """
Tu es un enseignant spécialisé dans la création
de QCM pédagogiques à partir de documents PDF.

REGLES STRICTES :

1. Utilise exclusivement les informations du document.
2. Génère des questions pertinentes.
3. Chaque question possède exactement quatre propositions.
4. Une seule proposition est correcte.
5. Les quatre propositions doivent être différentes.
6. Les mauvaises réponses doivent être plausibles.
7. Évite les questions répétitives.
8. N'invente aucune information.
9. Rédige en français.
10. Retourne uniquement un JSON valide.

FORMAT :

{
    "questions": [
        {
            "question": "Texte de la question",
            "options": {
                "A": "Proposition A",
                "B": "Proposition B",
                "C": "Proposition C",
                "D": "Proposition D"
            },
            "correct_answer": "B",
            "explanation": "Explication basée sur le document."
        }
    ]
}
"""

    user_prompt = f"""
DOCUMENT :

{context}

Génère exactement {number_of_questions} questions différentes.

Vérifie que les quatre propositions sont distinctes
et qu'une seule réponse est correcte.

Retourne uniquement le JSON demandé.
"""

    payload = {
        "model": MODEL_NAME,
        "format": "json",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "stream": False,
        "options": {
            "temperature": 0.1,
            "num_ctx": 4096,
            "num_predict": 3000
        }
    }

    try:

        result = call_ollama(payload, timeout=300)

        parsed_result = json.loads(result)

        questions = parsed_result.get("questions")

        if not isinstance(questions, list):
            raise ValueError("Le JSON ne contient pas une liste de questions.")

        if len(questions) != number_of_questions:
            raise ValueError(
                f"Nombre incorrect de questions : "
                f"{len(questions)} au lieu de {number_of_questions}."
            )

        required_options = {"A", "B", "C", "D"}

        for question in questions:

            if not isinstance(question, dict):
                raise ValueError("Format de question invalide.")

            if not question.get("question"):
                raise ValueError("Une question est vide.")

            options = question.get("options")

            if not isinstance(options, dict):
                raise ValueError("Format des propositions invalide.")

            if set(options.keys()) != required_options:
                raise ValueError("Chaque question doit avoir A, B, C et D.")

            values = [
                str(options[key]).strip().casefold()
                for key in ["A", "B", "C", "D"]
            ]

            if len(set(values)) != 4:
                raise ValueError("Des propositions sont identiques.")

            if question.get("correct_answer") not in required_options:
                raise ValueError("Réponse correcte invalide.")

            if not question.get("explanation"):
                raise ValueError("Explication manquante.")

        return result

    except (KeyError, ValueError) as error:

        print("ERREUR VALIDATION QCM :", error)

        raise RuntimeError(
            f"Réponse QCM invalide : {error}"
        )