from backend.app.services.rag_pipeline import ask_question

question = "Comment fonctionne l'application de réalité augmentée développée pour la gare de Fès ?"

result = ask_question(question)

print("\n========== QUESTION ==========")
print(question)

print("\n========== REPONSE DE LLAMA ==========")
print(result["answer"])

print("\n========== SOURCES UTILISEES ==========")

for source in result["sources"]:
    print(f"Document : {source['source']}")
    print(f"Page : {source['page']}")
    print(f"Score : {source['score']:.4f}")
    print("---------------------------")