from backend.app.services.retriever import search_documents


question = "Comment l'application facilite-t-elle son utilisation par les voyageurs ?"

results = search_documents(question, top_k=3)

print("\nQUESTION :", question)
print("\n" + "=" * 60)

for i, result in enumerate(results, start=1):

    print(f"\nRésultat {i}")
    print("Source :", result["source"])
    print("Page :", result["page"])
    print("Score :", round(result["score"], 4))
    print("Contenu :", result["content"])

    print("-" * 60)