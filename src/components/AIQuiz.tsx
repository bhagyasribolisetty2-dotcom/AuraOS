
import { useEffect, useRef, useState } from "react";

import {
  ListChecks,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Trophy,
  RotateCcw,
  Target,
  Lightbulb,
  Cloud,
  CloudOff,
  LoaderCircle,
  TrendingUp,
} from "lucide-react";

import { parseAIJson } from "../services/aiContentParser";

import {
  getQuizStatistics,
  saveQuizAttempt,
} from "../services/learningProgressService";

import type {
  LearningProgressKey,
  QuizStatistics,
} from "../services/learningProgressService";

import { auth } from "../services/firebase";

import "../styles/aiInteractive.css";

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
}

interface AIQuizProps {
  content: string;
  subjectId: string;
  moduleId: string;
  topicId: string;
  generatedAt: string;
}

function parseQuiz(content: string): QuizQuestion[] {
  const data = parseAIJson(content);

  if (!Array.isArray(data) || !data.length) {
    throw new Error("No valid quiz questions were generated.");
  }

  return data.map((item) => {
    if (
      !item ||
      typeof item.question !== "string" ||
      !Array.isArray(item.options) ||
      item.options.length !== 4 ||
      !item.options.every(
        (option: unknown) => typeof option === "string"
      ) ||
      !Number.isInteger(item.correctIndex) ||
      item.correctIndex < 0 ||
      item.correctIndex > 3
    ) {
      throw new Error("Invalid quiz question format.");
    }

    return {
      question: item.question,
      options: item.options,
      correctIndex: item.correctIndex,

      explanation:
        typeof item.explanation === "string"
          ? item.explanation
          : "",

      difficulty:
        item.difficulty === "hard"
          ? "hard"
          : item.difficulty === "easy"
          ? "easy"
          : "medium",
    };
  });
}

interface QuizViewerProps {
  questions: QuizQuestion[];
  progressKey: LearningProgressKey;
  userId: string;
}

