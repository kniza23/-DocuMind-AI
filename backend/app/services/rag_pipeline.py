from backend.app.services.retriever import (
    search_documents,
    get_all_document_chunks
)

from backend.app.services.llm_service import (
    generate_answer,
    generate_summary
)


# ==========================================
# CONFIGURATION
# ==========================================

TOP_K = 6

MAX_CHUNKS_PER_SOURCE = 3

SUMMARY_BATCH_SIZE = 5000


# ==========================================
# DETECTION DES DEMANDES DE RESUME
# ==========================================

def is_summary_request(question: str) -> bool:

    summary_keywords = [
        "résume",
        "résumé",
        "resume",
        "résumer",
        "summary",
        "synthèse",
        "synthese",
        "faire un résumé",
        "fais un résumé",
        "présente les idées principales",
        "idées principales",
        "principales idées"
    ]

    question = question.lower().strip()

    return any(
        keyword in question
        for keyword in summary_keywords
    )


# ==========================================
# NORMALISATION DES DOCUMENTS
# ==========================================

def normalize_sources(sources=None):

    if sources is None:
        return []

    if isinstance(sources, str):
        sources = [sources]

    return list(dict.fromkeys(
        source.strip()
        for source in sources
        if isinstance(source, str) and source.strip()
    ))


# ==========================================
# FORMATAGE DES SOURCES
# ==========================================

def format_sources(results: list, include_score=False) -> list:

    unique_sources = {}

    for result in results:

        source = result["source"]
        page = result["page"]

        key = (source, page)

        if key not in unique_sources:

            item = {
                "source": source,
                "page": page
            }

            if include_score and "score" in result:
                item["score"] = result["score"]

            unique_sources[key] = item

    return sorted(
        unique_sources.values(),
        key=lambda item: (item["source"], item["page"])
    )


# ==========================================
# CONSTRUCTION DU CONTEXTE
# ==========================================

def build_context(results):

    context_parts = []

    for i, result in enumerate(results, start=1):

        context_parts.append(
            f"""
EXTRAIT {i}

DOCUMENT : {result['source']}

PAGE : {result['page']}

CONTENU :
{result['content']}
"""
        )

    return "\n".join(context_parts)


# ==========================================
# RESUME PAR DOCUMENT
# ==========================================

def summarize_documents(selected_sources):

    chunks = get_all_document_chunks(selected_sources)

    if not chunks:
        return None, []

    summaries = []
    used_sources = []

    # Traitement séparé de chaque document
    for source in selected_sources:

        document_chunks = [
            chunk for chunk in chunks
            if chunk["source"] == source
        ]

        if not document_chunks:
            continue

        print(f"\nRésumé du document : {source}")

        # Préparation des groupes de chunks
        batches = []
        current_batch = []
        current_length = 0

        for chunk in document_chunks:

            text = chunk["content"]

            if (
                current_batch
                and current_length + len(text) > SUMMARY_BATCH_SIZE
            ):

                batches.append(current_batch)

                current_batch = []
                current_length = 0

            current_batch.append(chunk)
            current_length += len(text)

        if current_batch:
            batches.append(current_batch)

        # Résumé de chaque groupe
        partial_summaries = []

        for batch in batches:

            context = build_context(batch)

            partial_summary = generate_summary(context)

            partial_summaries.append(partial_summary)

        # Synthèse du document
        if len(partial_summaries) == 1:

            document_summary = partial_summaries[0]

        else:

            combined = "\n\n".join(partial_summaries)

            document_summary = generate_summary(combined)

        summaries.append(
            f"""
DOCUMENT : {source}

RESUME :
{document_summary}
"""
        )

        used_sources.extend(document_chunks)

    # Synthèse finale des documents
    final_context = "\n\n".join(summaries)

    final_answer = generate_summary(final_context)

    return final_answer, used_sources


# ==========================================
# PIPELINE PRINCIPAL
# ==========================================

def ask_question(
    question: str,
    source_filter=None,
    source_filters=None
):

    if not question or not question.strip():

        return {
            "answer": "Veuillez saisir une question.",
            "sources": []
        }

    # Normalisation des documents sélectionnés
    selected_sources = normalize_sources(
        source_filters if source_filters is not None
        else source_filter
    )

    if not selected_sources:

        return {
            "answer": "Veuillez sélectionner au moins un document PDF.",
            "sources": []
        }

    # =====================================
    # 1. RESUME MULTI-DOCUMENTS
    # =====================================

    if is_summary_request(question):

        answer, used_chunks = summarize_documents(
            selected_sources
        )

        if not answer:

            return {
                "answer": "Aucun contenu trouvé dans les documents sélectionnés.",
                "sources": []
            }

        sources = format_sources(used_chunks)

        return {
            "answer": answer,
            "sources": sources
        }

    # =====================================
    # 2. QUESTION CLASSIQUE
    # =====================================

    results = search_documents(
        question=question,
        top_k=TOP_K,
        source_filter=selected_sources,
        per_source_top_k=MAX_CHUNKS_PER_SOURCE
    )

    if not results:

        return {
            "answer": (
                "Aucune information pertinente trouvée "
                "dans les documents sélectionnés."
            ),
            "sources": []
        }

    # Construction du contexte
    context = build_context(results)

    # Génération de la réponse
    answer = generate_answer(
        question,
        context
    )

    # Sources réellement transmises au LLM
    sources = format_sources(
        results,
        include_score=True
    )

    return {
        "answer": answer,
        "sources": sources
    }