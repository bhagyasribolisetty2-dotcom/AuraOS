
import { useEffect, useState } from "react";

import AIFlashcards from "./AIFlashcards";
import AIVisualCards from "./AIVisualCards";
import AIMindMap from "./AIMindMap";
import AIQuiz from "./AIQuiz";

import {
  Sparkles,
  LoaderCircle,
  RefreshCw,
  Copy,
  Download,
  Check,
  AlertCircle,
  Cloud,
  CloudOff,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

import "katex/dist/katex.min.css";
import {
  generateLearningContent,
} from "../services/aiService";

import type {
  LearningType,
} from "../services/aiService";

import {
  getSavedLearningContent,
  saveLearningContent,
} from "../services/aiStorageService";

import {
  parseAIJson,
  parseFlashcards,
} from "../services/aiContentParser";

import { auth } from "../services/firebase";

import "../styles/ai.css";

interface AILearningPanelProps {
  subjectId: string;
  moduleId: string;
  topicId: string;

  subject: string;
  module: string;
  topic: string;
  type: LearningType;
}

const contentTitles: Record<LearningType, string> = {
  overview: "Quick Understanding",
  notes: "Detailed Study Notes",
  cards: "Interactive Flashcards",
  visual: "Visual Learning Cards",
  mindmap: "Concept Mind Map",
  examples: "Worked Examples",
  quiz: "Practice Quiz",
  revision: "Revision Sheet",
};

// VALIDATE GENERATED CONTENT

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function isStringArray(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every(isText)
  );
}

function validateContent(
  content: string,
  type: LearningType
) {
  if (!content.trim()) {
    throw new Error("AI returned empty content.");
  }

  if (type === "cards") {
    parseFlashcards(content);
  }

  if (type === "visual") {
    const data = parseAIJson(content);

    if (
      !Array.isArray(data) ||
      data.length === 0 ||
      !data.every(
        (card) =>
          isRecord(card) &&
          isText(card.title) &&
          isText(card.definition) &&
          Array.isArray(card.sections) &&
          card.sections.length > 0 &&
          card.sections.every(
            (section) =>
              isRecord(section) &&
              isText(section.title) &&
              isStringArray(section.points)
          )
      )
    ) {
      throw new Error(
        "Invalid visual cards. Please regenerate."
      );
    }
  }

  if (type === "mindmap") {
    const data = parseAIJson(content);

    if (
      !isRecord(data) ||
      !isText(data.title) ||
      !Array.isArray(data.branches) ||
      data.branches.length === 0 ||
      !data.branches.every(
        (branch) =>
          isRecord(branch) &&
          isText(branch.title) &&
          isStringArray(branch.children)
      )
    ) {
      throw new Error(
        "Invalid mind map. Please regenerate."
      );
    }
  }

  if (type === "quiz") {
    const data = parseAIJson(content);

    if (
      !Array.isArray(data) ||
      data.length === 0 ||
      !data.every(
        (item) =>
          isRecord(item) &&
          isText(item.question) &&
          Array.isArray(item.options) &&
          item.options.length === 4 &&
          item.options.every(isText) &&
          typeof item.correctIndex === "number" &&
          Number.isInteger(item.correctIndex) &&
          item.correctIndex >= 0 &&
          item.correctIndex <= 3
      )
    ) {
      throw new Error(
        "Invalid quiz content. Please regenerate."
      );
    }
  }
}

// MAIN LEARNING PANEL

export default function AILearningPanel(
  props: AILearningPanelProps
) {
  const uid = auth.currentUser?.uid ?? "";

  return (
    <LearningPanel
      key={JSON.stringify([
        uid,
        props.subjectId,
        props.moduleId,
        props.topicId,
        props.type,
      ])}
      {...props}
    />
  );
}

