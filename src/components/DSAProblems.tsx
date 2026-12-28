
import {
  useEffect,
  useState,
} from "react";

import {
  Terminal,
  ExternalLink,
  CheckCircle2,
  Bookmark,
  RefreshCw,
  Search,
  LoaderCircle,
  Circle,
} from "lucide-react";

import {
  getDSAProblemsByTopic,
} from "../data/dsaProblems";

import {
  getDSAProblemProgress,
  updateDSAProblemProgress,
} from "../services/dsaService";

import type {
  DSADifficulty,
  DSAProblemProgress,
} from "../types/dsa";

import { auth } from "../services/firebase";

import "../styles/dsa.css";

interface DSAProblemsProps {
  topicId: string;
  topicTitle: string;
}

type DifficultyFilter =
  | "all"
  | DSADifficulty;

type StatusFilter =
  | "all"
  | "solved"
  | "unsolved"
  | "bookmarked"
  | "revision";

type ProgressPatch = Partial<
  Pick<
    DSAProblemProgress,
    "solved" |
    "bookmarked" |
    "revisionRequired"
  >
>;

function ProblemWorkspace({
  topicId,
  topicTitle,
}: DSAProblemsProps) {

  const [difficulty, setDifficulty] =
    useState<DifficultyFilter>("all");

  const [status, setStatus] =
    useState<StatusFilter>("all");

  const [search, setSearch] =
    useState("");

  const [progress, setProgress] =
    useState<
      Record<string, DSAProblemProgress>
    >({});

  const [loading, setLoading] =
    useState(true);

  const [savingId, setSavingId] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const userId =
    auth.currentUser?.uid;

  const problems =
    getDSAProblemsByTopic(topicId);

  // LOAD SAVED PROGRESS

  useEffect(() => {

    let cancelled = false;

    async function loadProgress() {

      setLoading(true);
      setError("");

      try {

        if (!userId) {
          throw new Error(
            "Please sign in first."
          );
        }

        const result =
          await getDSAProblemProgress();

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {
          setProgress(result);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load problem progress."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };

  }, [userId, reloadKey]);

  // UPDATE PROBLEM STATUS

  async function saveProgress(
    problemId: string,
    patch: ProgressPatch
  ) {

    if (savingId !== null) return;

    setSavingId(problemId);
    setError("");

    try {

      const updated =
        await updateDSAProblemProgress(
          problemId,
          patch
        );

      if (
        auth.currentUser?.uid !== userId
      ) return;

      setProgress((previous) => ({
        ...previous,
        [problemId]: updated,
      }));

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save progress."
      );

    } finally {

      setSavingId(null);
    }
  }

  // TOPIC STATISTICS

  const solvedCount = problems.filter(
    (problem) =>
      progress[problem.id]?.solved
  ).length;

  const percentage = problems.length
    ? Math.floor(
        solvedCount / problems.length * 100
      )
    : 0;

  // FILTER PROBLEMS

  const filteredProblems = problems.filter(
    (problem) => {

      const saved = progress[problem.id];

      if (
        difficulty !== "all" &&
        problem.difficulty !== difficulty
      ) {
        return false;
      }

      if (
        search.trim() &&
        !`${problem.id} ${problem.title}`
          .toLowerCase()
          .includes(
            search.trim().toLowerCase()
          )
      ) {
        return false;
      }

      if (
        status === "solved" &&
        !saved?.solved
      ) {
        return false;
      }

      if (
        status === "unsolved" &&
        saved?.solved
      ) {
        return false;
      }

      if (
        status === "bookmarked" &&
        !saved?.bookmarked
      ) {
        return false;
      }

      if (
        status === "revision" &&
        !saved?.revisionRequired
      ) {
        return false;
      }

      return true;
    }
  );

  return (
    <section className="dsa-problems-panel">

      {/* HEADER */}

      <div className="dsa-problems-header">

        <div className="dsa-problems-logo">
          <Terminal size={35} />
        </div>

        <div>

          <span className="dsa-eyebrow">
            TOPIC-BASED PROBLEM SOLVING
          </span>

          <h2>{topicTitle}</h2>

          <p>
            Practise only LeetCode questions
            related to your current DSA topic.
          </p>

        </div>

      </div>

      {/* PROGRESS */}

      <div className="dsa-problem-overview">

        <div className="dsa-problem-stat-grid">

          {(
            ["easy", "medium", "hard"] as const
          ).map((level) => {

            const total = problems.filter(
              (problem) =>
                problem.difficulty === level
            ).length;

            const solved = problems.filter(
              (problem) =>
                problem.difficulty === level &&
                progress[problem.id]?.solved
            ).length;

            return (

              <div
                key={level}
                className={
                  `dsa-problem-stat ${level}`
                }
              >

                <span>
                  {level.toUpperCase()}
                </span>

                <strong>
                  {loading ? "—" : solved}
                  /{total}
                </strong>

                <small>Problems solved</small>

              </div>

            );
          })}

        </div>

        <div className="dsa-problem-progress-label">

          <span>
            Topic Practice Progress
          </span>

          <strong>
            {loading
              ? "Loading..."
              : `${solvedCount}/${problems.length}`}
          </strong>

        </div>

        <div className="dsa-progress-track">

          <div
            style={{
              width: `${percentage}%`,
            }}
          />

        </div>

      </div>

      {/* FILTERS */}

      <div className="dsa-problem-filters">

        <div className="dsa-problem-difficulty-filters">

          {(
            ["all", "easy", "medium", "hard"] as const
          ).map((level) => (

            <button
              key={level}
              type="button"
              aria-pressed={difficulty === level}
              className={
                `dsa-filter-button ${level} ${
                  difficulty === level
                    ? "active"
                    : ""
                }`
              }
              onClick={() =>
                setDifficulty(level)
              }
            >
              {level.charAt(0).toUpperCase() +
                level.slice(1)}
            </button>

          ))}

        </div>

        <select
          value={status}
          aria-label="Filter problem status"
          onChange={(event) =>
            setStatus(
              event.target.value as StatusFilter
            )
          }
        >

          <option value="all">
            All Problems
          </option>

          <option value="solved">
            Solved
          </option>

          <option value="unsolved">
            Unsolved
          </option>

          <option value="bookmarked">
            Bookmarked
          </option>

          <option value="revision">
            Needs Revision
          </option>

        </select>

      </div>

      {/* SEARCH */}

      <div className="dsa-problem-search">

        <Search size={18} />

        <input
          type="search"
          value={search}
          aria-label="Search current topic problems"
          placeholder="Search questions in this topic..."
          onChange={(event) =>
            setSearch(event.target.value)
          }
        />

      </div>

      {/* ERROR */}

      {error && (

        <div className="auth-error" role="alert">

          <p>{error}</p>

          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            <RefreshCw size={16} />
            Reload Progress
          </button>

        </div>

      )}

      {/* LOADING */}

      {loading ? (

        <div className="dsa-map-loading">

          <LoaderCircle
            size={30}
            className="loading-spinner"
          />

          <p>Loading your practice progress...</p>

        </div>

      ) : (

        <>

          <p className="dsa-muted">

            Showing {filteredProblems.length}
            {" "}of {problems.length}
            {" "}topic-based questions

          </p>

          {/* PROBLEM CARDS */}

          <div className="dsa-problem-list">

            {filteredProblems.map((problem) => {

              const saved =
                progress[problem.id];

              const isSolved =
                saved?.solved ?? false;

              const isBookmarked =
                saved?.bookmarked ?? false;

              const needsRevision =
                saved?.revisionRequired ?? false;

              const isSaving =
                savingId === problem.id;

              const disableActions =
                savingId !== null;

              return (

                <article
                  key={problem.id}
                  className={
                    `dsa-question-card ${
                      isSolved ? "solved" : ""
                    }`
                  }
                >

                  <div className="dsa-question-heading">

                    <div>

                      <span
                        className={
                          `dsa-question-difficulty ${problem.difficulty}`
                        }
                      >
                        {problem.difficulty.toUpperCase()}
                      </span>

                      <h3>
                        {problem.id}. {problem.title}
                      </h3>

                    </div>

                    {isSolved ? (

                      <CheckCircle2
                        size={24}
                        color="#22c55e"
                      />

                    ) : (

                      <Circle
                        size={22}
                        color="#888888"
                      />

                    )}

                  </div>

                  <div className="dsa-question-actions">

                    <a
                      href={problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="primary-button"
                    >
                      <Terminal size={17} />

                      Solve on LeetCode

                      <ExternalLink size={15} />

                    </a>

                    <button
                      type="button"
                      disabled={disableActions}
                      aria-pressed={isSolved}
                      className={
                        `dsa-question-action ${
                          isSolved ? "is-solved" : ""
                        }`
                      }
                      onClick={() =>
                        void saveProgress(
                          problem.id,
                          { solved: !isSolved }
                        )
                      }
                    >

                      {isSaving ? (

                        <LoaderCircle
                          size={17}
                          className="loading-spinner"
                        />

                      ) : (

                        <CheckCircle2 size={17} />

                      )}

                      {isSolved
                        ? "Solved"
                        : "Mark as Solved"}

                    </button>

                    <button
                      type="button"
                      disabled={disableActions}
                      aria-pressed={isBookmarked}
                      className={
                        `dsa-question-action ${
                          isBookmarked
                            ? "is-bookmarked"
                            : ""
                        }`
                      }
                      onClick={() =>
                        void saveProgress(
                          problem.id,
                          {
                            bookmarked:
                              !isBookmarked,
                          }
                        )
                      }
                    >
                      <Bookmark
                        size={17}
                        fill={
                          isBookmarked
                            ? "currentColor"
                            : "none"
                        }
                      />

                      {isBookmarked
                        ? "Bookmarked"
                        : "Bookmark"}

                    </button>

                    <button
                      type="button"
                      disabled={disableActions}
                      aria-pressed={needsRevision}
                      className={
                        `dsa-question-action ${
                          needsRevision
                            ? "needs-revision"
                            : ""
                        }`
                      }
                      onClick={() =>
                        void saveProgress(
                          problem.id,
                          {
                            revisionRequired:
                              !needsRevision,
                          }
                        )
                      }
                    >
                      <RefreshCw size={17} />

                      {needsRevision
                        ? "Revision Added"
                        : "Revise Later"}

                    </button>

                  </div>

                </article>

              );
            })}

          </div>

          {/* EMPTY STATE */}

          {filteredProblems.length === 0 && (

            <div className="dsa-problems-empty">

              <Search size={35} />

              <h3>No matching questions</h3>

              <p>
                Try a different difficulty,
                status or search keyword.
              </p>

              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setDifficulty("all");
                  setStatus("all");
                  setSearch("");
                }}
              >
                Clear Filters
              </button>

            </div>

          )}

        </>

      )}

      <p className="dsa-muted">

        All coding and submissions happen on LeetCode.
        Mark problems as solved after successfully
        completing them. AuraOS saves your self-reported
        progress.

      </p>

    </section>
  );
}

export default function DSAProblems(
  props: DSAProblemsProps
) {

  return (

    <ProblemWorkspace
      key={`${auth.currentUser?.uid}:${props.topicId}`}
      {...props}
    />

  );
}
