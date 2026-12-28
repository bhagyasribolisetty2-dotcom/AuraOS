
import { useEffect, useRef, useState } from "react";

import {
  Briefcase,
  Sparkles,
  LoaderCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  Cloud,
  Target,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  generateInterviewQuestions,
  getInterviewSession,
  saveInterviewSession,
} from "../services/programmingInterviewService";

import type {
  InterviewSession,
} from "../services/programmingInterviewService";

import { auth } from "../services/firebase";

import "../styles/programmingInterview.css";

interface InterviewProps {
  languageId: string;
  language: string;
  topicId: string;
  topic: string;
}

export default function ProgrammingInterview(
  props: InterviewProps
) {
  const userId = auth.currentUser?.uid ?? "";

  return (
    <InterviewWorkspace
      key={`${userId}:${props.languageId}:${props.topicId}`}
      {...props}
      userId={userId}
    />
  );
}

function InterviewWorkspace({
  languageId,
  language,
  topicId,
  topic,
  userId,
}: InterviewProps & {
  userId: string;
}) {

  const [session, setSession] =
    useState<InterviewSession>({
      questions: [],
      preparedIds: [],
      bookmarkedIds: [],
    });

  const [index, setIndex] = useState(0);

  const [showAnswer, setShowAnswer] = useState(false);
  const [personalAnswer, setPersonalAnswer] = useState("");

  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const busyRef = useRef(false);

  const busy = loading || generating || saving;

  const filteredQuestions = session.questions.filter(
    (question) => {
      if (filter === "all") return true;

      if (filter === "bookmarked") {
        return session.bookmarkedIds.includes(
          question.id
        );
      }

      return question.difficulty === filter;
    }
  );

  const safeIndex = Math.min(
    index,
    Math.max(0, filteredQuestions.length - 1)
  );

  const question = filteredQuestions[safeIndex];

  const preparedCount = session.questions.filter(
    (item) => session.preparedIds.includes(item.id)
  ).length;

  const readiness = session.questions.length
    ? Math.round(
        preparedCount /
        session.questions.length * 100
      )
    : 0;

  // LOAD PREVIOUS INTERVIEW SESSION

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      setLoading(true);
      setError("");
      setLoadFailed(false);

      try {
        if (!userId || auth.currentUser?.uid !== userId) {
          throw new Error("Please sign in again.");
        }

        const result = await getInterviewSession(
          languageId,
          topicId
        );

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) return;

        if (result) {
          setSession(result);
          setSaved(true);
        }

      } catch (err) {
        if (!cancelled) {
          setLoadFailed(true);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load interview questions."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadSession();

    return () => {
      cancelled = true;
    };
  }, [
    languageId,
    topicId,
    userId,
    reloadKey,
  ]);

  // PERSIST INTERVIEW SESSION

  async function persist(next: InterviewSession) {
    if (auth.currentUser?.uid !== userId) {
      throw new Error("Please sign in again.");
    }

    await saveInterviewSession(
      languageId,
      topicId,
      next
    );

    setSession(next);
    setSaved(true);
  }

  // GENERATE QUESTIONS

  async function generateQuestions() {
    if (busy || busyRef.current || loadFailed) return;

    if (
      session.questions.length > 0 &&
      !window.confirm(
        "Replace the current questions and reset their preparation progress?"
      )
    ) return;

    busyRef.current = true;
    setGenerating(true);
    setError("");

    try {
      const questions =
        await generateInterviewQuestions(
          language,
          topic
        );

      if (auth.currentUser?.uid !== userId) return;

      await persist({
        questions,
        preparedIds: [],
        bookmarkedIds: [],
      });

      setIndex(0);
      setFilter("all");
      setShowAnswer(false);
      setPersonalAnswer("");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate questions."
      );
    } finally {
      busyRef.current = false;
      setGenerating(false);
    }
  }

  // UPDATE BOOKMARK OR PREPARATION STATUS

  async function toggleStatus(
    field: "preparedIds" | "bookmarkedIds"
  ) {
    if (!question || busy || busyRef.current) return;

    busyRef.current = true;
    setSaving(true);
    setError("");

    const ids = session[field];

    const updatedIds = ids.includes(question.id)
      ? ids.filter((id) => id !== question.id)
      : [...ids, question.id];

    try {
      await persist({
        ...session,
        [field]: updatedIds,
      });

      if (filter === "bookmarked") {
        setIndex(0);
        setShowAnswer(false);
        setPersonalAnswer("");
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save progress."
      );
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }

  function changeQuestion(nextIndex: number) {
    setIndex(nextIndex);
    setShowAnswer(false);
    setPersonalAnswer("");
  }

  return (
    <section className="dashboard-panel programming-interview">

      <div className="panel-header">

        <div>
          <h2>Technical Interview Preparation</h2>

          <p>
            {language} · {topic}
          </p>
        </div>

        <Briefcase size={27} />

      </div>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {loading || generating ? (
        <div className="interview-empty">

          <LoaderCircle
            size={38}
            className="loading-spinner"
          />

          <h2>
            {generating
              ? "Preparing interview questions..."
              : "Loading your interview progress..."}
          </h2>

        </div>

      ) : loadFailed ? (
        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          Retry Loading
        </button>

      ) : session.questions.length === 0 ? (
        <div className="interview-empty">

          <Briefcase size={48} />

          <h2>Prepare for your next interview</h2>

          <p>
            Generate 10 technical questions based
            on your current programming concept.
          </p>

          <button
            className="primary-button"
            onClick={() => void generateQuestions()}
          >
            <Sparkles size={18} />
            Generate Interview Questions
          </button>

        </div>

      ) : (
        <>

          {/* PROGRESS METRICS */}

          <div className="interview-metrics">

            <article>
              <Briefcase size={22} />

              <strong>
                {session.questions.length}
              </strong>

              <span>Total Questions</span>
            </article>

            <article>
              <CheckCircle2
                size={22}
                color="#22c55e"
              />

              <strong>{preparedCount}</strong>

              <span>Prepared</span>
            </article>

            <article>
              <Bookmark
                size={22}
                color="#eab308"
              />

              <strong>
                {session.bookmarkedIds.length}
              </strong>

              <span>Bookmarked</span>
            </article>

            <article>
              <Target size={22} />

              <strong>{readiness}%</strong>

              <span>Preparation Progress</span>
            </article>

          </div>

          <div className="programming-progress-track">
            <div style={{ width: `${readiness}%` }} />
          </div>

          {/* FILTERS */}

          <div className="interview-toolbar">

            <select
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                changeQuestion(0);
              }}
              aria-label="Filter interview questions"
            >
              <option value="all">
                All Questions
              </option>

              <option value="easy">
                Beginner
              </option>

              <option value="medium">
                Intermediate
              </option>

              <option value="hard">
                Advanced
              </option>

              <option value="bookmarked">
                Bookmarked
              </option>
            </select>

            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => void generateQuestions()}
            >
              <RotateCcw size={17} />
              Regenerate
            </button>

          </div>

          {saved && (
            <div className="ai-storage-status">
              <Cloud size={17} />

              {saving
                ? "Saving progress..."
                : "Interview progress saved"}
            </div>
          )}

          {/* QUESTION CARD */}

          {question ? (
            <article className="interview-question-card">

              <div className="interview-question-meta">

                <span>
                  QUESTION {safeIndex + 1} OF{" "}
                  {filteredQuestions.length}
                </span>

                <span
                  className={
                    `interview-level ${question.difficulty}`
                  }
                >
                  {question.difficulty.toUpperCase()}
                </span>

                <button
                  className="icon-button"
                  disabled={busy}
                  aria-label="Toggle bookmark"
                  aria-pressed={
                    session.bookmarkedIds.includes(
                      question.id
                    )
                  }
                  onClick={() =>
                    void toggleStatus("bookmarkedIds")
                  }
                >
                  <Bookmark
                    size={21}
                    fill={
                      session.bookmarkedIds.includes(
                        question.id
                      )
                        ? "#eab308"
                        : "none"
                    }
                  />
                </button>

              </div>

              <h2>{question.question}</h2>

              <label htmlFor="interview-answer">
                Try answering before revealing the solution.
              </label>

              <textarea
                id="interview-answer"
                className="interview-answer-editor"
                value={personalAnswer}
                onChange={(event) =>
                  setPersonalAnswer(event.target.value)
                }
                placeholder="Write your interview answer here..."
                rows={5}
                maxLength={10000}
              />

              <button
                className="secondary-button"
                onClick={() =>
                  setShowAnswer(!showAnswer)
                }
              >
                {showAnswer
                  ? <EyeOff size={18} />
                  : <Eye size={18} />}

                {showAnswer
                  ? "Hide Answer"
                  : "Reveal Expected Answer"}
              </button>

              {showAnswer && (
                <div className="interview-expected-answer ai-markdown">

                  <h3>Expected Interview Answer</h3>

                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {question.answer}
                  </ReactMarkdown>

                  <h3>Detailed Explanation</h3>

                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {question.explanation}
                  </ReactMarkdown>

                </div>
              )}

              <button
                className="primary-button"
                disabled={busy}
                onClick={() =>
                  void toggleStatus("preparedIds")
                }
              >
                <CheckCircle2 size={18} />

                {session.preparedIds.includes(
                  question.id
                )
                  ? "Prepared — Undo"
                  : "Mark as Prepared"}
              </button>

              <div className="interview-navigation">

                <button
                  className="secondary-button"
                  disabled={safeIndex === 0}
                  onClick={() =>
                    changeQuestion(safeIndex - 1)
                  }
                >
                  <ChevronLeft size={18} />
                  Previous
                </button>

                <button
                  className="secondary-button"
                  disabled={
                    safeIndex >=
                    filteredQuestions.length - 1
                  }
                  onClick={() =>
                    changeQuestion(safeIndex + 1)
                  }
                >
                  Next Question
                  <ChevronRight size={18} />
                </button>

              </div>

            </article>

          ) : (
            <div className="interview-empty">
              No questions match this filter.
            </div>
          )}

        </>
      )}

      <p className="ai-disclaimer">
        Questions are AI-generated. Preparation progress
        reflects your self-assessment, not a verified
        interview score.
      </p>

    </section>
  );
}