function LearningPanel({
  subjectId,
  moduleId,
  topicId,
  subject,
  module,
  topic,
  type,
}: AILearningPanelProps) {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(true);

  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");

  const [copied, setCopied] = useState(false);
  const [generatedAt, setGeneratedAt] = useState("");

  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restored, setRestored] = useState(false);

  // LOAD EXISTING CONTENT FROM FIRESTORE

  useEffect(() => {
    let cancelled = false;

    const uid = auth.currentUser?.uid;

    async function loadSavedContent() {
      setLoadingSaved(true);

      try {
        const result =
          await getSavedLearningContent({
            subjectId,
            moduleId,
            topicId,
            type,
          });

        if (
          cancelled ||
          auth.currentUser?.uid !== uid
        ) {
          return;
        }

        if (result) {
          validateContent(result.content, type);

          setContent(result.content);
          setGeneratedAt(result.generatedAt);
          setSaved(true);
          setRestored(true);
        }
      } catch (err) {
        if (!cancelled) {
          console.error(
            "Unable to load saved content:",
            err
          );

          setStorageError(
            "Saved content could not be loaded. You can still generate new learning material."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSaved(false);
        }
      }
    }

    void loadSavedContent();

    return () => {
      cancelled = true;
    };
  }, [subjectId, moduleId, topicId, type]);

  // GENERATE AND AUTOMATICALLY SAVE CONTENT

  async function generate() {
    if (loading || loadingSaved || saving) return;

    const uid = auth.currentUser?.uid;

    if (!uid) {
      setError("Please sign in to use Aura AI.");
      return;
    }

    const key = {
      subjectId,
      moduleId,
      topicId,
      type,
    };

    setLoading(true);
    setError("");
    setStorageError("");
    setCopied(false);

    try {
      const result = await generateLearningContent({
        subject,
        module,
        topic,
        type,
      });

      if (auth.currentUser?.uid !== uid) return;

      validateContent(result.content, type);

      setContent(result.content);
      setGeneratedAt(result.generatedAt);
      setRestored(false);
      setSaved(false);
      setSaving(true);

      try {
        await saveLearningContent(
          key,
          result.content,
          result.generatedAt
        );

        setSaved(true);
      } catch (err) {
        console.error(
          "Unable to save learning content:",
          err
        );

        setStorageError(
          "Content generated successfully, but could not be saved to the cloud."
        );
      } finally {
        setSaving(false);
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate learning content."
      );
    } finally {
      setLoading(false);
    }
  }

  // RETRY SAVING WITHOUT GENERATING AGAIN

  async function retrySave() {
    if (!content || saving || loading) return;

    setSaving(true);
    setStorageError("");

    try {
      validateContent(content, type);

      await saveLearningContent(
        {
          subjectId,
          moduleId,
          topicId,
          type,
        },
        content,
        generatedAt
      );

      setSaved(true);
    } catch {
      setStorageError(
        "Unable to save content. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  // COPY CONTENT

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(content);

      setCopied(true);

      window.setTimeout(
        () => setCopied(false),
        2000
      );
    } catch {
      setError("Unable to copy content.");
    }
  }

  // DOWNLOAD CONTENT

  function downloadContent() {
    const structured = [
      "cards",
      "visual",
      "mindmap",
      "quiz",
    ].includes(type);

    const downloadData = structured
      ? JSON.stringify(
          parseAIJson(content),
          null,
          2
        )
      : [
          `# ${topic}\n\n`,
          `Subject: ${subject}\n\n`,
          `Module: ${module}\n\n`,
          content,
        ].join("");

    const blob = new Blob(
      [downloadData],
      {
        type: structured
          ? "application/json;charset=utf-8"
          : "text/markdown;charset=utf-8",
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    const filename = topic
      .replace(/[^a-zA-Z0-9-]/g, "_")
      .slice(0, 100);

    link.href = url;

    link.download =
      `${filename}-${type}.${structured ? "json" : "md"}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  return (
    <section className="dashboard-panel ai-learning-panel">

      <div className="panel-header">
        <div>
          <div className="ai-label">
            <Sparkles size={15} />
            AURA AI
          </div>

          <h2>{contentTitles[type]}</h2>

          <p>
            Personalized learning material for {topic}
          </p>
        </div>

        <span className="ai-powered">
          Powered by Gemini
        </span>
      </div>

      {/* GENERATION ERRORS */}

      {error && (
        <div className="auth-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* STORAGE ERRORS */}

      {storageError && (
        <div className="ai-storage-warning">
          <CloudOff size={18} />
          <span>{storageError}</span>
        </div>
      )}

      {/* CHECK SAVED CONTENT */}

      {loadingSaved && (
        <div className="ai-empty" role="status">

          <div className="ai-orb">
            <LoaderCircle
              size={35}
              className="loading-spinner"
            />
          </div>

          <h2>Checking saved learning material...</h2>

          <p>
            Loading your previous content from Firestore.
          </p>
        </div>
      )}

      {/* EMPTY STATE */}

      {!content && !loading && !loadingSaved && (
        <div className="ai-empty">

          <div className="ai-orb">
            <Sparkles size={36} />
          </div>

          <h2>Learn with Aura AI</h2>

          <p>
            Generate personalized educational content
            based on your subject, module and topic.
            Your learning material will be saved automatically.
          </p>

          <button
            className="primary-button"
            onClick={generate}
          >
            <Sparkles size={18} />

            Generate {contentTitles[type]}
          </button>

        </div>
      )}

      {/* GENERATING STATE */}

      {loading && (
        <div className="ai-empty" role="status">

          <div className="ai-orb">
            <LoaderCircle
              size={35}
              className="loading-spinner"
            />
          </div>

          <h2>
            {saving
              ? "Saving your learning material..."
              : "Preparing your learning material..."}
          </h2>

          <p>
            {saving
              ? "Storing your content securely in Firestore."
              : "Aura AI is preparing your personalized study material."}
          </p>

        </div>
      )}

      {/* GENERATED OR SAVED CONTENT */}

      {content && !loading && !loadingSaved && (
        <>

          <div className="ai-storage-status">

            {saving ? (
              <>
                <LoaderCircle
                  size={17}
                  className="loading-spinner"
                />

                Saving to cloud...
              </>
            ) : saved ? (
              <>
                <Cloud size={18} />

                <span>
                  {restored
                    ? "Loaded from saved learning material"
                    : "Saved securely to your account"}
                </span>

                <Check size={16} />
              </>
            ) : (
              <>
                <CloudOff size={18} />

                <span>
                  Not saved to cloud
                </span>

                <button
                  className="secondary-button"
                  onClick={retrySave}
                >
                  Save Again
                </button>
              </>
            )}

          </div>

          <div className="ai-content-toolbar">

            <button
              className="secondary-button"
              onClick={generate}
              disabled={saving}
            >
              <RefreshCw size={16} />
              Regenerate
            </button>

            <button
              className="secondary-button"
              onClick={copyContent}
            >
              {copied
                ? <Check size={16} />
                : <Copy size={16} />}

              {copied ? "Copied" : "Copy"}
            </button>

            <button
              className="secondary-button"
              onClick={downloadContent}
            >
              <Download size={16} />
              Download
            </button>

          </div>

          {/* INTERACTIVE LEARNING COMPONENTS */}

          {type === "cards" ? (
            <AIFlashcards
  content={content}
  subjectId={subjectId}
  moduleId={moduleId}
  topicId={topicId}
  generatedAt={generatedAt}
/>

          ) : type === "visual" ? (
            <AIVisualCards content={content} />

          ) : type === "mindmap" ? (
            <AIMindMap content={content} />

          ) : type === "quiz" ? (
            <AIQuiz
  content={content}
  subjectId={subjectId}
  moduleId={moduleId}
  topicId={topicId}
  generatedAt={generatedAt}
/>

          ) : (
            <div className="ai-markdown">

              <ReactMarkdown
  remarkPlugins={[remarkGfm, remarkMath]}
  rehypePlugins={[rehypeKatex]}
>
  {content}
</ReactMarkdown>

            </div>
          )}

          <div className="ai-disclaimer">

            AI-generated learning material may contain
            mistakes. Verify important information with
            your prescribed textbooks.

            {generatedAt && (
              <p>
                Generated:{" "}
                {new Date(generatedAt).toLocaleString()}
              </p>
            )}

          </div>

        </>
      )}

    </section>
  );
}
