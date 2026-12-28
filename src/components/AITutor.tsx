
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  Bot,
  Send,
  UserRound,
  LoaderCircle,
  Trash2,
  Sparkles,
  Cloud,
  CloudOff,
  Check,
  RefreshCw,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

import "katex/dist/katex.min.css";
import { askAuraAI } from "../services/aiService";

import {
  getChatHistory,
  saveChatHistory,
  deleteChatHistory,
  limitChatHistory,
} from "../services/aiChatStorageService";

import type {
  ChatMessage,
  ChatStorageKey,
} from "../services/aiChatStorageService";

import { auth } from "../services/firebase";

import "../styles/ai.css";

interface AITutorProps {
  subjectId: string;
  moduleId: string;
  topicId: string;
  subject: string;
  topic: string;
}

interface TutorViewerProps extends AITutorProps {
  userId: string;
}

export default function AITutor(
  props: AITutorProps
) {
  const userId = auth.currentUser?.uid ?? "";

  return (
    <TutorViewer
      key={JSON.stringify([
        userId,
        props.subjectId,
        props.moduleId,
        props.topicId,
      ])}
      {...props}
      userId={userId}
    />
  );
}

function TutorViewer({
  subjectId,
  moduleId,
  topicId,
  subject,
  topic,
  userId,
}: TutorViewerProps) {

  const [messages, setMessages] =
    useState<ChatMessage[]>([]);

  const [question, setQuestion] = useState("");

  const [loading, setLoading] = useState(false);

  const [loadingHistory, setLoadingHistory] =
    useState(true);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [error, setError] = useState("");

  const [storageError, setStorageError] =
    useState("");

  const [historyFailed, setHistoryFailed] =
    useState(false);

  const [reloadCount, setReloadCount] =
    useState(0);

  const busyRef = useRef(false);

  const messagesEndRef =
    useRef<HTMLDivElement | null>(null);

  const storageKey: ChatStorageKey = {
    subjectId,
    moduleId,
    topicId,
  };

  const suggestions = [
    "Explain this topic in simple words.",
    "Give me a practical example.",
    "What are the important exam questions?",
    "Explain this topic step by step.",
  ];

  const busy =
    loading ||
    loadingHistory ||
    saving;

  // LOAD SAVED CONVERSATION

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setLoadingHistory(true);
      setStorageError("");
      setHistoryFailed(false);

      try {
        const history = await getChatHistory(
          {
            subjectId,
            moduleId,
            topicId,
          },
          userId
        );

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) {
          return;
        }

        setMessages(history);
        setSaved(history.length > 0);

      } catch (err) {
        console.error(
          "Conversation loading failed:",
          err
        );

        if (!cancelled) {
          setHistoryFailed(true);

          setStorageError(
            "Unable to load your previous conversation. Retry before starting a new chat."
          );
        }

      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }

    void loadHistory();

    return () => {
      cancelled = true;
    };

  }, [
    subjectId,
    moduleId,
    topicId,
    userId,
    reloadCount,
  ]);

  // AUTOMATIC CHAT SCROLLING

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, loading]);

  // SAVE CONVERSATION

  async function persistHistory(
    nextMessages: ChatMessage[]
  ) {
    setSaving(true);
    setSaved(false);
    setStorageError("");

    try {
      await saveChatHistory(
        storageKey,
        userId,
        nextMessages
      );

      setSaved(true);

    } catch (err) {
      console.error(
        "Conversation saving failed:",
        err
      );

      setStorageError(
        "Your conversation could not be saved. Please try saving again."
      );

    } finally {
      setSaving(false);
    }
  }

  // SEND QUESTION WITH CONVERSATION CONTEXT

  async function sendQuestion(value: string) {
    const text = value.trim();

    if (
      !text ||
      text.length > 3000 ||
      busy ||
      busyRef.current ||
      historyFailed ||
      storageError
    ) {
      return;
    }

    if (
      !userId ||
      auth.currentUser?.uid !== userId
    ) {
      setError("Please sign in again.");
      return;
    }

    busyRef.current = true;

    const previousMessages = messages;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };

    setError("");
    setLoading(true);
    setQuestion("");

    setMessages([
      ...previousMessages,
      userMessage,
    ]);

    try {
      const history = previousMessages
        .slice(-10)
        .map((message) => ({
          role: message.role,
          content: message.content,
        }));

      const response = await askAuraAI(
        subject,
        topic,
        text,
        history
      );

      if (auth.currentUser?.uid !== userId) {
        return;
      }

      if (
        typeof response.answer !== "string" ||
        !response.answer.trim()
      ) {
        throw new Error(
          "Aura AI returned an empty response."
        );
      }

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.answer,
      };

      const nextMessages = limitChatHistory([
        ...previousMessages,
        userMessage,
        assistantMessage,
      ]);

      setMessages(nextMessages);
      setLoading(false);

      await persistHistory(nextMessages);

    } catch (err) {
      setMessages(previousMessages);
      setQuestion(text);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to receive an answer."
      );

    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  }

  // FORM SUBMISSION

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    void sendQuestion(question);
  }

  // RETRY CLOUD SAVE

  async function retrySave() {
    if (
      busy ||
      busyRef.current ||
      historyFailed
    ) {
      return;
    }

    busyRef.current = true;

    try {
      await persistHistory(messages);
    } finally {
      busyRef.current = false;
    }
  }

  // DELETE CONVERSATION

  async function clearChat() {
    if (
      busy ||
      busyRef.current ||
      historyFailed
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Permanently delete this topic's conversation history?"
    );

    if (!confirmed) return;

    busyRef.current = true;

    setSaving(true);
    setError("");
    setStorageError("");

    try {
      await deleteChatHistory(
        storageKey,
        userId
      );

      setMessages([]);
      setQuestion("");
      setSaved(false);

    } catch (err) {
      console.error(
        "Conversation deletion failed:",
        err
      );

      setError(
        "Unable to delete your conversation. Please try again."
      );

    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-panel ai-tutor">

      {/* HEADER */}

      <div className="panel-header">

        <div className="ai-tutor-heading">

          <div className="ai-avatar">
            <Bot size={25} />
          </div>

          <div>
            <h2>Aura AI Tutor</h2>

            <p>
              Learning assistant for {topic}
            </p>
          </div>

        </div>

        <button
          className="icon-button"
          onClick={() => void clearChat()}
          disabled={
            busy ||
            historyFailed ||
            messages.length === 0
          }
          aria-label="Delete conversation"
          title="Delete conversation"
        >
          <Trash2 size={18} />
        </button>

      </div>

      {/* CLOUD STORAGE STATUS */}

      <div
        className="ai-storage-status"
        role="status"
      >

        {loadingHistory ? (
          <>
            <LoaderCircle
              size={17}
              className="loading-spinner"
            />

            Loading your conversation...
          </>

        ) : saving ? (
          <>
            <LoaderCircle
              size={17}
              className="loading-spinner"
            />

            Updating your conversation...
          </>

        ) : storageError ? (
          <>
            <CloudOff size={18} />

            Conversation not synchronized
          </>

        ) : saved ? (
          <>
            <Cloud size={18} />

            Conversation saved to your account

            <Check size={16} />
          </>

        ) : (
          <>
            <Cloud size={18} />

            Conversation memory enabled
          </>
        )}

      </div>

      {/* STORAGE ERRORS */}

      {storageError && (
        <div
          className="ai-storage-warning"
          role="alert"
        >
          <CloudOff size={18} />

          <span>{storageError}</span>

          <button
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              if (historyFailed) {
                setReloadCount(
                  (previous) => previous + 1
                );
              } else {
                void retrySave();
              }
            }}
          >
            <RefreshCw size={16} />

            {historyFailed
              ? "Retry Loading"
              : "Save Again"}
          </button>

        </div>
      )}

      {/* CHAT MESSAGES */}

      <div className="ai-chat-messages">

        {!loadingHistory &&
          !historyFailed &&
          messages.length === 0 && (

          <div className="ai-chat-welcome">

            <Sparkles size={38} />

            <h2>
              What would you like to learn?
            </h2>

            <p>
              Ask me anything about {topic}.
              I can remember our recent conversation.
            </p>

            <div className="ai-suggestions">

              {suggestions.map((item) => (
                <button
                  key={item}
                  className="secondary-button"
                  disabled={
                    busy ||
                    Boolean(storageError)
                  }
                  onClick={() =>
                    void sendQuestion(item)
                  }
                >
                  {item}
                </button>
              ))}

            </div>

          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`ai-message ${message.role}`}
          >

            <div className="ai-message-avatar">

              {message.role === "assistant"
                ? <Bot size={20} />
                : <UserRound size={20} />}

            </div>

            <div className="ai-message-body">

              <strong>
                {message.role === "assistant"
                  ? "Aura AI"
                  : "You"}
              </strong>

              {message.role === "assistant" ? (

                <div className="ai-markdown">

                  <ReactMarkdown
  remarkPlugins={[remarkGfm, remarkMath]}
  rehypePlugins={[rehypeKatex]}
>
  {message.content}
</ReactMarkdown>

                </div>

              ) : (
                <p>{message.content}</p>
              )}

            </div>

          </div>
        ))}

        {loading && (
          <div
            className="ai-thinking"
            role="status"
          >
            <LoaderCircle
              size={18}
              className="loading-spinner"
            />

            Aura AI is thinking...
          </div>
        )}

        <div ref={messagesEndRef} />

      </div>

      {/* GENERATION ERRORS */}

      {error && (
        <div
          className="auth-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* CHAT INPUT */}

      <form
        className="ai-chat-input"
        onSubmit={handleSubmit}
      >

        <textarea
          value={question}
          onChange={(event) =>
            setQuestion(event.target.value)
          }
          placeholder="Ask a question or follow up..."
          maxLength={3000}
          rows={2}
          required
          disabled={historyFailed}
        />

        <button
          type="submit"
          className="primary-button"
          disabled={
            busy ||
            historyFailed ||
            Boolean(storageError) ||
            !question.trim()
          }
          aria-label="Send question"
        >

          {loading ? (
            <LoaderCircle
              size={20}
              className="loading-spinner"
            />
          ) : (
            <Send size={20} />
          )}

        </button>

      </form>

      <p className="ai-disclaimer">
        Aura AI remembers recent messages.
        Verify important academic information
        with your prescribed textbooks.
      </p>

    </section>
  );
}
