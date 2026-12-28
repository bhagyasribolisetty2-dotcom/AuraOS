import ProgrammingCodeEditor from "./ProgrammingCodeEditor";
import { useEffect, useRef, useState } from "react";

import {
  Terminal,
  Sparkles,
  LoaderCircle,
  Lightbulb,
  Code2,
  CheckCircle2,
  RotateCcw,
  Save,
  Cloud,
  Copy,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  generateCodingChallenge,
  getPracticeSession,
  savePracticeSession,
} from "../services/programmingPracticeService";

import type {
  CodingChallenge,
  PracticeDifficulty,
  PracticeSession,
} from "../services/programmingPracticeService";

import { auth } from "../services/firebase";

import "../styles/programmingPractice.css";

interface ProgrammingPracticeProps {
  languageId: string;
  language: string;
  topicId: string;
  topic: string;
}

export default function ProgrammingPractice(
  props: ProgrammingPracticeProps
) {
  const [difficulty, setDifficulty] =
    useState<PracticeDifficulty>("easy");

  const userId = auth.currentUser?.uid ?? "";

  return (
    <section className="dashboard-panel programming-practice">

      <div className="panel-header">
        <div>
          <h2>Coding Practice</h2>
          <p>
            Strengthen your understanding through
            practical coding challenges.
          </p>
        </div>

        <Terminal size={27} />
      </div>

      <div className="practice-difficulty-tabs">
        {(["easy", "medium", "hard"] as const).map(
          (item) => (
            <button
              key={item}
              className={
                `practice-difficulty ${item} ` +
                `${difficulty === item ? "active" : ""}`
              }
              onClick={() => setDifficulty(item)}
            >
              {item.toUpperCase()}
            </button>
          )
        )}
      </div>

      <PracticeWorkspace
        key={`${userId}:${props.languageId}:${props.topicId}:${difficulty}`}
        {...props}
        difficulty={difficulty}
        userId={userId}
      />

    </section>
  );
}

