
import { useState, isValidElement } from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import MermaidDiagram from "./MermaidDiagram";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

import "katex/dist/katex.min.css";

import {
  Sparkles,
  LoaderCircle,
  RefreshCw,
  Eye,
  ChevronUp,
} from "lucide-react";

import type {
  ImportantQuestion,
  ImportantQuestionAnswer,
} from "../../types/importantQuestion";

import {
  generateImportantQuestionAnswer,
} from "../../services/aiService";

import {
  getImportantQuestionAnswerVariants,
  recoverImportantQuestionAnswer,
} from "../../services/importantQuestionAnswerRecoveryService";

import {
  saveImportantQuestionAnswer,
} from "../../services/importantQuestionAnswerPersistenceService";

// ========================================
// COMPONENT PROPS
// ========================================

const examAnswerMarkdownComponents: Components = {
  pre({ children, node: _node, ...props }) {
    if (
      isValidElement<{
        className?: string;
        children?: unknown;
      }>(children)
    ) {
      const className =
        children.props.className ?? "";

      const isMermaid = className
        .split(/\s+/)
        .includes("language-mermaid");

      if (
        isMermaid &&
        typeof children.props.children === "string"
      ) {
        const diagramSource =
          children.props.children.trim();

        return (
          <MermaidDiagram source={diagramSource} />
        );
      }
    }

    return <pre {...props}>{children}</pre>;
  },
};

interface ImportantQuestionAnswerPanelProps {

  userId: string;

  subjectName: string;

  question: ImportantQuestion;

  disabled?: boolean;
}

// ========================================
// ANSWER PANEL
// ========================================

