from backend.app.services.llm_service import generate_answer


question = "Qu'est-ce que la réalité augmentée ?"

context = """
La réalité augmentée est une technologie qui superpose
des informations numériques sur l'environnement réel.
Dans notre projet ONCF, elle permet aux voyageurs
d'accéder à des informations sur les services de la gare de Fès.
"""

answer = generate_answer(question, context)

print("\n========== QUESTION ==========")
print(question)

print("\n========== REPONSE DE LLAMA ==========")
print(answer)