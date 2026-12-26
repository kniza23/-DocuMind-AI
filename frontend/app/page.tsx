"use client";

import { useEffect, useRef, useState } from "react";

const API_URL = "http://localhost:8000";

type DocumentItem = string;

type Source = {
  source: string;
  page: number;
  score: number;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

type Conversation = {
  id: string;
  title: string;
  messages: Message[];
  sources?: string[];
  source?: string;
  updatedAt: number;
};

type QuizQuestion = {
  id: string;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
};

type QuizCorrection = {
  id: string;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
};

type QuizResult = {
  filename: string;
  score: number;
  total_questions: number;
  percentage: number;
  corrections: QuizCorrection[];
};

const suggestions = [
  {
    icon: "📖",
    title: "Résumer un document",
    description: "Obtenir les idées principales d'un PDF.",
    question: "Résume les idées principales du document.",
  },
  {
    icon: "🔍",
    title: "Rechercher une information",
    description: "Trouver rapidement une information précise.",
    question: "Quels sont les principaux objectifs de ce document ?",
  },
  {
    icon: "⚖️",
    title: "Comparer des informations",
    description: "Comparer les informations de plusieurs documents.",
    question: "Compare les informations présentes dans les documents.",
  },
  {
    icon: "💡",
    title: "Expliquer un concept",
    description: "Comprendre un sujet à partir des PDF.",
    question: "Explique-moi les concepts importants de ce document.",
  },
];

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Connexion au serveur...");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Navigation entre les deux fonctionnalités
  const [activeView, setActiveView] = useState<"chat" | "quiz">("chat");

  // États du QCM
  const [quizDocument, setQuizDocument] = useState("");
  const [quizNumber, setQuizNumber] = useState(5);
  const [quizId, setQuizId] = useState("");
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ==========================================
  // CHARGER LES DOCUMENTS
  // ==========================================

  async function loadDocuments() {
    try {
      const response = await fetch(`${API_URL}/documents`);

      if (!response.ok) {
        throw new Error("Impossible de récupérer les documents.");
      }

      const data = await response.json();

      setDocuments(data.documents || []);
      setStatus("Assistant prêt");
    } catch {
      setStatus("Serveur indisponible");
    }
  }

  // ==========================================
  // CHARGER LES DOCUMENTS ET L'HISTORIQUE
  // ==========================================

  useEffect(() => {
    loadDocuments();

    try {
      const saved = localStorage.getItem("documind_conversations");
      const parsed: Conversation[] = saved ? JSON.parse(saved) : [];

      if (parsed.length > 0) {
        const normalized = parsed.map((conversation) => ({
          ...conversation,
          sources:
            conversation.sources ||
            (conversation.source ? [conversation.source] : []),
        }));

        setConversations(normalized);

        const savedActiveId = localStorage.getItem(
          "documind_active_conversation"
        );

        const active =
          normalized.find((c) => c.id === savedActiveId) || normalized[0];

        setActiveConversationId(active.id);
        setMessages(active.messages || []);
        setSelectedSources(active.sources || []);
      } else {
        const id = crypto.randomUUID();

        setActiveConversationId(id);

        setConversations([
          {
            id,
            title: "Nouvelle conversation",
            messages: [],
            sources: [],
            updatedAt: Date.now(),
          },
        ]);
      }
    } catch (error) {
      console.error("Erreur de chargement de l'historique :", error);
    }

    setHistoryLoaded(true);
  }, []);

  // ==========================================
  // METTRE A JOUR LA CONVERSATION ACTIVE
  // ==========================================

  useEffect(() => {
    if (!historyLoaded || !activeConversationId) return;

    setConversations((previous) => {
      const existing = previous.find(
        (c) => c.id === activeConversationId
      );

      const firstQuestion = messages.find(
        (m) => m.role === "user"
      );

      const title =
        existing && existing.title !== "Nouvelle conversation"
          ? existing.title
          : firstQuestion
            ? firstQuestion.content.slice(0, 40)
            : "Nouvelle conversation";

      const updated: Conversation = {
        id: activeConversationId,
        title,
        messages,
        sources: selectedSources,
        updatedAt: Date.now(),
      };

      if (existing) {
        return previous.map((c) =>
          c.id === activeConversationId ? updated : c
        );
      }

      return [updated, ...previous];
    });
  }, [messages, activeConversationId, selectedSources, historyLoaded]);

  // ==========================================
  // SAUVEGARDER L'HISTORIQUE
  // ==========================================

  useEffect(() => {
    if (!historyLoaded) return;

    localStorage.setItem(
      "documind_conversations",
      JSON.stringify(conversations)
    );

    if (activeConversationId) {
      localStorage.setItem(
        "documind_active_conversation",
        activeConversationId
      );
    }
  }, [conversations, activeConversationId, historyLoaded]);

  // ==========================================
  // DEFILEMENT AUTOMATIQUE
  // ==========================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // ==========================================
  // IMPORTER UN PDF
  // ==========================================

  async function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Veuillez sélectionner un fichier PDF.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Erreur lors de l'importation.");
      }

      await loadDocuments();

      setSelectedSources((previous) =>
        previous.includes(file.name)
          ? previous
          : [...previous, file.name]
      );

      setQuizDocument(file.name);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `Le document "${file.name}" a été importé et indexé avec succès. Tu peux maintenant lui poser des questions.`,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue."
      );
    } finally {
      setUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  // ==========================================
  // ENVOYER UNE QUESTION AU CHATBOT
  // ==========================================

  async function sendMessage(text?: string) {
    const currentQuestion = (text ?? question).trim();

    if (!currentQuestion || loading) return;

    if (selectedSources.length === 0) {
      setError("Veuillez sélectionner au moins un document PDF.");
      return;
    }

    setError("");

    const userMessage: Message = {
      role: "user",
      content: currentQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: currentQuestion,
          sources: selectedSources,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Erreur lors de la réponse.");
      }

      const assistantMessage: Message = {
        role: "assistant",
        content: data.answer,
        sources: data.sources || [],
      };

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de contacter le serveur."
      );
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // GENERER UN QCM
  // ==========================================

  async function generateQuiz() {
    if (!quizDocument) {
      setQuizError("Veuillez sélectionner un document PDF.");
      return;
    }

    setQuizLoading(true);
    setQuizError("");
    setQuizResult(null);
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizId("");

    try {
      const response = await fetch(`${API_URL}/quiz/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filename: quizDocument,
          number_of_questions: quizNumber,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Erreur lors de la génération du QCM."
        );
      }

      setQuizId(data.quiz_id);
      setQuizQuestions(data.questions || {});
    } catch (err) {
      setQuizError(
        err instanceof Error
          ? err.message
          : "Impossible de générer le QCM."
      );
    } finally {
      setQuizLoading(false);
    }
  }

  // ==========================================
  // SELECTIONNER UNE REPONSE
  // ==========================================

  function selectQuizAnswer(questionId: string, answer: string) {
    if (quizResult) return;

    setQuizAnswers((previous) => ({
      ...previous,
      [questionId]: answer,
    }));
  }

  // ==========================================
  // CORRIGER LE QCM
  // ==========================================

  async function submitQuiz() {
    if (!quizId || quizQuestions.length === 0) return;

    const unanswered = quizQuestions.filter(
      (q) => !quizAnswers[q.id]
    );

    if (unanswered.length > 0) {
      setQuizError(
        `Veuillez répondre à toutes les questions. Il reste ${unanswered.length} question(s).`
      );
      return;
    }

    setQuizLoading(true);
    setQuizError("");

    try {
      const response = await fetch(`${API_URL}/quiz/correct`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          quiz_id: quizId,
          answers: quizAnswers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Erreur lors de la correction du QCM."
        );
      }

      setQuizResult(data);
    } catch (err) {
      setQuizError(
        err instanceof Error
          ? err.message
          : "Impossible de corriger le QCM."
      );
    } finally {
      setQuizLoading(false);
    }
  }

  // ==========================================
  // RECOMMENCER UN QCM
  // ==========================================

  function resetQuiz() {
    setQuizId("");
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizResult(null);
    setQuizError("");
  }

  // ==========================================
  // NOUVELLE CONVERSATION
  // ==========================================

  function newChat() {
    const id = crypto.randomUUID();

    setActiveConversationId(id);
    setMessages([]);
    setQuestion("");
    setError("");
    setSelectedSources([]);
    setActiveView("chat");
  }

  // ==========================================
  // OUVRIR UNE ANCIENNE CONVERSATION
  // ==========================================

  function openConversation(conversation: Conversation) {
    setActiveConversationId(conversation.id);
    setMessages(conversation.messages);

    setSelectedSources(
      conversation.sources ||
        (conversation.source ? [conversation.source] : [])
    );

    setQuestion("");
    setError("");
    setActiveView("chat");
  }

  // ==========================================
  // RENOMMER UNE CONVERSATION
  // ==========================================

  function renameConversation(id: string) {
    const conversation = conversations.find((c) => c.id === id);

    if (!conversation) return;

    const newTitle = window.prompt(
      "Donner un nouveau nom à cette conversation :",
      conversation.title
    );

    if (!newTitle || !newTitle.trim()) return;

    setConversations((previous) =>
      previous.map((c) =>
        c.id === id
          ? { ...c, title: newTitle.trim() }
          : c
      )
    );

    setOpenMenuId(null);
  }

  // ==========================================
  // SUPPRIMER UNE CONVERSATION
  // ==========================================

  function deleteConversation(id: string) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette conversation ?"
    );

    if (!confirmed) return;

    const remaining = conversations.filter((c) => c.id !== id);

    if (id === activeConversationId) {
      if (remaining.length > 0) {
        setActiveConversationId(remaining[0].id);
        setMessages(remaining[0].messages);

        setSelectedSources(
          remaining[0].sources ||
            (remaining[0].source ? [remaining[0].source] : [])
        );
      } else {
        const newId = crypto.randomUUID();

        setActiveConversationId(newId);
        setMessages([]);
        setSelectedSources([]);
      }
    }

    setConversations(remaining);
    setOpenMenuId(null);
    setQuestion("");
    setError("");
  }

  // ==========================================
  // RENOMMER UN DOCUMENT
  // ==========================================

  async function renameDocument(oldName: string) {
    const newName = window.prompt(
      "Nouveau nom du document :",
      oldName.replace(/\.pdf$/i, "")
    );

    if (!newName || !newName.trim()) return;

    const filename = newName.trim().endsWith(".pdf")
      ? newName.trim()
      : `${newName.trim()}.pdf`;

    try {
      const response = await fetch(`${API_URL}/documents/rename`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          old_filename: oldName,
          new_filename: filename,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Erreur lors du renommage.");
      }

      setSelectedSources((previous) =>
        previous.map((name) =>
          name === oldName ? filename : name
        )
      );

      setConversations((previous) =>
        previous.map((conversation) => ({
          ...conversation,
          sources: (
            conversation.sources ||
            (conversation.source ? [conversation.source] : [])
          ).map((name) =>
            name === oldName ? filename : name
          ),
        }))
      );

      if (quizDocument === oldName) {
        setQuizDocument(filename);
        resetQuiz();
      }

      await loadDocuments();
      setOpenMenuId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur de renommage."
      );
    }
  }

  // ==========================================
  // SUPPRIMER UN DOCUMENT
  // ==========================================

  async function deleteDocument(filename: string) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer "${filename}" ?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/documents/${encodeURIComponent(filename)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Erreur lors de la suppression.");
      }

      setSelectedSources((previous) =>
        previous.filter((name) => name !== filename)
      );

      setConversations((previous) =>
        previous.map((conversation) => ({
          ...conversation,
          sources: (
            conversation.sources ||
            (conversation.source ? [conversation.source] : [])
          ).filter((name) => name !== filename),
        }))
      );

      if (quizDocument === filename) {
        setQuizDocument("");
        resetQuiz();
      }

      await loadDocuments();
      setOpenMenuId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur de suppression."
      );
    }
  }

  // ==========================================
  // SELECTION DES DOCUMENTS DU CHATBOT
  // ==========================================

  function toggleDocumentSelection(document: string) {
    setSelectedSources((previous) =>
      previous.includes(document)
        ? previous.filter((name) => name !== document)
        : [...previous, document]
    );
  }

  function selectAllDocuments() {
    setSelectedSources([...documents]);
  }

  function deselectAllDocuments() {
    setSelectedSources([]);
  }

  // ==========================================
  // STYLE COMMUN DES BOUTONS QCM
  // ==========================================

  const quizButtonStyle = {
    border: "none",
    borderRadius: "10px",
    padding: "12px 20px",
    background: "#6558e8",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
  } as const;

  // ==========================================
  // INTERFACE
  // ==========================================

  return (
    <main className="app-container">

      {/* BARRE LATERALE */}
      <aside className="sidebar">

        <div className="logo">
          <div className="logo-icon">✦</div>

          <div>
            <div className="logo-name">DocuMind AI</div>
            <div className="logo-subtitle">
              Your intelligent PDF assistant
            </div>
          </div>
        </div>

        <button
          className="new-chat-button"
          onClick={newChat}
        >
          + Nouvelle conversation
        </button>

        {/* NAVIGATION */}
        <div className="sidebar-section">
          <div className="section-title">
            Fonctionnalités
          </div>

          <div style={{ padding: "0 10px", display: "grid", gap: "7px" }}>

            <button
              type="button"
              onClick={() => setActiveView("chat")}
              style={{
                padding: "11px",
                borderRadius: "9px",
                border: "none",
                textAlign: "left",
                cursor: "pointer",
                background: activeView === "chat" ? "#eeeaff" : "transparent",
                color: activeView === "chat" ? "#6558e8" : "inherit",
                fontWeight: activeView === "chat" ? 600 : 400,
              }}
            >
              💬 Assistant documentaire
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView("quiz");
                setError("");
              }}
              style={{
                padding: "11px",
                borderRadius: "9px",
                border: "none",
                textAlign: "left",
                cursor: "pointer",
                background: activeView === "quiz" ? "#eeeaff" : "transparent",
                color: activeView === "quiz" ? "#6558e8" : "inherit",
                fontWeight: activeView === "quiz" ? 600 : 400,
              }}
            >
              📝 Générer un QCM
            </button>

          </div>
        </div>

        {/* HISTORIQUE */}
        <div className="sidebar-section">

          <div className="section-title">
            Historique
          </div>

          <div className="document-list">

            {conversations
              .slice()
              .sort((a, b) => b.updatedAt - a.updatedAt)
              .map((conversation) => (

                <div
                  key={conversation.id}
                  className={`conversation-item ${
                    activeConversationId === conversation.id
                      ? "active"
                      : ""
                  }`}
                >

                  <button
                    className="conversation-title"
                    onClick={() => openConversation(conversation)}
                    title={conversation.title}
                  >
                    <span>💬</span>

                    <span className="document-name">
                      {conversation.title}
                    </span>
                  </button>

                  <button
                    className="conversation-menu-button"
                    onClick={(event) => {
                      event.stopPropagation();

                      setOpenMenuId(
                        openMenuId === conversation.id
                          ? null
                          : conversation.id
                      );
                    }}
                  >
                    ⋯
                  </button>

                  {openMenuId === conversation.id && (

                    <div className="conversation-menu">

                      <button
                        onClick={() => renameConversation(conversation.id)}
                      >
                        ✏️ Renommer
                      </button>

                      <button
                        className="delete-option"
                        onClick={() => deleteConversation(conversation.id)}
                      >
                        🗑️ Supprimer
                      </button>

                    </div>

                  )}

                </div>

              ))}

          </div>
        </div>

        {/* BIBLIOTHEQUE PDF */}
        <div className="sidebar-section">

          <div className="section-title">
            Bibliothèque PDF
          </div>

          {documents.length > 0 && (
            <div style={{ padding: "0 10px 9px", fontSize: "11px", color: "#85869a" }}>

              <div style={{ marginBottom: "7px" }}>
                {selectedSources.length} document(s) sélectionné(s)
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>

                <button
                  type="button"
                  onClick={selectAllDocuments}
                  style={{ border: 0, background: "none", color: "#6558e8", cursor: "pointer", padding: 0, fontSize: "11px" }}
                >
                  Tout sélectionner
                </button>

                <button
                  type="button"
                  onClick={deselectAllDocuments}
                  style={{ border: 0, background: "none", color: "#6558e8", cursor: "pointer", padding: 0, fontSize: "11px" }}
                >
                  Tout désélectionner
                </button>

              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={handleUpload}
          />

          <div className="document-list">

            {documents.length === 0 ? (

              <div
                style={{
                  fontSize: "12px",
                  color: "#a0a2b0",
                  padding: "10px",
                }}
              >
                Aucun document importé.
              </div>

            ) : (

              documents.map((document) => (

                <div
                  key={document}
                  className={`pdf-item ${
                    selectedSources.includes(document) ? "active" : ""
                  }`}
                >

                  <label
                    className="pdf-title-button"
                    title={document}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >

                    <input
                      type="checkbox"
                      checked={selectedSources.includes(document)}
                      onChange={() => toggleDocumentSelection(document)}
                      aria-label={`Sélectionner ${document}`}
                      style={{
                        flexShrink: 0,
                        accentColor: "#6558e8",
                        cursor: "pointer",
                      }}
                    />

                    <span className="pdf-icon">▤</span>

                    <span className="document-name">
                      {document}
                    </span>

                  </label>

                  <button
                    className="pdf-menu-button"
                    onClick={() =>
                      setOpenMenuId(
                        openMenuId === `pdf-${document}`
                          ? null
                          : `pdf-${document}`
                      )
                    }
                    title="Options du document"
                  >
                    ⋯
                  </button>

                  {openMenuId === `pdf-${document}` && (

                    <div className="conversation-menu pdf-context-menu">

                      <button onClick={() => renameDocument(document)}>
                        ✏️ Renommer
                      </button>

                      <button
                        className="delete-option"
                        onClick={() => deleteDocument(document)}
                      >
                        🗑️ Supprimer
                      </button>

                    </div>

                  )}

                </div>

              ))

            )}

          </div>
        </div>

        {/* ETAT DU SERVEUR */}
        <div className="sidebar-bottom">

          <div className="status-indicator">
            <span
              className="status-dot"
              style={{
                background:
                  status === "Assistant prêt"
                    ? "#26bd83"
                    : "#e5a43b",
              }}
            />

            {status}
          </div>

          <div
            style={{
              fontSize: "10px",
              color: "#a0a2b0",
              marginTop: "10px",
            }}
          >
            Propulsé par Ollama & FastAPI
          </div>

        </div>

      </aside>

      {/* CONTENU PRINCIPAL */}
      <section className="main-content">

        {/* BARRE SUPERIEURE */}
        <header className="topbar">

          <div>
            <div className="topbar-title">
              {activeView === "chat"
                ? "Assistant documentaire"
                : "Génération de QCM"}
            </div>

            <div className="topbar-subtitle">
              {activeView === "chat"
                ? "Interrogez vos documents avec l'intelligence artificielle"
                : "Testez vos connaissances à partir de vos documents PDF"}
            </div>
          </div>

          <div className="topbar-badge">
            ✦ IA locale
          </div>

        </header>

        {/* ====================================== */}
        {/* VUE CHATBOT */}
        {/* ====================================== */}

        {activeView === "chat" && (

          <div className="chat-area">

            {/* ECRAN D'ACCUEIL */}
            {messages.length === 0 && (

              <div className="welcome">

                <div className="welcome-icon">
                  ✨
                </div>

                <h1>
                  Vos documents,
                  <br />
                  <span>plus intelligents.</span>
                </h1>

                <p>
                  Bienvenue sur DocuMind AI. Importez vos fichiers PDF
                  et posez vos questions. Votre assistant analyse
                  vos documents pour vous fournir des réponses
                  pertinentes et leurs sources.
                </p>

                <div className="suggestions">

                  {suggestions.map((item) => (

                    <button
                      key={item.title}
                      className="suggestion-card"
                      onClick={() => sendMessage(item.question)}
                      disabled={loading}
                      style={{
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >

                      <div className="suggestion-icon">
                        {item.icon}
                      </div>

                      <div className="suggestion-title">
                        {item.title}
                      </div>

                      <div className="suggestion-description">
                        {item.description}
                      </div>

                    </button>

                  ))}

                </div>

              </div>

            )}

            {/* MESSAGES */}
            <div className="messages">

              {messages.map((message, index) => (

                <div
                  key={index}
                  className={`message ${message.role}`}
                >

                  {message.role === "assistant" && (
                    <div className="message-avatar">
                      ✦
                    </div>
                  )}

                  <div className="message-content">

                    {message.content}

                    {message.sources &&
                      message.sources.length > 0 && (

                        <div className="message-sources">

                          <strong>📚 Sources utilisées</strong>

                          {message.sources.map((source, sourceIndex) => (

                            <div key={sourceIndex}>
                              📄 {source.source} — Page {source.page}
                            </div>

                          ))}

                        </div>

                      )}

                  </div>

                  {message.role === "user" && (

                    <div
                      className="message-avatar"
                      style={{
                        background: "#6558e8",
                        color: "white",
                      }}
                    >
                      U
                    </div>

                  )}

                </div>

              ))}

              {loading && (

                <div className="message">

                  <div className="message-avatar">
                    ✦
                  </div>

                  <div className="message-content">
                    Analyse de vos documents en cours...
                  </div>

                </div>

              )}

              <div ref={messagesEndRef} />

            </div>

            {/* ERREURS */}
            {error && (

              <div
                style={{
                  color: "#d34c5c",
                  background: "#fff0f1",
                  padding: "12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  marginBottom: "12px",
                }}
              >
                {error}
              </div>

            )}

            {/* ZONE DE SAISIE */}
            <div className="input-container">

              <textarea
                className="chat-input"
                placeholder="Posez votre question sur vos documents..."
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                disabled={loading}
              />

              <div className="input-footer">

                <button
                  type="button"
                  className="upload-chat-button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading
                    ? "⏳ Importation..."
                    : "📎 Importer un PDF"}
                </button>

                <span className="input-hint">
                  Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne
                </span>

                <button
                  className="send-button"
                  onClick={() => sendMessage()}
                  disabled={
                    loading ||
                    !question.trim() ||
                    selectedSources.length === 0
                  }
                >
                  Envoyer ↑
                </button>

              </div>

            </div>

            <div className="footer-note">
              DocuMind AI peut produire des réponses incorrectes.
              Vérifiez les sources citées.
            </div>

          </div>

        )}

        {/* ====================================== */}
        {/* VUE GENERATION DE QCM */}
        {/* ====================================== */}

        {activeView === "quiz" && (

          <div
            className="chat-area"
            style={{
              overflowY: "auto",
              padding: "30px",
            }}
          >

            <div
              style={{
                maxWidth: "850px",
                width: "100%",
                margin: "0 auto",
              }}
            >

              {/* PRESENTATION */}
              <div style={{ marginBottom: "28px" }}>

                <div
                  style={{
                    fontSize: "35px",
                    marginBottom: "12px",
                  }}
                >
                  📝
                </div>

                <h1
                  style={{
                    fontSize: "27px",
                    fontWeight: 700,
                    marginBottom: "10px",
                  }}
                >
                  Générer un QCM
                </h1>

                <p
                  style={{
                    color: "#85869a",
                    fontSize: "14px",
                    lineHeight: 1.7,
                  }}
                >
                  Sélectionnez un document PDF et laissez l'intelligence
                  artificielle créer automatiquement un questionnaire
                  pour tester vos connaissances.
                </p>

              </div>

              {/* CONFIGURATION DU QCM */}
              {quizQuestions.length === 0 && (

                <div
                  style={{
                    background: "#ffffff",
                    padding: "25px",
                    borderRadius: "16px",
                    border: "1px solid #e9e8f2",
                    boxShadow: "0 4px 18px rgba(0,0,0,0.03)",
                  }}
                >

                  <h2
                    style={{
                      fontSize: "17px",
                      fontWeight: 650,
                      marginBottom: "20px",
                    }}
                  >
                    Configuration du questionnaire
                  </h2>

                  {/* CHOIX DU PDF */}
                  <div style={{ marginBottom: "20px" }}>

                    <label
                      style={{
                        display: "block",
                        fontSize: "13px",
                        fontWeight: 600,
                        marginBottom: "9px",
                      }}
                    >
                      📄 Choisir un document PDF
                    </label>

                    <select
                      value={quizDocument}
                      onChange={(event) => {
                        setQuizDocument(event.target.value);
                        resetQuiz();
                      }}
                      disabled={quizLoading}
                      style={{
                        width: "100%",
                        padding: "13px",
                        border: "1px solid #dedde9",
                        borderRadius: "9px",
                        outline: "none",
                        background: "#ffffff",
                        color: "#333",
                        fontSize: "13px",
                      }}
                    >

                      <option value="">
                        Sélectionner un document...
                      </option>

                      {documents.map((document) => (

                        <option key={document} value={document}>
                          {document}
                        </option>

                      ))}

                    </select>

                    {documents.length === 0 && (

                      <p
                        style={{
                          fontSize: "12px",
                          color: "#d34c5c",
                          marginTop: "9px",
                        }}
                      >
                        Aucun PDF disponible. Importez d'abord un document.
                      </p>

                    )}

                  </div>

                  {/* NOMBRE DE QUESTIONS */}
                  <div style={{ marginBottom: "23px" }}>

                    <label
                      style={{
                        display: "block",
                        fontSize: "13px",
                        fontWeight: 600,
                        marginBottom: "9px",
                      }}
                    >
                      🔢 Nombre de questions
                    </label>

                    <select
                      value={quizNumber}
                      onChange={(event) =>
                        setQuizNumber(Number(event.target.value))
                      }
                      disabled={quizLoading}
                      style={{
                        width: "100%",
                        padding: "13px",
                        border: "1px solid #dedde9",
                        borderRadius: "9px",
                        outline: "none",
                        background: "#ffffff",
                        color: "#333",
                        fontSize: "13px",
                      }}
                    >

                      <option value={5}>5 questions</option>
                      <option value={10}>10 questions</option>
                      <option value={15}>15 questions</option>

                    </select>

                  </div>

                  {/* BOUTON GENERER */}
                  <button
                    type="button"
                    onClick={generateQuiz}
                    disabled={!quizDocument || quizLoading}
                    style={{
                      ...quizButtonStyle,
                      width: "100%",
                      opacity: !quizDocument || quizLoading ? 0.6 : 1,
                    }}
                  >

                    {quizLoading
                      ? "⏳ Génération en cours avec Ollama..."
                      : "✨ Générer mon QCM"}

                  </button>

                  {quizLoading && (

                    <p
                      style={{
                        fontSize: "12px",
                        color: "#85869a",
                        textAlign: "center",
                        marginTop: "12px",
                      }}
                    >
                      L'IA analyse votre document et prépare les questions.
                      Cela peut prendre quelques minutes.
                    </p>

                  )}

                </div>

              )}

              {/* ERREUR QCM */}
              {quizError && (

                <div
                  style={{
                    background: "#fff0f1",
                    color: "#d34c5c",
                    padding: "13px",
                    borderRadius: "10px",
                    fontSize: "13px",
                    marginTop: "18px",
                  }}
                >
                  ⚠️ {quizError}
                </div>

              )}

              {/* QUESTIONS DU QCM */}
              {quizQuestions.length > 0 && !quizResult && (

                <div>

                  <div
                    style={{
                      background: "#eeeaff",
                      color: "#6558e8",
                      borderRadius: "12px",
                      padding: "15px",
                      marginBottom: "20px",
                      fontSize: "13px",
                    }}
                  >
                    📄 Document : <strong>{quizDocument}</strong>
                    <br />
                    📝 {quizQuestions.length} questions
                    <br />
                    ✅ {Object.keys(quizAnswers).length} réponse(s) sélectionnée(s)
                  </div>

                  {quizQuestions.map((q, index) => (

                    <div
                      key={q.id}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e9e8f2",
                        borderRadius: "14px",
                        padding: "22px",
                        marginBottom: "17px",
                        boxShadow: "0 3px 12px rgba(0,0,0,0.025)",
                      }}
                    >

                      <div
                        style={{
                          fontSize: "11px",
                          color: "#6558e8",
                          fontWeight: 700,
                          marginBottom: "10px",
                        }}
                      >
                        QUESTION {index + 1} / {quizQuestions.length}
                      </div>

                      <h3
                        style={{
                          fontSize: "15px",
                          lineHeight: 1.6,
                          fontWeight: 650,
                          marginBottom: "17px",
                        }}
                      >
                        {q.question}
                      </h3>

                      <div
                        style={{
                          display: "grid",
                          gap: "10px",
                        }}
                      >

                        {(["A", "B", "C", "D"] as const).map((option) => {

                          const isSelected = quizAnswers[q.id] === option;

                          return (

                            <button
                              key={option}
                              type="button"
                              onClick={() =>
                                selectQuizAnswer(q.id, option)
                              }
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                width: "100%",
                                padding: "13px",
                                borderRadius: "9px",
                                border: isSelected
                                  ? "1.5px solid #6558e8"
                                  : "1px solid #e5e4ed",
                                background: isSelected
                                  ? "#f1efff"
                                  : "#ffffff",
                                color: "#333",
                                textAlign: "left",
                                cursor: "pointer",
                                fontSize: "13px",
                                lineHeight: 1.5,
                              }}
                            >

                              <span
                                style={{
                                  width: "27px",
                                  height: "27px",
                                  minWidth: "27px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderRadius: "50%",
                                  background: isSelected
                                    ? "#6558e8"
                                    : "#f0eff5",
                                  color: isSelected
                                    ? "#ffffff"
                                    : "#666",
                                  fontWeight: 700,
                                }}
                              >
                                {option}
                              </span>

                              <span>
                                {q.options[option]}
                              </span>

                            </button>

                          );

                        })}

                      </div>

                    </div>

                  ))}

                  <button
                    type="button"
                    onClick={submitQuiz}
                    disabled={quizLoading}
                    style={{
                      ...quizButtonStyle,
                      width: "100%",
                      padding: "15px",
                      marginTop: "5px",
                      opacity: quizLoading ? 0.6 : 1,
                    }}
                  >
                    {quizLoading
                      ? "⏳ Correction en cours..."
                      : "Valider mes réponses"}
                  </button>

                </div>

              )}

              {/* RESULTATS ET CORRECTIONS */}
              {quizResult && (

                <div>

                  {/* SCORE */}
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1px solid #e9e8f2",
                      borderRadius: "16px",
                      padding: "28px",
                      textAlign: "center",
                      marginBottom: "22px",
                    }}
                  >

                    <div style={{ fontSize: "38px", marginBottom: "10px" }}>
                      {quizResult.percentage >= 80
                        ? "🏆"
                        : quizResult.percentage >= 50
                          ? "👏"
                          : "📚"}
                    </div>

                    <h2
                      style={{
                        fontSize: "22px",
                        fontWeight: 700,
                        marginBottom: "10px",
                      }}
                    >
                      Résultat du QCM
                    </h2>

                    <div
                      style={{
                        fontSize: "42px",
                        fontWeight: 800,
                        color: "#6558e8",
                        marginBottom: "8px",
                      }}
                    >
                      {quizResult.percentage}%
                    </div>

                    <p
                      style={{
                        fontSize: "14px",
                        color: "#777",
                      }}
                    >
                      {quizResult.score} bonne(s) réponse(s) sur{" "}
                      {quizResult.total_questions}
                    </p>

                    <div
                      style={{
                        height: "9px",
                        background: "#eeeef3",
                        borderRadius: "20px",
                        overflow: "hidden",
                        marginTop: "20px",
                      }}
                    >

                      <div
                        style={{
                          width: `${quizResult.percentage}%`,
                          height: "100%",
                          background: "#6558e8",
                          borderRadius: "20px",
                        }}
                      />

                    </div>

                    <p
                      style={{
                        fontSize: "12px",
                        color: "#85869a",
                        marginTop: "12px",
                      }}
                    >
                      Document : {quizResult.filename}
                    </p>

                  </div>

                  {/* CORRECTIONS */}
                  <h2
                    style={{
                      fontSize: "18px",
                      fontWeight: 700,
                      marginBottom: "15px",
                    }}
                  >
                    📋 Correction détaillée
                  </h2>

                  {quizResult.corrections.map((correction, index) => (

                    <div
                      key={correction.id}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e9e8f2",
                        borderRadius: "13px",
                        padding: "20px",
                        marginBottom: "14px",
                      }}
                    >

                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: "#85869a",
                          marginBottom: "9px",
                        }}
                      >
                        QUESTION {index + 1}
                      </div>

                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: 650,
                          lineHeight: 1.6,
                          marginBottom: "14px",
                        }}
                      >
                        {correction.question}
                      </h3>

                      {(["A", "B", "C", "D"] as const).map((option) => {

                        const isCorrect =
                          option === correction.correct_answer;

                        const isUserAnswer =
                          option === correction.user_answer;

                        return (

                          <div
                            key={option}
                            style={{
                              padding: "10px",
                              borderRadius: "8px",
                              marginBottom: "7px",
                              fontSize: "12px",
                              lineHeight: 1.5,
                              border: isCorrect
                                ? "1px solid #8bd6ae"
                                : isUserAnswer
                                  ? "1px solid #f0a1a1"
                                  : "1px solid #eeeeF2",
                              background: isCorrect
                                ? "#edfff4"
                                : isUserAnswer
                                  ? "#fff0f0"
                                  : "#ffffff",
                              color: "#333",
                            }}
                          >

                            <strong>{option}.</strong>{" "}
                            {correction.options[option]}

                            {isCorrect && (
                              <span style={{ color: "#159653", fontWeight: 700 }}>
                                {" "}✓ Bonne réponse
                              </span>
                            )}

                            {isUserAnswer && !isCorrect && (
                              <span style={{ color: "#d34c5c", fontWeight: 700 }}>
                                {" "}✗ Votre réponse
                              </span>
                            )}

                          </div>

                        );

                      })}

                      <div
                        style={{
                          marginTop: "13px",
                          padding: "12px",
                          background: correction.is_correct
                            ? "#edfff4"
                            : "#fff8eb",
                          borderRadius: "8px",
                          fontSize: "12px",
                          lineHeight: 1.6,
                          color: "#555",
                        }}
                      >

                        <strong>
                          {correction.is_correct
                            ? "✅ Bonne réponse !"
                            : "❌ Réponse incorrecte"}
                        </strong>

                        <p style={{ marginTop: "6px" }}>
                          {correction.explanation}
                        </p>

                      </div>

                    </div>

                  ))}

                  {/* RECOMMENCER */}
                  <button
                    type="button"
                    onClick={resetQuiz}
                    style={{
                      ...quizButtonStyle,
                      width: "100%",
                      padding: "15px",
                      marginTop: "8px",
                    }}
                  >
                    ↻ Générer un nouveau QCM
                  </button>

                </div>

              )}

            </div>

          </div>

        )}

      </section>

    </main>
  );
}