function PracticeWorkspace({
  languageId,
  language,
  topicId,
  topic,
  difficulty,
  userId,
}: ProgrammingPracticeProps & {
  difficulty: PracticeDifficulty;
  userId: string;
}) {

  const [challenge, setChallenge] =
    useState<CodingChallenge | null>(null);

  const [code, setCode] = useState("");

  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const busyRef = useRef(false);

  const busy = loading || generating || saving;

  // RESTORE PREVIOUS PRACTICE SESSION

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

        const session = await getPracticeSession(
          languageId,
          topicId,
          difficulty
        );

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) return;

        if (session) {
          setChallenge(session.challenge);
          setCode(session.code);
          setCompleted(session.completed);
          setSaved(true);
        }

      } catch (err) {
        if (!cancelled) {
          setLoadFailed(true);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load practice."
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
    difficulty,
    userId,
    reloadKey,
  ]);

  // SAVE TO FIREBASE

  async function persist(session: PracticeSession) {
    if (auth.currentUser?.uid !== userId) {
      throw new Error("Please sign in again.");
    }

    await savePracticeSession(
      languageId,
      topicId,
      difficulty,
      session
    );

    setSaved(true);
  }

  // GENERATE NEW CHALLENGE

  async function generateChallenge() {
    if (busy || busyRef.current || loadFailed) return;

    if (
      challenge &&
      !window.confirm(
        "Generate a new challenge? This replaces the current challenge and draft for this difficulty."
      )
    ) return;

    busyRef.current = true;
    setGenerating(true);
    setError("");

    try {
      const result = await generateCodingChallenge(
        language,
        topic,
        difficulty
      );

      if (auth.currentUser?.uid !== userId) return;

      setChallenge(result);
      setCode(result.starterCode);
      setCompleted(false);
      setShowHint(false);
      setShowSolution(false);
      setSaved(false);

      await persist({
        challenge: result,
        code: result.starterCode,
        completed: false,
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate or save challenge."
      );
    } finally {
      busyRef.current = false;
      setGenerating(false);
    }
  }

  // SAVE DRAFT OR COMPLETION

  async function saveDraft(markComplete = completed) {
    if (!challenge || busy || busyRef.current) return;

    busyRef.current = true;
    setSaving(true);
    setSaved(false);
    setError("");

    try {
      await persist({
        challenge,
        code,
        completed: markComplete,
      });

      setCompleted(markComplete);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save practice."
      );
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }

  async function copySolution() {
    if (!challenge) return;

    try {
      await navigator.clipboard.writeText(
        challenge.solution
      );
    } catch {
      setError("Unable to copy solution.");
    }
  }

  if (loading || generating) {
    return (
      <div className="practice-empty">
        <LoaderCircle
          size={35}
          className="loading-spinner"
        />

        <h2>
          {generating
            ? "Preparing your coding challenge..."
            : "Loading saved practice..."}
        </h2>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="practice-empty">
        <p role="alert">{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="practice-workspace">

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {!challenge ? (
        <div className="practice-empty">

          <Terminal size={45} />

          <h2>Ready to practice?</h2>

          <p>
            Generate a {difficulty} coding challenge
            about {topic}.
          </p>

          <button
            className="primary-button"
            onClick={() => void generateChallenge()}
          >
            <Sparkles size={18} />
            Generate Coding Challenge
          </button>

        </div>
      ) : (
        <>

          <div className="practice-status-bar">

            <span>
              <Cloud size={17} />
              {saved
                ? "Saved to your account"
                : "Unsaved changes"}
            </span>

            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => void generateChallenge()}
            >
              <RotateCcw size={16} />
              New Challenge
            </button>

          </div>

          <div className="practice-grid">

            {/* PROBLEM STATEMENT */}

            <article className="practice-panel">

              <span
                className={
                  `practice-difficulty-label ${difficulty}`
                }
              >
                {difficulty.toUpperCase()}
              </span>

              <h2>{challenge.title}</h2>

              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {challenge.description}
              </ReactMarkdown>

              <h3>Example Input</h3>

              <pre className="practice-example">
                {challenge.exampleInput || "Not required"}
              </pre>

              <h3>Expected Output</h3>

              <pre className="practice-example">
                {challenge.exampleOutput}
              </pre>

              <h3>Constraints</h3>

              <ul>
                {challenge.constraints.map(
                  (item, index) => (
                    <li key={index}>{item}</li>
                  )
                )}
              </ul>

            </article>

            {/* CODE EDITOR */}

            <article className="practice-panel practice-editor-panel">

              <div className="practice-editor-header">

                <span>
                  <Code2 size={18} />
                  {language.toUpperCase()} EDITOR
                </span>

                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm("Reset your code?")
                    ) {
                      setCode(challenge.starterCode);
                      setSaved(false);
                      setCompleted(false);
                    }
                  }}
                >
                  <RotateCcw size={15} />
                  Reset
                </button>

              </div>

              <ProgrammingCodeEditor
  languageId={languageId}
  code={code}
  disabled={saving}
  onChange={(value) => {
    setCode(value);
    setSaved(false);
    setCompleted(false);
  }}
/>

              <div className="practice-editor-actions">

                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => void saveDraft()}
                >
                  <Save size={17} />
                  {saving ? "Saving..." : "Save Code"}
                </button>

                <button
                  className="secondary-button"
                  onClick={() => setShowHint(!showHint)}
                >
                  <Lightbulb size={17} />
                  {showHint ? "Hide Hint" : "Get Hint"}
                </button>

              </div>

              

            </article>

          </div>

          {/* HINT */}

          {showHint && (
            <div className="practice-hint-panel">

              <h3>
                <Lightbulb size={20} />
                Helpful Hint
              </h3>

              <ReactMarkdown>
                {challenge.hint}
              </ReactMarkdown>

            </div>
          )}

          {/* SOLUTION */}

          <div className="practice-panel">

            <button
              className="secondary-button"
              onClick={() =>
                setShowSolution(!showSolution)
              }
            >
              <Code2 size={18} />

              {showSolution
                ? "Hide Solution"
                : "Reveal Solution"}
            </button>

            {showSolution && (
              <>

                <div className="practice-editor-header">

                  <h3>Suggested Solution</h3>

                  <button
                    className="secondary-button"
                    onClick={() => void copySolution()}
                  >
                    <Copy size={16} />
                    Copy
                  </button>

                </div>

                <pre className="practice-solution">
                  {challenge.solution}
                </pre>

                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {challenge.explanation}
                </ReactMarkdown>

              </>
            )}

          </div>

          {/* SELF-REPORTED COMPLETION */}

          <button
            className="primary-button"
            disabled={
              busy ||
              !code.trim() ||
              completed
            }
            onClick={() => {
              if (
                window.confirm(
                  "Have you solved and checked this challenge?"
                )
              ) {
                void saveDraft(true);
              }
            }}
          >
            <CheckCircle2 size={18} />

            {completed
              ? "Practice Completed"
              : "Mark Practice as Completed"}
          </button>

        </>
      )}

    </div>
  );
}
