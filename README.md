\# DocuMind AI 📚



\### Intelligent PDF Document Assistant powered by RAG



DocuMind AI is an intelligent document assistant that allows users to upload PDF files, ask questions about their content, obtain contextual answers with source references, and automatically generate multiple-choice quizzes.



The application uses a local RAG (Retrieval-Augmented Generation) architecture to retrieve relevant information from documents and generate answers using a locally running language model.



\## ✨ Features



\- \*\*Multi-PDF Upload:\*\* Import and manage multiple PDF documents.

\- \*\*Semantic Search:\*\* Retrieve relevant document passages using embeddings and FAISS.

\- \*\*AI-Powered Questions \& Answers:\*\* Ask questions and receive contextual answers grounded in document content.

\- \*\*Source References:\*\* Identify the documents used to generate answers.

\- \*\*Document Management:\*\* Rename and delete uploaded documents.

\- \*\*Document Summarization:\*\* Generate summaries from document content.

\- \*\*Automatic Quiz Generation:\*\* Create multiple-choice questions (QCM) from selected documents.

\- \*\*Quiz Correction:\*\* Get scores, correct answers, and explanations.

\- \*\*Local AI Processing:\*\* Run the language model locally using Ollama.



\## 🏗️ Architecture



```text

PDF Documents

&#x20;    |

&#x20;    v

PDF Text Extraction

&#x20;    |

&#x20;    v

Text Chunking

&#x20;    |

&#x20;    v

Embedding Generation

&#x20;    |

&#x20;    v

FAISS Vector Database

&#x20;    |

&#x20;    v

Semantic Retrieval

&#x20;    |

&#x20;    v

Relevant Context

&#x20;    |

&#x20;    v

Local LLM (Ollama)

&#x20;    |

&#x20;    v

Generated Answer + Sources

```



\## 🛠️ Tech Stack



\### Backend

\- Python

\- FastAPI

\- FAISS

\- Sentence Transformers

\- Hugging Face

\- PyPDF

\- Ollama



\### Frontend

\- Next.js

\- React

\- TypeScript

\- CSS



\### AI \& Retrieval

\- Retrieval-Augmented Generation (RAG)

\- Semantic Search

\- Vector Embeddings

\- Local Large Language Models



\## 📁 Project Structure



```text

DocuMind-AI/

│

├── backend/

│   └── app/

│       ├── main.py

│       └── services/

│           ├── pdf\_loader.py

│           ├── chunker.py

│           ├── vector\_store.py

│           ├── retriever.py

│           ├── llm\_service.py

│           ├── rag\_pipeline.py

│           └── quiz\_generator.py

│

├── frontend/

│   ├── app/

│   ├── public/

│   └── package.json

│

├── data/

│   └── documents/

│

├── vectorstore/

│

├── tests/

│

├── requirements.txt

└── README.md

```



\## ⚙️ Installation and Setup



\### 1. Clone the repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd DocuMind-AI

```



\### 2. Backend setup



Create and activate a Python virtual environment:



```bash

python -m venv .venv

```



Windows:



```bash

.venv\\Scripts\\activate

```



Install dependencies:



```bash

pip install -r requirements.txt

```



\### 3. Install and run Ollama



Install Ollama and download the language model:



```bash

ollama pull qwen2.5:1.5b

```



Make sure Ollama is running locally.



\### 4. Start the backend



From the project root:



```bash

uvicorn backend.app.main:app --reload

```



Backend API:



http://localhost:8000



API documentation:



http://localhost:8000/docs



\### 5. Start the frontend



Open another terminal:



```bash

cd frontend

npm install

npm run dev

```



Frontend:



http://localhost:3000



\## 🧪 Tests



The project includes Python test scripts for the main RAG components, including:



\- Text chunking

\- PDF loading

\- Vector storage

\- Semantic retrieval

\- LLM integration

\- RAG pipeline



\## 🔒 Privacy



Documents, generated vector indexes, local environment files, and Python virtual environments are excluded from the Git repository.



The application is designed to use a locally running language model through Ollama.



\## 👩‍💻 Author



\*\*Kenza Bousbaa\*\*



Master's Student in Advanced Machine Learning and Multimedia Intelligence.



GitHub: \[kniza23](https://github.com/kniza23)



\---



\*DocuMind AI — Making document understanding smarter with RAG.\*

