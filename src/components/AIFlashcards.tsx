
import { useEffect, useRef, useState } from "react";

import {
  Layers3,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Cloud,
  CloudOff,
  LoaderCircle,
} from "lucide-react";

import { parseFlashcards } from "../services/aiContentParser";

import type { Flashcard } from "../services/aiContentParser";

import {
  getFlashcardProgress,
  saveFlashcardProgress,
} from "../services/learningProgressService";

import type {
  LearningProgressKey,
} from "../services/learningProgressService";

import { auth } from "../services/firebase";

import "../styles/aiInteractive.css";

interface AIFlashcardsProps {
  content: string;
  subjectId: string;
  moduleId: string;
  topicId: string;
  generatedAt: string;
}

interface FlashcardViewerProps {
  cards: Flashcard[];
  progressKey: LearningProgressKey;
  userId: string;
}

function FlashcardViewer({
  cards,
  progressKey,
  userId,
}: FlashcardViewerProps) {

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const [mastered, setMastered] =
    useState<number[]>([]);

  const [loadingProgress, setLoadingProgress] =
    useState(true);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const savingRef = useRef(false);

  const {
    subjectId,
    moduleId,
    topicId,
    generatedAt,
  } = progressKey;

  const card = cards[index];

  const progress = Math.round(
    (mastered.length / cards.length) * 100
  );

  // LOAD PREVIOUSLY SAVED PROGRESS

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      setLoadingProgress(true);
      setError("");

      try {
        if (
          !userId ||
          auth.currentUser?.uid !== userId
        ) {
          throw new Error("Please sign in again.");
        }

        const result = await getFlashcardProgress({
          subjectId,
          moduleId,
          topicId,
          generatedAt,
        });

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) {
          return;
        }

        if (
          result &&
          result.totalCards === cards.length
        ) {
          setMastered(result.mastered);
          setSaved(true);
        }
      } catch (err) {
        console.error(
          "Flashcard progress loading failed:",
          err
        );

        if (!cancelled) {
          setError(
            "Unable to load saved progress. Please reload this topic before changing mastery."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingProgress(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, [
    subjectId,
    moduleId,
    topicId,
    generatedAt,
    cards.length,
    userId,
  ]);

  // SAVE MASTERY TO FIRESTORE

  async function persistProgress(
    nextMastered: number[]
  ) {
    if (
      savingRef.current ||
      loadingProgress ||
      !userId ||
      auth.currentUser?.uid !== userId
    ) {
      return;
    }

    savingRef.current = true;

    setMastered(nextMastered);
    setSaving(true);
    setSaved(false);
    setError("");

    try {
      await saveFlashcardProgress(
        progressKey,
        nextMastered,
        cards.length
      );

      setSaved(true);
    } catch (err) {
      console.error(
        "Flashcard progress saving failed:",
        err
      );

      setError(
        "Your progress could not be saved. Please try saving again."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // FLASHCARD NAVIGATION

  function navigate(nextIndex: number) {
    if (
      nextIndex < 0 ||
      nextIndex >= cards.length
    ) {
      return;
    }

    setIndex(nextIndex);
    setFlipped(false);
    setShowHint(false);
  }

  // MARK OR UNMARK MASTERY

  function toggleMastered() {
    if (loadingProgress || saving || error) {
      return;
    }

    const nextMastered =
      mastered.includes(index)
        ? mastered.filter(
            (item) => item !== index
          )
        : [...mastered, index];

    void persistProgress(nextMastered);
  }

  // RESET FLASHCARD PROGRESS

  function resetCards() {
    if (loadingProgress || saving || error) {
      return;
    }

    const confirmed = window.confirm(
      "Reset all mastery progress for this flashcard set?"
    );

    if (!confirmed) return;

    setIndex(0);
    setFlipped(false);
    setShowHint(false);

    void persistProgress([]);
  }

  // RETRY FAILED SAVE

  function retrySave() {
    void persistProgress(mastered);
  }

  return (
    <div className="flashcards-container">

      <div className="flashcards-header">

        <div className="flashcards-title">
          <Layers3 size={22} />

          <div>
            <h2>Interactive Flashcards</h2>
            <p>
              Learn, memorize and master concepts.
            </p>
          </div>
        </div>

        <button
          className="icon-button"
          onClick={resetCards}
          disabled={
            loadingProgress ||
            saving ||
            Boolean(error)
          }
          title="Reset flashcard progress"
          aria-label="Reset flashcard progress"
        >
          <RefreshCw size={18} />
        </button>

      </div>

      {/* CLOUD PROGRESS STATUS */}

      <div
        className="ai-storage-status"
        role="status"
      >

        {loadingProgress ? (
          <>
            <LoaderCircle
              size={17}
              className="loading-spinner"
            />
            <span>
              Loading your mastery progress...
            </span>
          </>

        ) : saving ? (
          <>
            <LoaderCircle
              size={17}
              className="loading-spinner"
            />
            <span>Saving your progress...</span>
          </>

        ) : error ? (
          <>
            <CloudOff size={18} />
            <span>Progress not synchronized</span>
          </>

        ) : saved ? (
          <>
            <Cloud size={18} />

            <span>
              Your mastery progress is saved
            </span>

            <CheckCircle2 size={16} />
          </>

        ) : (
          <>
            <Cloud size={18} />

            <span>
              Mastery progress will save automatically
            </span>
          </>
        )}

      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          className="ai-storage-warning"
          role="alert"
        >
          <CloudOff size={18} />

          <span>{error}</span>

          {error.startsWith("Your progress") && (
            <button
              className="secondary-button"
              disabled={saving}
              onClick={retrySave}
            >
              Save Again
            </button>
          )}
        </div>
      )}

      {/* MASTERY PROGRESS */}

      <div className="flashcards-progress-info">

        <span>
          {mastered.length} of {cards.length} mastered
        </span>

        <strong>{progress}%</strong>

      </div>

      <div className="flashcards-progress">
        <div style={{ width: `${progress}%` }} />
      </div>

      <div className="flashcard-counter">
        CARD {index + 1} OF {cards.length}
      </div>

      {/* 3D FLIP FLASHCARD */}

      <button
        type="button"
        className={`flashcard ${
          flipped ? "flipped" : ""
        }`}
        onClick={() => setFlipped(!flipped)}
        aria-label={
          flipped
            ? "Show question"
            : "Reveal answer"
        }
      >

        <div className="flashcard-inner">

          <div
            className="flashcard-face flashcard-front"
            aria-hidden={flipped}
          >

            <span className="flashcard-label">
              QUESTION
            </span>

            <h2>{card.question}</h2>

            <span className="flashcard-instruction">
              <RotateCw size={15} />
              Click to reveal answer
            </span>

          </div>

          <div
            className="flashcard-face flashcard-back"
            aria-hidden={!flipped}
          >

            <span className="flashcard-label">
              ANSWER
            </span>

            <h2>{card.answer}</h2>

            <span className="flashcard-instruction">
              <RotateCw size={15} />
              Click to return to question
            </span>

          </div>

        </div>

      </button>

      {/* HINT SYSTEM */}

      {card.hint && (
        <div className="flashcard-hint">

          <button
            className="secondary-button"
            onClick={() =>
              setShowHint(!showHint)
            }
          >
            <Lightbulb size={17} />

            {showHint
              ? "Hide Hint"
              : "Show Hint"}
          </button>

          {showHint && <p>{card.hint}</p>}

        </div>
      )}

      {/* NAVIGATION */}

      <div className="flashcard-navigation">

        <button
          className="secondary-button"
          disabled={index === 0}
          onClick={() =>
            navigate(index - 1)
          }
        >
          <ChevronLeft size={18} />
          Previous
        </button>

        <button
          className="secondary-button"
          disabled={
            index === cards.length - 1
          }
          onClick={() =>
            navigate(index + 1)
          }
        >
          Next
          <ChevronRight size={18} />
        </button>

      </div>

      {/* MASTERY BUTTON */}

      <button
        className={`flashcard-master-button ${
          mastered.includes(index)
            ? "mastered"
            : ""
        }`}
        disabled={
          loadingProgress ||
          saving ||
          Boolean(error)
        }
        onClick={toggleMastered}
      >

        {saving ? (
          <LoaderCircle
            size={20}
            className="loading-spinner"
          />
        ) : (
          <CheckCircle2 size={20} />
        )}

        {saving
          ? "Saving progress..."
          : mastered.includes(index)
          ? "Mastered - Undo"
          : "Mark as Mastered"}

      </button>

      {/* COMPLETION MESSAGE */}

      {progress === 100 && (
        <div className="flashcard-complete">

          <CheckCircle2 size={28} />

          <h3>All concepts mastered!</h3>

          <p>
            You have completed this flashcard set.
          </p>

          <p>
            {saved
              ? "Your achievement has been saved to your account."
              : "Your mastery is not yet confirmed as saved."}
          </p>

        </div>
      )}

    </div>
  );
}

// MAIN FLASHCARD COMPONENT

export default function AIFlashcards({
  content,
  subjectId,
  moduleId,
  topicId,
  generatedAt,
}: AIFlashcardsProps) {

  let cards: Flashcard[];

  try {
    cards = parseFlashcards(content);
  } catch (error) {
    return (
      <div className="auth-error" role="alert">
        {error instanceof Error
          ? error.message
          : "Unable to display flashcards."}
      </div>
    );
  }

  const userId = auth.currentUser?.uid ?? "";

  return (
    <FlashcardViewer
      key={JSON.stringify([
        userId,
        subjectId,
        moduleId,
        topicId,
        generatedAt,
        content,
      ])}
      cards={cards}
      userId={userId}
      progressKey={{
        subjectId,
        moduleId,
        topicId,
        generatedAt,
      }}
    />
  );
}