export default function ImportantQuestionAnswerPanel({

  userId,

  subjectName,

  question,

  disabled = false,

}: ImportantQuestionAnswerPanelProps) {

  const variants =
    getImportantQuestionAnswerVariants(
      question
    );

  const [selectedVariant, setSelectedVariant] =
    useState(
      variants[0]?.normalizedQuestionText ?? ""
    );

  const [selectedMarks, setSelectedMarks] =
    useState<number | null>(
      variants[0]?.availableMarks[0] ?? null
    );

  const [answer, setAnswer] =
    useState<ImportantQuestionAnswer | null>(
      null
    );

  const [expanded, setExpanded] =
    useState(false);

  const [showAnswer, setShowAnswer] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const activeVariant =
    variants.find(
      (variant) =>
        variant.normalizedQuestionText ===
        selectedVariant
    ) ?? variants[0];

  const availableMarks =
    activeVariant?.availableMarks ?? [];

  const activeMarks =
    availableMarks.includes(selectedMarks)

      ? selectedMarks

      : availableMarks[0] ?? null;

  // ========================================
  // RESET ANSWER DISPLAY
  // ========================================

  function resetAnswerDisplay() {

    setAnswer(null);

    setShowAnswer(false);

    setMessage("");

    setError("");
  }

  // ========================================
  // CHANGE QUESTION VARIANT
  // ========================================

  function changeVariant(value: string) {

    const variant =
      variants.find(
        (item) =>
          item.normalizedQuestionText === value
      );

    if (!variant) {
      return;
    }

    setSelectedVariant(value);

    setSelectedMarks(
      variant.availableMarks[0] ?? null
    );

    resetAnswerDisplay();
  }

  // ========================================
  // LOAD OR GENERATE ANSWER
  // ========================================

  async function loadAnswer(
    regenerate = false
  ) {

    if (
      busy ||
      disabled ||
      !activeVariant ||
      !userId
    ) {
      return;
    }

    setBusy(true);

    setError("");

    setMessage(
      regenerate

        ? "Regenerating your answer..."

        : "Checking for a saved answer..."
    );

    try {

      const recovered =
        await recoverImportantQuestionAnswer(

          userId,

          question,

          activeVariant.questionText,

          activeMarks
        );

      // Reuse a saved answer without
      // making another AI request.

      if (
        recovered.answer &&
        !regenerate
      ) {

        setAnswer(recovered.answer);

        setShowAnswer(true);

        setMessage(
          "Previously saved answer loaded."
        );

        return;
      }

      // Preserve the existing answer
      // while regeneration is running.

      if (recovered.answer) {

        setAnswer(recovered.answer);

        setShowAnswer(true);
      }

      setMessage(
        "Aura AI is preparing your exam answer..."
      );

      const response =
        await generateImportantQuestionAnswer({

          subject: subjectName,

          questionText:
            activeVariant.questionText,

          marks: activeMarks,

          moduleName:
            question.moduleName,

          topicName:
            question.topicName,
        });

      setMessage(
        "Saving your generated answer..."
      );

      const savedAnswer =
        await saveImportantQuestionAnswer(

          userId,

          recovered.identity,

          response
        );

      setAnswer(savedAnswer);

      setShowAnswer(true);

      setMessage(
        regenerate

          ? "Answer regenerated and saved."

          : "Answer generated and saved."
      );

    } catch (caughtError) {

      setError(

        caughtError instanceof Error

          ? caughtError.message

          : "Unable to prepare the answer."
      );

      setMessage("");

    } finally {

      setBusy(false);
    }
  }

  // ========================================
  // CONFIRM REGENERATION
  // ========================================

  function confirmRegeneration() {

    const confirmed =
      window.confirm(

        "Generate a new version of this answer? " +

        "Your existing answer will only be replaced " +

        "after the new answer is successfully saved."
      );

    if (confirmed) {

      void loadAnswer(true);
    }
  }

  // ========================================
  // EMPTY STATE
  // ========================================

  if (!activeVariant) {

    return null;
  }

  const displayedAnswer =
    answer &&
    answer.subjectId === question.subjectId &&
    answer.normalizedQuestionText ===
      activeVariant.normalizedQuestionText &&
    answer.marks === activeMarks

      ? answer

      : null;

  // ========================================
  // COMPONENT UI
  // ========================================

  return (

    <section className="iq-ai-answer-panel">

      <button

        type="button"

        className="iq-ai-answer-toggle"

        aria-expanded={expanded}

        onClick={() =>
          setExpanded(!expanded)
        }

      >

        <Sparkles size={18} />

        <span>Aura AI – Exam Answer</span>

        {expanded

          ? <ChevronUp size={18} />

          : <Eye size={18} />
        }

      </button>

      {expanded && (

        <div className="iq-ai-answer-content">

          <div className="iq-ai-answer-controls">

            {variants.length > 1 && (

              <label>

                Question variant

                <select

                  value={
                    activeVariant.normalizedQuestionText
                  }

                  disabled={busy || disabled}

                  onChange={(event) =>
                    changeVariant(
                      event.target.value
                    )
                  }

                >

                  {variants.map((variant) => (

                    <option

                      key={
                        variant.normalizedQuestionText
                      }

                      value={
                        variant.normalizedQuestionText
                      }

                    >

                      {variant.questionText}

                    </option>
                  ))}

                </select>

              </label>
            )}

            <div className="iq-ai-selected-question">

              {activeVariant.questionText}

            </div>

            <label>

              Answer marks

              <select

                value={
                  activeMarks === null

                    ? "unknown"

                    : String(activeMarks)
                }

                disabled={busy || disabled}

                onChange={(event) => {

                  const value =
                    event.target.value;

                  setSelectedMarks(

                    value === "unknown"

                      ? null

                      : Number(value)
                  );

                  resetAnswerDisplay();
                }}

              >

                {availableMarks.map((marks) => (

                  <option

                    key={marks ?? "unknown"}

                    value={
                      marks === null

                        ? "unknown"

                        : String(marks)
                    }

                  >

                    {marks === null

                      ? "Marks unavailable"

                      : `${marks} marks`
                    }

                  </option>
                ))}

              </select>

            </label>

          </div>

          <div className="iq-ai-answer-actions">

            {!displayedAnswer && (

              <button

                type="button"

                className="iq-ai-generate-button"

                disabled={busy || disabled}

                onClick={() =>
                  void loadAnswer()
                }

              >

                {busy

                  ? <LoaderCircle size={16} />

                  : <Sparkles size={16} />
                }

                {busy

                  ? "Please wait..."

                  : "Generate / Load Answer"
                }

              </button>
            )}

            {displayedAnswer && (

              <>

                <button

                  type="button"

                  disabled={busy}

                  onClick={() =>
                    setShowAnswer(!showAnswer)
                  }

                >

                  <Eye size={16} />

                  {showAnswer

                    ? "Hide Answer"

                    : "View Answer"
                  }

                </button>

                <button

                  type="button"

                  disabled={busy || disabled}

                  onClick={
                    confirmRegeneration
                  }

                >

                  <RefreshCw size={16} />

                  Regenerate Answer

                </button>

              </>
            )}

          </div>

          {message && (

            <p

              className="iq-ai-answer-message"

              role="status"

            >

              {message}

            </p>
          )}

          {error && (

            <p

              className="iq-ai-answer-error"

              role="alert"

            >

              {error}

            </p>
          )}

          {displayedAnswer && showAnswer && (

            <div className="iq-ai-answer-result">

              <div className="iq-ai-answer-heading">

                <h4>Exam-ready answer</h4>

                <span>

                  {displayedAnswer.marks === null

                    ? "Marks unavailable"

                    : `${displayedAnswer.marks} marks`
                  }

                </span>

              </div>

              

<div className="iq-ai-answer-text">
  <ReactMarkdown
    remarkPlugins={[remarkGfm, remarkMath]}
    rehypePlugins={[rehypeKatex]}
    components={examAnswerMarkdownComponents}
    skipHtml
  >
    {displayedAnswer.answer}
  </ReactMarkdown>
</div>



              <div className="iq-ai-key-points">

                <h4>Revision key points</h4>

                <ul>

                  {displayedAnswer.keyPoints.map(

                    (point, index) => (

                      
<li key={index}>

  <ReactMarkdown
    remarkPlugins={[
      remarkGfm,
      remarkMath,
    ]}
    rehypePlugins={[
      rehypeKatex,
    ]}
    skipHtml
  >

    {point}

  </ReactMarkdown>

</li>

                    )
                  )}

                </ul>

              </div>

              <small>

                Saved answer · Generated{" "}

                {new Date(
                  displayedAnswer.generatedAt
                ).toLocaleString()}

              </small>

              <p className="iq-ai-answer-disclaimer">

                AI-generated study material.

                Verify important facts, formulas

                and numerical solutions before

                using them in examinations.

              </p>

            </div>
          )}

        </div>
      )}

    </section>
  );
}