function QuizViewer({
  questions,
  progressKey,
  userId,
}: QuizViewerProps) {

  const [index, setIndex] = useState(0);

  const [answers, setAnswers] =
    useState<Record<number, number>>({});

  const [finished, setFinished] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);

  const [statistics, setStatistics] =
    useState<QuizStatistics | null>(null);

  const [loadingStatistics, setLoadingStatistics] =
    useState(true);

  const [statisticsError, setStatisticsError] =
    useState("");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  const savingRef = useRef(false);

  const attemptId = useRef("");

  const {
    subjectId,
    moduleId,
    topicId,
    generatedAt,
  } = progressKey;

  const question = questions[index];

  const selectedAnswer = answers[index];

  const answered = selectedAnswer !== undefined;

  const answeredCount = Object.keys(answers).length;

  const score = questions.filter(
    (item, i) => answers[i] === item.correctIndex
  ).length;

  const incorrectCount = answeredCount - score;

  const accuracy = Math.round(
    (score / questions.length) * 100
  );

  const progress = Math.round(
    (answeredCount / questions.length) * 100
  );

  // LOAD PREVIOUS QUIZ STATISTICS

  useEffect(() => {
    let cancelled = false;

    async function loadStatistics() {
      setLoadingStatistics(true);
      setStatisticsError("");

      try {
        if (
          !userId ||
          auth.currentUser?.uid !== userId
        ) {
          throw new Error("Please sign in again.");
        }

        const result = await getQuizStatistics({
          subjectId,
          moduleId,
          topicId,
          generatedAt,
        });

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {
          setStatistics(result);
        }
      } catch (error) {
        console.error(
          "Quiz statistics loading failed:",
          error
        );

        if (!cancelled) {
          setStatisticsError(
            "Previous quiz statistics could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingStatistics(false);
        }
      }
    }

    void loadStatistics();

    return () => {
      cancelled = true;
    };
  }, [
    subjectId,
    moduleId,
    topicId,
    generatedAt,
    userId,
  ]);

  // SAVE COMPLETED QUIZ ATTEMPT

  async function persistQuizResult() {
    if (
      savingRef.current ||
      saved ||
      answeredCount !== questions.length
    ) {
      return;
    }

    if (
      !userId ||
      auth.currentUser?.uid !== userId
    ) {
      setSaveError(
        "Please sign in to save your quiz result."
      );
      return;
    }

    savingRef.current = true;

    setSaving(true);
    setSaveError("");

    try {
      // Preserve the same ID when retrying a failed save.

      if (!attemptId.current) {
        attemptId.current = crypto.randomUUID();
      }

      await saveQuizAttempt(
        progressKey,
        {
          score,
          totalQuestions: questions.length,
          correctAnswers: score,
          incorrectAnswers: incorrectCount,
          accuracy,
        },
        attemptId.current
      );

      if (auth.currentUser?.uid !== userId) {
        return;
      }

      setSaved(true);

      // Refresh performance statistics.

      try {
        const updated =
          await getQuizStatistics(progressKey);

        if (auth.currentUser?.uid === userId) {
          setStatistics(updated);
          setStatisticsError("");
        }
      } catch (error) {
        console.error(
          "Statistics refresh failed:",
          error
        );

        setStatisticsError(
          "Quiz result saved, but statistics could not be refreshed."
        );
      }

    } catch (error) {
      console.error(
        "Quiz result saving failed:",
        error
      );

      setSaveError(
        "Your quiz result could not be saved. Please try again."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // SELECT ANSWER

  function selectAnswer(optionIndex: number) {
    setAnswers((previous) => {
      if (previous[index] !== undefined) {
        return previous;
      }

      return {
        ...previous,
        [index]: optionIndex,
      };
    });
  }

  // START A NEW QUIZ ATTEMPT

  function resetQuiz() {
    if (savingRef.current) return;

    if (
      finished &&
      !saved &&
      !window.confirm(
        "This quiz result has not been saved. Start a new attempt anyway?"
      )
    ) {
      return;
    }

    setIndex(0);
    setAnswers({});
    setFinished(false);
    setReviewMode(false);
    setSaved(false);
    setSaveError("");

    attemptId.current = "";
  }

  // NEXT QUESTION OR FINISH

  function nextQuestion() {
    if (!answered) return;

    if (index < questions.length - 1) {
      setIndex(index + 1);
    } else if (
      answeredCount === questions.length
    ) {
      setFinished(true);

      void persistQuizResult();
    }
  }

  // ANSWER STYLING

  function getOptionClass(optionIndex: number) {
    if (!answered) {
      return "aura-quiz-option";
    }

    if (optionIndex === question.correctIndex) {
      return "aura-quiz-option correct";
    }

    if (optionIndex === selectedAnswer) {
      return "aura-quiz-option incorrect";
    }

    return "aura-quiz-option";
  }

  // PERFORMANCE STATISTICS

  const performancePanel = (
    <div className="aura-quiz-review">

      <h2>Quiz Performance</h2>

      {loadingStatistics ? (
        <div className="ai-storage-status">
          <LoaderCircle
            size={18}
            className="loading-spinner"
          />
          Loading quiz statistics...
        </div>

      ) : statisticsError ? (
        <div className="ai-storage-warning">
          <CloudOff size={18} />
          <span>{statisticsError}</span>
        </div>

      ) : statistics ? (
        <div className="aura-quiz-stats">

          <div>
            <Trophy size={22} />

            <strong>
              {statistics.highestScore}%
            </strong>

            <span>Highest Score</span>
          </div>

          <div>
            <Target size={22} />

            <strong>
              {statistics.latestScore}%
            </strong>

            <span>Latest Score</span>
          </div>

          <div>
            <TrendingUp size={22} />

            <strong>
              {statistics.averageScore}%
            </strong>

            <span>Average Score</span>
          </div>

          <div>
            <ListChecks size={22} />

            <strong>
              {statistics.totalAttempts}
            </strong>

            <span>Total Attempts</span>
          </div>

        </div>

      ) : (
        <p className="ai-disclaimer">
          Complete your first quiz to start tracking
          your learning performance.
        </p>
      )}

    </div>
  );

  // COMPLETED QUIZ SCREEN

  if (finished) {
    return (
      <div className="aura-quiz-container">

        <div className="aura-quiz-result">

          <div className="aura-quiz-trophy">
            <Trophy size={48} />
          </div>

          <h2>Quiz Completed!</h2>

          <p>
            {accuracy >= 80
              ? "Excellent understanding of this topic!"
              : accuracy >= 50
              ? "Good effort! Keep practicing."
              : "Review the concepts and try again."}
          </p>

          {/* CLOUD SAVE STATUS */}

          <div
            className="ai-storage-status"
            role="status"
          >

            {saving ? (
              <>
                <LoaderCircle
                  size={18}
                  className="loading-spinner"
                />

                Saving your quiz result...
              </>

            ) : saved ? (
              <>
                <Cloud size={18} />

                Quiz result saved successfully

                <CheckCircle2 size={17} />
              </>

            ) : (
              <>
                <CloudOff size={18} />

                Quiz result not saved
              </>
            )}

          </div>

          {saveError && (
            <div
              className="ai-storage-warning"
              role="alert"
            >
              <CloudOff size={18} />

              <span>{saveError}</span>

              <button
                className="secondary-button"
                disabled={saving}
                onClick={() =>
                  void persistQuizResult()
                }
              >
                Save Again
              </button>

            </div>
          )}

          {/* SCORE RING */}

          <div
            className="aura-quiz-score-ring"
            style={{
              background: `conic-gradient(
                #22c55e ${accuracy}%,
                var(--surface-hover) 0%
              )`,
            }}
          >
            <div>
              <strong>{accuracy}%</strong>
              <span>Your score</span>
            </div>
          </div>

          {/* CURRENT ATTEMPT SUMMARY */}

          <div className="aura-quiz-stats">

            <div>
              <Target size={22} />

              <strong>{questions.length}</strong>

              <span>Total Questions</span>
            </div>

            <div className="quiz-correct-stat">
              <CheckCircle2 size={22} />

              <strong>{score}</strong>

              <span>Correct</span>
            </div>

            <div className="quiz-incorrect-stat">
              <XCircle size={22} />

              <strong>{incorrectCount}</strong>

              <span>Incorrect</span>
            </div>

          </div>

          {/* RESULT ACTIONS */}

          <div className="aura-quiz-result-actions">

            <button
              className="primary-button"
              disabled={saving}
              onClick={resetQuiz}
            >
              <RotateCcw size={18} />

              Retry Quiz
            </button>

            <button
              className="secondary-button"
              onClick={() =>
                setReviewMode(!reviewMode)
              }
            >
              <ListChecks size={18} />

              {reviewMode
                ? "Hide Review"
                : "Review Mistakes"}
            </button>

          </div>

        </div>

        {performancePanel}

        {/* REVIEW INCORRECT ANSWERS */}

        {reviewMode && (
          <div className="aura-quiz-review">

            <h2>Review Your Mistakes</h2>

            {incorrectCount === 0 && (
              <p>
                You answered every question correctly!
              </p>
            )}

            {questions.map((item, i) => {

              if (
                answers[i] === item.correctIndex
              ) {
                return null;
              }

              return (
                <article
                  className="aura-quiz-review-card"
                  key={i}
                >
                  <h3>
                    {i + 1}. {item.question}
                  </h3>

                  <p className="quiz-wrong-text">
                    Your answer:{" "}
                    {item.options[answers[i]]}
                  </p>

                  <p className="quiz-correct-text">
                    Correct answer:{" "}
                    {item.options[item.correctIndex]}
                  </p>

                  <p>{item.explanation}</p>

                </article>
              );
            })}

          </div>
        )}

      </div>
    );
  }

  // ACTIVE QUIZ SCREEN

  return (
    <div className="aura-quiz-container">

      <div className="aura-quiz-header">

        <div className="aura-quiz-title">
          <ListChecks size={25} />

          <div>
            <h2>Interactive Practice Quiz</h2>

            <p>
              Test your knowledge with Aura AI.
            </p>
          </div>
        </div>

        <div className="aura-quiz-live-score">

          <Trophy size={17} />

          Score: {score}/{questions.length}

        </div>

      </div>

      {/* PREVIOUS PERFORMANCE */}

      {performancePanel}

      {/* LIVE PROGRESS */}

      <div className="aura-quiz-progress-info">

        <span>
          {answeredCount} of {questions.length} answered
        </span>

        <strong>{progress}%</strong>

      </div>

      <div className="aura-quiz-progress">
        <div style={{ width: `${progress}%` }} />
      </div>

      {/* QUESTION NAVIGATION */}

      <div className="aura-quiz-question-nav">

        {questions.map((item, i) => (
          <button
            key={i}
            className={`aura-quiz-number
              ${i === index ? "active" : ""}
              ${
                answers[i] === undefined
                  ? ""
                  : answers[i] === item.correctIndex
                  ? "correct"
                  : "incorrect"
              }`}
            onClick={() => setIndex(i)}
            aria-label={`Question ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}

      </div>

      {/* QUESTION CARD */}

      <div className="aura-quiz-question-card">

        <div className="aura-quiz-question-meta">

          <span>
            QUESTION {index + 1} OF {questions.length}
          </span>

          <span
            className={`aura-quiz-difficulty ${question.difficulty}`}
          >
            {question.difficulty}
          </span>

        </div>

        <h2>{question.question}</h2>

        {/* ANSWER OPTIONS */}

        <div className="aura-quiz-options">

          {question.options.map((option, i) => (
            <button
              key={i}
              className={getOptionClass(i)}
              disabled={answered}
              onClick={() => selectAnswer(i)}
            >

              <span className="aura-quiz-letter">
                {String.fromCharCode(65 + i)}
              </span>

              <span className="aura-quiz-option-text">
                {option}
              </span>

              {answered &&
                i === question.correctIndex && (
                  <CheckCircle2 size={22} />
                )}

              {answered &&
                i === selectedAnswer &&
                i !== question.correctIndex && (
                  <XCircle size={22} />
                )}

            </button>
          ))}

        </div>

        {/* INSTANT ANSWER FEEDBACK */}

        {answered && (
          <div
            className={`aura-quiz-feedback ${
              selectedAnswer === question.correctIndex
                ? "correct"
                : "incorrect"
            }`}
          >

            <div className="aura-quiz-feedback-title">

              {selectedAnswer ===
              question.correctIndex ? (
                <CheckCircle2 size={22} />
              ) : (
                <XCircle size={22} />
              )}

              <strong>
                {selectedAnswer ===
                question.correctIndex
                  ? "Correct Answer!"
                  : "Incorrect Answer"}
              </strong>

            </div>

            <div className="aura-quiz-explanation">

              <Lightbulb size={18} />

              <div>
                <strong>Explanation</strong>

                <p>{question.explanation}</p>
              </div>

            </div>

          </div>
        )}

      </div>

      {/* PREVIOUS AND NEXT BUTTONS */}

      <div className="aura-quiz-navigation">

        <button
          className="secondary-button"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft size={18} />

          Previous
        </button>

        <button
          className="primary-button"
          disabled={
            !answered ||
            (
              index === questions.length - 1 &&
              answeredCount !== questions.length
            )
          }
          onClick={nextQuestion}
        >
          {index === questions.length - 1
            ? "Finish Quiz"
            : "Next Question"}

          <ChevronRight size={18} />
        </button>

      </div>

    </div>
  );
}

// MAIN QUIZ COMPONENT

export default function AIQuiz({
  content,
  subjectId,
  moduleId,
  topicId,
  generatedAt,
}: AIQuizProps) {

  let questions: QuizQuestion[];

  try {
    questions = parseQuiz(content);
  } catch (error) {
    return (
      <div className="auth-error" role="alert">
        {error instanceof Error
          ? error.message
          : "Unable to display quiz."}
      </div>
    );
  }

  const userId = auth.currentUser?.uid ?? "";

  return (
    <QuizViewer
      key={JSON.stringify([
        userId,
        subjectId,
        moduleId,
        topicId,
        generatedAt,
        content,
      ])}
      questions={questions}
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
