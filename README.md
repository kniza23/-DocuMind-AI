<div align="center">

# 📚 DocuMind AI

### Intelligent PDF Document Assistant Powered by Retrieval-Augmented Generation

An AI-powered application that transforms PDF documents into an interactive knowledge base.

Ask questions, explore document content, generate summaries, and create quizzes using a local Large Language Model.

**Built with FastAPI · Next.js · FAISS · Hugging Face · Ollama**

</div>

---

## 📌 Overview

DocuMind AI is an intelligent document assistant based on **Retrieval-Augmented Generation (RAG)**.

The application allows users to upload multiple PDF documents, interact with their content through natural language questions, and receive contextual answers supported by relevant document sources.

It combines semantic search, vector embeddings, and a locally running Large Language Model to provide a document-based question-answering experience.

In addition to conversational document search, DocuMind AI includes automatic document summarization and multiple-choice quiz generation.

## 🖥️ Application Preview

### Main Dashboard

<!-- Replace with your actual screenshot -->

![DocuMind AI Dashboard](docs/screenshots/01-dashboard.png)

### Document Management

Upload, rename, delete, and select PDF documents.

![Document Management](docs/screenshots/02-document-management.png)

### AI Document Chat

Ask questions about your documents and receive contextual answers with source references.

![RAG Chat](docs/screenshots/03-rag-chat.png)

### Automatic Quiz Generation

Generate multiple-choice questions from selected PDF documents.

![Quiz Generation](docs/screenshots/04-quiz-generation.png)

### Quiz Correction

Review your answers, scores, correct options, and explanations.

![Quiz Correction](docs/screenshots/05-quiz-correction.png)

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 📄 Multi-PDF Upload | Import and manage multiple PDF documents. |
| 🔍 Semantic Search | Retrieve relevant passages using vector embeddings and FAISS. |
| 💬 AI Document Chat | Ask natural language questions about document content. |
| 📚 Source References | Display document sources associated with generated answers. |
| 📝 Document Summarization | Generate summaries from document content. |
| 🧠 Quiz Generation | Automatically generate multiple-choice questions. |
| ✅ Quiz Correction | Display scores, correct answers, and explanations. |
| 📂 Document Management | Rename and delete uploaded documents. |
| 🤖 Local LLM | Generate responses using Ollama without requiring a paid LLM API. |

---

## 🏗️ System Architecture

DocuMind AI follows a Retrieval-Augmented Generation architecture.

### RAG Pipeline

```text
             PDF Documents
                   |
                   v
           PDF Text Extraction
                   |
                   v
              Text Chunking
                   |
                   v
          Embedding Generation
          (Hugging Face Model)
                   |
                   v
            FAISS Vector Store
                   |
                   v
             User Question
                   |
                   v
           Semantic Retrieval
                   |
                   v
          Relevant Document Chunks
                   |
                   v
             Context Building
                   |
                   v
           Local LLM (Ollama)
                   |
                   v
          Generated Answer
                   |
                   v
          Answer + References
```

### Architecture Components

**1. Document Ingestion**

PDF files are uploaded and processed to extract their textual content.

**2. Text Chunking**

Extracted text is divided into smaller chunks to facilitate semantic retrieval.

**3. Embedding Generation**

Text chunks are converted into numerical vector representations using a Hugging Face sentence-transformer model.

**4. Vector Storage**

Embeddings are stored and indexed using FAISS for efficient similarity search.

**5. Semantic Retrieval**

When a user asks a question, the system retrieves the most relevant document chunks.

**6. Answer Generation**

The retrieved context is passed to a locally running LLM through Ollama to generate a contextual response.

**7. Source References**

Relevant document information is used to provide source references alongside generated answers.

---

## 🛠️ Technology Stack

### Backend

- Python
- FastAPI
- Uvicorn
- PyPDF

### Frontend

- Next.js
- React
- TypeScript
- CSS

### Artificial Intelligence & RAG

- Retrieval-Augmented Generation (RAG)
- Hugging Face
- Sentence Transformers
- FAISS
- Ollama
- Qwen 2.5

### Development Tools

- Git
- GitHub
- Visual Studio Code

---

## 📁 Project Structure

```text
DocuMind-AI/
│
├── backend/
│   └── app/
│       ├── main.py
│       └── services/
│           ├── pdf_loader.py
│           ├── chunker.py
│           ├── vector_store.py
│           ├── retriever.py
│           ├── llm_service.py
│           ├── rag_pipeline.py
│           └── quiz_generator.py
│
├── frontend/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── public/
│   └── package.json
│
├── data/
│   └── documents/
│
├── vectorstore/
│
├── docs/
│   └── screenshots/
│
├── test_chunker.py
├── test_llm.py
├── test_loader.py
├── test_rag.py
├── test_retriever.py
├── test_vector_store.py
│
├── requirements.txt
├── .gitignore
└── README.md
```

---

## ⚙️ Installation and Setup

### Prerequisites

Make sure you have installed:

- Python 3.12
- Node.js and npm
- Ollama
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/kniza23/-DocuMind-AI.git

cd -DocuMind-AI
```

### 2. Backend Installation

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```bash
.venv\Scripts\activate
```

Install Python dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Ollama

Install Ollama and download the language model:

```bash
ollama pull qwen2.5:1.5b
```

Make sure Ollama is running locally.

### 4. Start the Backend

From the project root:

```bash
uvicorn backend.app.main:app --reload
```

Backend:

http://localhost:8000

Interactive API documentation:

http://localhost:8000/docs

### 5. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:

http://localhost:3000

---

## 🔌 Backend API

The FastAPI backend exposes endpoints for document management, RAG interactions, and quiz operations.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API home |
| GET | `/documents` | Retrieve available documents |
| POST | `/upload` | Upload PDF documents |
| PATCH | `/documents/rename` | Rename a document |
| DELETE | `/documents/{filename}` | Delete a document |
| POST | `/ask` | Ask questions about documents |
| POST | `/quiz/generate` | Generate a quiz |
| POST | `/quiz/correct` | Correct quiz answers |

Interactive API documentation is available through Swagger UI at `/docs`.

---

## 🧪 Testing

The project includes test scripts covering the main components:

- PDF text extraction
- Text chunking
- Vector store creation
- Semantic retrieval
- LLM integration
- RAG pipeline

---

## 🔒 Privacy and Local Processing

DocuMind AI is designed to work with locally stored documents and a locally running language model.

- PDF documents are not included in the public repository.
- Generated vector indexes are excluded from Git.
- Environment files and local Python environments are excluded.
- Ollama provides local LLM inference.

---

## 🚀 Future Improvements

- Improve retrieval quality and relevance.
- Add more advanced document analysis capabilities.
- Improve conversational memory.
- Add evaluation metrics for RAG performance.
- Expand support for additional document formats.

---

## 👩‍💻 Author

**Kenza Bousbaa**

Master's Student in Advanced Machine Learning and Multimedia Intelligence.

- GitHub: [@kniza23](https://github.com/kniza23)

---

<div align="center">

**DocuMind AI**

*Turning documents into interactive knowledge with RAG.*

</div>
