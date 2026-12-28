
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  onAuthStateChanged,
} from "firebase/auth";

import {
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Target,
  AlertTriangle,
  LoaderCircle,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  BarChart3,
  X,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { auth } from "../../services/firebase";

import {
  analyzeAndSaveImportantQuestions,
  getSavedImportantQuestionAnalysis,
  checkImportantAnalysisFreshness,
} from "../../services/importantQuestionPersistenceService";

import {
  buildPreparationDashboard,
  getSubjectPreparation,
  createDefaultPreparation,
  getEffectivePreparationStatus,
  updateQuestionPreparation,
  completeQuestionRevision,
  resetQuestionPreparation,
} from "../../services/importantQuestionPreparationService";

import type {
  PreparationUpdate,
} from "../../services/importantQuestionPreparationService";

import type {
  ImportantQuestion,
  ImportantQuestionAnalysisResult,
  ImportantQuestionAnalysisProgress,
  ImportantQuestionPreparation,
  QuestionPreparationStatus,
} from "../../types/importantQuestion";
import ImportantQuestionAnswerPanel from "./ImportantQuestionAnswerPanel";
import "./importantQuestions.css";

// ========================================
// CONFIGURATION
// ========================================

const PAGE_SIZE = 15;

interface ImportantQuestionPanelProps {
  subjectId: string;
}

type PreparationAction =
  | PreparationUpdate
  | "revision"
  | "reset";

type DashboardView =
  | "questions"
  | "analytics"
  | "revision";

type FreshnessState = {
  isFresh: boolean;
  reasons: string[];
};

// ========================================
// DISPLAY HELPERS
// ========================================

function getPriorityLabel(
  priority: ImportantQuestion["priority"]
): string {

  switch (priority) {

    case "very-high":
      return "Very high priority";

    case "high":
      return "High priority";

    case "medium":
      return "Medium priority";

    case "low":
      return "Low priority";

    default:
      return "Insufficient evidence";
  }
}

function getStatusLabel(
  status: QuestionPreparationStatus
): string {

  switch (status) {

    case "not-started":
      return "Not started";

    case "learning":
      return "Learning";

    case "revision-required":
      return "Revision required";

    case "completed":
      return "Completed";
  }
}

function formatDate(
  value: string | null
): string {

  if (!value) {

    return "Not scheduled";
  }

  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime())
  ) {

    return "Unknown date";
  }

  return date.toLocaleString(
    undefined,
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );
}

function getErrorMessage(
  error: unknown
): string {

  return error instanceof Error

    ? error.message

    : "An unexpected error occurred.";
}

// ========================================
// STATISTICS CARD
// ========================================

function StatCard({

  label,
  value,

}: {

  label: string;
  value: string | number;

}) {

  return (

    <article className="iq-stat-card">

      <span>{label}</span>

      <strong>{value}</strong>

    </article>
  );
}

// ========================================
// INDIVIDUAL QUESTION CARD
// ========================================

function ImportantQuestionCard({
   userId,

  subjectName,

  question,

  preparation,

  rank,

  referenceDate,

  disabled,

  onAction,

}: {
    userId: string;

  subjectName: string;

  question: ImportantQuestion;

  preparation: ImportantQuestionPreparation;

  rank: number;

  referenceDate: Date;

  disabled: boolean;

  onAction: (
    action: PreparationAction
  ) => Promise<boolean>;

}) {

  const [expanded, setExpanded] =
    useState(false);

  const [showNotes, setShowNotes] =
    useState(false);

  const [notes, setNotes] =
    useState(preparation.personalNotes);

  const [notesDirty, setNotesDirty] =
    useState(false);

  const status =
    getEffectivePreparationStatus(
      preparation,
      referenceDate
    );

  const score =
    question.importanceScore;

  // Synchronize saved notes without
  // overwriting an unsaved local draft.

  useEffect(() => {

    if (!notesDirty) {

      setNotes(
        preparation.personalNotes
      );
    }

  }, [
    preparation.personalNotes,
    notesDirty,
  ]);

  async function saveNotes() {

    const saved =
      await onAction({

        personalNotes: notes,
      });

    if (saved) {

      setNotesDirty(false);
    }
  }

  function confirmReset() {

    const confirmed =
      window.confirm(

        "Reset study status and revision history? " +

        "Your notes and bookmark will be preserved."
      );

    if (confirmed) {

      void onAction("reset");
    }
  }

  return (

    <article className="iq-question-card">

      {/* QUESTION HEADER */}

      <div className="iq-question-header">

        <div className="iq-question-badges">

          <span className="iq-rank">
            Rank #{rank}
          </span>

          <span
            className={
              `iq-priority iq-priority-${
                question.priority ?? "unknown"
              }`
            }
          >
            {getPriorityLabel(
              question.priority
            )}
          </span>

          {question.requiresReview && (

            <span className="iq-review-label">

              <AlertTriangle size={14} />

              Review required

            </span>
          )}

        </div>

        <button
          type="button"
          className={
            preparation.bookmarked

              ? "iq-icon-button iq-bookmarked"

              : "iq-icon-button"
          }
          title={
            preparation.bookmarked

              ? "Remove bookmark"

              : "Bookmark question"
          }
          aria-label={
            preparation.bookmarked

              ? "Remove bookmark"

              : "Bookmark question"
          }
          aria-pressed={
            preparation.bookmarked
          }
          disabled={disabled}
          onClick={() =>

            void onAction({

              bookmarked:
                !preparation.bookmarked,
            })
          }
        >

          <Bookmark
            size={20}
            fill={
              preparation.bookmarked

                ? "currentColor"

                : "none"
            }
          />

        </button>

      </div>

      {/* QUESTION TEXT */}

      <h3 className="iq-question-text">

        {question.questionText}

      </h3>

      {/* QUESTION METADATA */}

      <div className="iq-question-meta">

        <span>

          {question.averageMarks !== null

            ? `${question.averageMarks} avg. marks`

            : "Marks unavailable"}

        </span>

        <span>

          {question.uniquePaperCount} paper(s)

        </span>

        <span>

          {question.occurrenceCount} occurrence(s)

        </span>

        <span>

          {question.source === "repeated"

            ? "Repeated question"

            : "Individual question"}

        </span>

        <span>

          {question.latestAppearanceYear ??
            "Year unavailable"}

        </span>

      </div>

      <div className="iq-mapping">

        <BookOpen size={16} />

        <span>

          {question.moduleName ??
            "Unmapped module"}

          {" / "}

          {question.topicName ??
            "Unmapped topic"}

        </span>

      </div>

      {/* IMPORTANCE SCORE */}

      <div className="iq-score-section">

        <div className="iq-score-heading">

          <span>Study importance</span>

          <strong>

            {score === null

              ? "Unscored"

              : `${score.toFixed(2)}/100`}

          </strong>

        </div>

        <div
          className="iq-progress-track"
          role="progressbar"
          aria-label="Importance score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score ?? undefined}
        >

          <div
            className="iq-progress-fill"
            style={{
              width: `${score ?? 0}%`,
            }}
          />

        </div>

        <small>

          Evidence coverage:{" "}

          {question.scoreBreakdown
            .evidenceCoverage}%

        </small>

      </div>

{/* AI-GENERATED EXAM ANSWER */}

<ImportantQuestionAnswerPanel
  key={JSON.stringify([
    userId,
    question.subjectId,
    question.id,
    question.questionText,
    question.occurrences.map(
      (occurrence) => [
        occurrence.id,
        occurrence.questionText,
        occurrence.marks,
      ]
    ),
  ])}
  userId={userId}
  subjectName={subjectName}
  question={question}
  disabled={disabled}
/>


      {/* PREPARATION CONTROLS */}

      <div className="iq-preparation-controls">

        <label>

          Preparation status

          <select
            value={status}
            disabled={disabled}
            onChange={(event) => {

              const nextStatus =
                event.target.value as
                  QuestionPreparationStatus;

              // When a previously learned
              // question is due for revision,
              // completion records a revision.

              if (

                nextStatus === "completed" &&

                status === "revision-required" &&

                preparation.completedAt

              ) {

                void onAction("revision");

                return;
              }

              void onAction({

                status: nextStatus,
              });
            }}
          >

            <option value="not-started">
              Not started
            </option>

            <option value="learning">
              Learning
            </option>

            <option value="revision-required">
              Revision required
            </option>

            <option value="completed">
              Completed
            </option>

          </select>

        </label>

        <span
          className={
            `iq-status iq-status-${status}`
          }
        >

          {getStatusLabel(status)}

        </span>

      </div>

      {/* REVISION INFORMATION */}

      <div className="iq-revision-info">

        <div>

          <Clock size={16} />

          <span>

            Next revision:{" "}

            {formatDate(
              preparation.nextRevisionAt
            )}

          </span>

        </div>

        <span>

          Revisions completed:{" "}

          {preparation.revisionCount}

        </span>

      </div>

      {preparation.completedAt &&

        (
          status === "completed" ||

          status === "revision-required"
        ) && (

          <button
            type="button"
            className="iq-secondary-button"
            disabled={disabled}
            onClick={() =>

              void onAction("revision")
            }
          >

            <CheckCircle2 size={16} />

            Complete revision

          </button>
        )}

      {/* QUESTION DETAILS */}

      <div className="iq-card-actions">

        <button
          type="button"
          className="iq-secondary-button"
          aria-expanded={expanded}
          onClick={() =>

            setExpanded(
              (previous) => !previous
            )
          }
        >

          {expanded

            ? <ChevronUp size={16} />

            : <ChevronDown size={16} />}

          {expanded

            ? "Hide details"

            : "View importance details"}

        </button>

        <button
          type="button"
          className="iq-secondary-button"
          aria-expanded={showNotes}
          onClick={() =>

            setShowNotes(
              (previous) => !previous
            )
          }
        >

          <NotebookPen size={16} />

          Personal notes

          {notesDirty ? " *" : ""}

        </button>

        <button
          type="button"
          className="iq-secondary-button"
          disabled={disabled}
          onClick={confirmReset}
        >

          <RefreshCw size={15} />

          Reset progress

        </button>

      </div>

      {/* PERSONAL NOTES */}

      {showNotes && (

        <div className="iq-notes">

          <label>

            Personal study notes

            <textarea
              value={notes}
              rows={5}
              maxLength={10000}
              disabled={disabled}
              placeholder="Write key points, formulas or revision notes..."
              onChange={(event) => {

                setNotes(
                  event.target.value
                );

                setNotesDirty(true);
              }}
            />

          </label>

          <div className="iq-notes-footer">

            <small>

              {notes.length}/10000 characters

            </small>

            <button
              type="button"
              className="iq-primary-button"
              disabled={
                disabled || !notesDirty
              }
              onClick={() =>

                void saveNotes()
              }
            >

              Save notes

            </button>

          </div>

        </div>
      )}

      {/* EXPANDED IMPORTANCE BREAKDOWN */}

      {expanded && (

        <div className="iq-expanded">

          <h4>Why this question matters</h4>

          <p>{question.explanation}</p>

          <h4>Scoring breakdown</h4>

          <div className="iq-factor-grid">

            {Object.entries(

              question.scoreBreakdown.factors

            ).map(([key, value]) => (

              <div
                className="iq-factor-card"
                key={key}
              >

                <span>

                  {key.replace(
                    /([A-Z])/g,
                    " $1"
                  )}

                </span>

                <strong>

                  {value === null

                    ? "Unavailable"

                    : `${value}/100`}

                </strong>

              </div>
            ))}

          </div>

          {question.scoreBreakdown
            .missingFactors.length > 0 && (

            <p className="iq-muted">

              Missing evidence:{" "}

              {question.scoreBreakdown
                .missingFactors.join(", ")}

            </p>
          )}

          <h4>Historical source questions</h4>

          <div className="iq-occurrences">

            {question.occurrences.map(

              (occurrence) => (

                <article
                  className="iq-occurrence"
                  key={occurrence.id}
                >

                  <strong>

                    {occurrence.paperTitle}

                  </strong>

                  <div className="iq-question-meta">

                    <span>
                      {occurrence.year}
                    </span>

                    <span>

                      Q. {occurrence.questionNumber}

                    </span>

                    <span>

                      {occurrence.marks ??
                        "Unknown"} marks

                    </span>

                    <span>

                      Page{" "}

                      {occurrence.sourcePage ??
                        "Unknown"}

                    </span>

                    {occurrence.isOptional && (

                      <span>Optional</span>
                    )}

                  </div>

                  <p>

                    {occurrence.questionText}

                  </p>

                </article>
              )
            )}

          </div>

        </div>
      )}

    </article>
  );
}

// ========================================
// MAIN DASHBOARD WORKSPACE
// ========================================

function ImportantQuestionWorkspace({

  subjectId,

  userId,

}: {

  subjectId: string;

  userId: string;

}) {

  const [result, setResult] =
    useState<ImportantQuestionAnalysisResult | null>(
      null
    );

  const [preparation, setPreparation] =
    useState<ImportantQuestionPreparation[]>(
      []
    );

  const [freshness, setFreshness] =
    useState<FreshnessState | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [savingQuestion, setSavingQuestion] =
    useState<string | null>(
      null
    );

  const [progress, setProgress] =
    useState<ImportantQuestionAnalysisProgress | null>(
      null
    );

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [preparationReady, setPreparationReady] =
    useState(false);

  const [reuseRepeated, setReuseRepeated] =
    useState(true);

  const [view, setView] =
    useState<DashboardView>("questions");

  // SEARCH AND FILTERS

  const [search, setSearch] =
    useState("");

  const [priority, setPriority] =
    useState("all");

  const [moduleFilter, setModuleFilter] =
    useState("all");

  const [marksFilter, setMarksFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [bookmarksOnly, setBookmarksOnly] =
    useState(false);

  const [reviewOnly, setReviewOnly] =
    useState(false);

  const [page, setPage] =
    useState(1);

  const [referenceDate, setReferenceDate] =
    useState(() => new Date());

  const controllerRef =
    useRef<AbortController | null>(
      null
    );

  const operationRef =
    useRef(false);

  const mountedRef =
    useRef(false);

  // ======================================
  // ACCOUNT AND COMPONENT GUARD
  // ======================================

  function isCurrentAccount() {

    return (

      mountedRef.current &&

      auth.currentUser?.uid === userId
    );
  }

  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      controllerRef.current?.abort();
    };

  }, []);

  // ======================================
  // REVISION CLOCK
  // ======================================

  useEffect(() => {

    const timer =
      window.setInterval(() => {

        setReferenceDate(
          new Date()
        );

      }, 60000);

    return () => {

      window.clearInterval(timer);
    };

  }, []);

  // ======================================
  // LOAD SAVED ANALYSIS
  // ======================================

  useEffect(() => {

    let cancelled = false;

    const controller =
      new AbortController();

    function canUpdate() {

      return (

        !cancelled &&

        auth.currentUser?.uid === userId
      );
    }

    async function loadDashboard() {

      setLoading(true);

      setError("");

      setFreshness(null);

      setPreparationReady(false);

      try {

        const saved =
          await getSavedImportantQuestionAnalysis(
            subjectId
          );

        if (!canUpdate()) {

          return;
        }

        setResult(saved);

        if (!saved) {

          setPreparation([]);

          setPreparationReady(true);

          return;
        }

        // Load preparation independently
        // so an error does not hide analysis.

        try {

          const records =
            await getSubjectPreparation(
              subjectId
            );

          if (!canUpdate()) {

            return;
          }

          setPreparation(records);

          setPreparationReady(true);

        } catch (preparationError) {

          if (canUpdate()) {

            setError(

              "Unable to load saved preparation: " +

              getErrorMessage(
                preparationError
              )
            );
          }
        }

        if (!canUpdate()) {

          return;
        }

        try {

          const currentFreshness =
            await checkImportantAnalysisFreshness(

              subjectId,

              saved.source,

              controller.signal
            );

          if (canUpdate()) {

            setFreshness(
              currentFreshness
            );
          }

        } catch (freshnessError) {

          if (canUpdate()) {

            setError(

              "Source freshness could not be verified: " +

              getErrorMessage(
                freshnessError
              )
            );
          }
        }

      } catch (loadError) {

        if (canUpdate()) {

          setError(
            getErrorMessage(loadError)
          );
        }

      } finally {

        if (canUpdate()) {

          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {

      cancelled = true;

      controller.abort();
    };

  }, [
    subjectId,
    userId,
    reload,
  ]);

  // ======================================
  // GENERATE IMPORTANT QUESTIONS
  // ======================================

  async function generateAnalysis() {

    if (

      operationRef.current ||

      !isCurrentAccount()

    ) {

      return;
    }

    operationRef.current = true;

    setBusy(true);

    setError("");

    setSuccess("");

    setProgress(null);

    const controller =
      new AbortController();

    controllerRef.current =
      controller;

    try {

      const analysis =
        await analyzeAndSaveImportantQuestions(

          subjectId,

          {

            useSavedRepeatedAnalysis:
              reuseRepeated,

            signal:
              controller.signal,

            onProgress:
              (currentProgress) => {

                if (
                  isCurrentAccount()
                ) {

                  setProgress(
                    currentProgress
                  );
                }
              },
          }
        );

      if (!isCurrentAccount()) {

        return;
      }

      setResult(analysis);

      setFreshness({

        isFresh: true,

        reasons: [],
      });

      setPreparationReady(false);

      setSuccess(

        "Important question analysis saved successfully."
      );

      setPage(1);

      setModuleFilter("all");

      // Refresh preparation independently
      // from the published analysis result.

      try {

        const records =
          await getSubjectPreparation(
            subjectId
          );

        if (isCurrentAccount()) {

          setPreparation(records);

          setPreparationReady(true);
        }

      } catch (preparationError) {

        if (isCurrentAccount()) {

          setError(

            "Analysis was saved, but preparation " +

            "could not be loaded: " +

            getErrorMessage(
              preparationError
            )
          );
        }
      }

    } catch (analysisError) {

      if (!isCurrentAccount()) {

        return;
      }

      if (

        analysisError instanceof Error &&

        analysisError.name === "AbortError"

      ) {

        setSuccess(

          "Analysis cancelled. Previously saved " +

          "results remain available."
        );

      } else {

        setError(
          getErrorMessage(analysisError)
        );
      }

    } finally {

      operationRef.current = false;

      if (
        controllerRef.current === controller
      ) {

        controllerRef.current = null;
      }

      if (isCurrentAccount()) {

        setBusy(false);

        setProgress(null);
      }
    }
  }

  // ======================================
  // SAVE QUESTION PREPARATION
  // ======================================

  async function handlePreparationAction(

    questionId: string,

    action: PreparationAction

  ): Promise<boolean> {

    if (

      operationRef.current ||

      loading ||

      !preparationReady ||

      freshness?.isFresh !== true ||

      !isCurrentAccount()

    ) {

      return false;
    }

    operationRef.current = true;

    setSavingQuestion(questionId);

    setError("");

    setSuccess("");

    try {

      let updated:
        ImportantQuestionPreparation;

      if (action === "revision") {

        updated =
          await completeQuestionRevision(

            subjectId,

            questionId
          );

      } else if (action === "reset") {

        updated =
          await resetQuestionPreparation(

            subjectId,

            questionId
          );

      } else {

        updated =
          await updateQuestionPreparation(

            subjectId,

            questionId,

            action
          );
      }

      if (!isCurrentAccount()) {

        return false;
      }

      setPreparation((previous) => [

        ...previous.filter(

          (record) =>

            record.importantQuestionId !==
              questionId
        ),

        updated,
      ]);

      setReferenceDate(new Date());

      setSuccess("Preparation progress saved.");

      return true;

    } catch (preparationError) {

      if (isCurrentAccount()) {

        setError(
          getErrorMessage(
            preparationError
          )
        );
      }

      return false;

    } finally {

      operationRef.current = false;

      if (isCurrentAccount()) {

        setSavingQuestion(null);
      }
    }
  }

  // ======================================
  // PREPARATION ANALYTICS
  // ======================================

  const preparationDashboard =
    useMemo(() => {

      if (
        !result || !preparationReady
      ) {

        return null;
      }

      return buildPreparationDashboard(

        subjectId,

        result.questions,

        preparation,

        referenceDate
      );

    }, [
      result,
      preparation,
      subjectId,
      referenceDate,
      preparationReady,
    ]);

  const preparationMap =
    useMemo(() => {

      return new Map(

        (
          preparationDashboard
            ?.preparation ?? []
        ).map(

          (record) => [

            record.importantQuestionId,

            record,
          ]
        )
      );

    }, [preparationDashboard]);

  const rankMap =
    useMemo(() => {

      return new Map(

        (result?.questions ?? []).map(

          (question, index) => [

            question.id,

            index + 1,
          ]
        )
      );

    }, [result]);

  // ======================================
  // QUESTION FILTERING
  // ======================================

  const filteredQuestions =
    useMemo(() => {

      if (!result) {

        return [];
      }

      const query =
        search.trim().toLowerCase();

      const baseQuestions =

        view === "revision"

          ? preparationDashboard
              ?.dueQuestions ?? []

          : result.questions;

      return baseQuestions.filter(

        (question) => {

          const record =
            preparationMap.get(
              question.id
            );

          const currentStatus = record

            ? getEffectivePreparationStatus(

                record,

                referenceDate
              )

            : "not-started";

          const searchableText = [

            question.questionText,

            question.moduleName ?? "",

            question.topicName ?? "",

            question.explanation,

          ].join(" ").toLowerCase();

          const matchesSearch =

            !query ||

            searchableText.includes(query);

          const matchesPriority =

            priority === "all" ||

            (question.priority ?? "unknown") ===
              priority;

          const matchesModule =

            moduleFilter === "all" ||

            (question.moduleId ?? "unmapped") ===
              moduleFilter;

          const matchesMarks =

            marksFilter === "all" ||

            question.marksCategory ===
              marksFilter;

          const matchesStatus =

            statusFilter === "all" ||

            currentStatus === statusFilter;

          const matchesBookmark =

            !bookmarksOnly ||

            record?.bookmarked === true;

          const matchesReview =

            !reviewOnly ||

            question.requiresReview;

          return (

            matchesSearch &&

            matchesPriority &&

            matchesModule &&

            matchesMarks &&

            matchesStatus &&

            matchesBookmark &&

            matchesReview
          );
        }
      );

    }, [
      result,
      search,
      priority,
      moduleFilter,
      marksFilter,
      statusFilter,
      bookmarksOnly,
      reviewOnly,
      view,
      preparationDashboard,
      preparationMap,
      referenceDate,
    ]);

  // ======================================
  // PAGINATION
  // ======================================

  const totalPages =
    Math.max(

      1,

      Math.ceil(

        filteredQuestions.length /
          PAGE_SIZE
      )
    );

  const currentPage =
    Math.min(page, totalPages);

  const visibleQuestions =
    filteredQuestions.slice(

      (currentPage - 1) * PAGE_SIZE,

      currentPage * PAGE_SIZE
    );

  useEffect(() => {

    setPage(1);

  }, [
    search,
    priority,
    moduleFilter,
    marksFilter,
    statusFilter,
    bookmarksOnly,
    reviewOnly,
    view,
  ]);

  function clearFilters() {

    setSearch("");

    setPriority("all");

    setModuleFilter("all");

    setMarksFilter("all");

    setStatusFilter("all");

    setBookmarksOnly(false);

    setReviewOnly(false);

    setPage(1);
  }

  const controlsDisabled =

    loading ||

    busy ||

    savingQuestion !== null;

  const preparationDisabled =

    controlsDisabled ||

    !preparationReady ||

    freshness?.isFresh !== true;

  const stats =
    result?.statistics;

  const preparationStats =
    preparationDashboard?.statistics;

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading && !result) {

    return (

      <section className="iq-panel">

        <div className="iq-empty">

          <LoaderCircle
            size={38}
            className="iq-spinner"
          />

          <h3>Loading important questions</h3>

          <p>

            Retrieving saved examination intelligence.

          </p>

        </div>

      </section>
    );
  }

  // ======================================
  // MAIN DASHBOARD
  // ======================================

  return (

    <section className="iq-panel">

      {/* DASHBOARD HEADER */}

      <header className="iq-header">

        <div className="iq-heading">

          <div className="iq-heading-icon">

            <Target size={30} />

          </div>

          <div>

            <h2>

              Important Question Intelligence

            </h2>

            <p>

              {result?.subjectName ??

                "Build your examination preparation plan."}

            </p>

          </div>

        </div>

        <button
          type="button"
          className="iq-secondary-button"
          disabled={controlsDisabled}
          onClick={() =>

            setReload(
              (previous) => previous + 1
            )
          }
        >

          <RefreshCw size={16} />

          Refresh

        </button>

      </header>

      {/* ANALYSIS CONFIGURATION */}

      <section className="iq-section">

        <h3>Generate important questions</h3>

        <p className="iq-muted">

          Analyse historical question frequency,
          marks, recent appearances and syllabus
          coverage to create a preparation order.

          Importance scores are not examination
          predictions.

        </p>

        <label className="iq-checkbox">

          <input
            type="checkbox"
            checked={reuseRepeated}
            disabled={controlsDisabled}
            onChange={(event) =>

              setReuseRepeated(
                event.target.checked
              )
            }
          />

          Reuse current saved repeated-question analysis

        </label>

        <div className="iq-card-actions">

          <button
            type="button"
            className="iq-primary-button"
            disabled={controlsDisabled}
            onClick={() =>

              void generateAnalysis()
            }
          >

            {busy

              ? (

                <LoaderCircle
                  size={18}
                  className="iq-spinner"
                />

              )

              : <Brain size={18} />}

            {busy

              ? "Generating..."

              : result

                ? "Regenerate analysis"

                : "Generate important questions"}

          </button>

          {busy && (

            <button
              type="button"
              className="iq-secondary-button"
              disabled={
                (progress?.percentage ?? 0) >= 99
              }
              onClick={() =>

                controllerRef.current?.abort()
              }
            >

              <X size={18} />

              Cancel analysis

            </button>
          )}

        </div>

        <small className="iq-muted">

          Uses local scoring and previously saved
          information. No new Gemini requests are made.

        </small>

      </section>

      {/* PROGRESS */}

      {busy && (

        <section
          className="iq-section"
          aria-live="polite"
        >

          <div className="iq-score-heading">

            <strong>

              {progress?.message ??

                "Acquiring analysis lock..."}

            </strong>

            <span>

              {progress?.percentage ?? 0}%

            </span>

          </div>

          <div
            className="iq-progress-track"
            role="progressbar"
            aria-label="Analysis progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={
              progress?.percentage ?? 0
            }
          >

            <div
              className="iq-progress-fill"
              style={{

                width:

                  `${progress?.percentage ?? 0}%`,
              }}
            />

          </div>

        </section>
      )}

      {/* ERROR AND SUCCESS MESSAGES */}

      {error && (

        <div
          className="iq-message iq-error"
          role="alert"
        >

          <AlertTriangle size={19} />

          <span>{error}</span>

        </div>
      )}

      {success && (

        <div
          className="iq-message iq-success"
          role="status"
        >

          <CheckCircle2 size={19} />

          <span>{success}</span>

        </div>
      )}

      {/* EMPTY ANALYSIS */}

      {!result && !busy && (

        <div className="iq-empty">

          <Target size={48} />

          <h3>No saved analysis available</h3>

          <p>

            Generate important questions from
            your extracted examination papers.

          </p>

        </div>
      )}

      {/* SAVED ANALYSIS DASHBOARD */}

      {result && stats && (

        <>

          {/* SOURCE FRESHNESS */}

          {freshness?.isFresh === false && (

            <div className="iq-message iq-warning">

              <AlertTriangle size={20} />

              <div>

                <strong>

                  Saved analysis is outdated

                </strong>

                <p>

                  {freshness.reasons.join(" ")}

                </p>

                <p>

                  Regenerate the analysis before
                  modifying preparation progress.

                </p>

              </div>

            </div>
          )}

          {freshness === null && !loading && (

            <div className="iq-message iq-warning">

              <AlertTriangle size={20} />

              <span>

                Source freshness has not been verified.

                Refresh before updating preparation.

              </span>

            </div>
          )}

          {!preparationReady && !loading && (

            <div className="iq-message iq-warning">

              <AlertTriangle size={20} />

              <span>

                Preparation data is unavailable.

                Refresh to enable study controls.

              </span>

            </div>
          )}

          <div className="iq-analysis-meta">

            <span>

              Last analysis:{" "}

              {formatDate(result.analyzedAt)}

            </span>

            {freshness?.isFresh && (

              <span className="iq-current">

                <CheckCircle2 size={15} />

                Sources verified

              </span>
            )}

          </div>

          {/* OVERALL STATISTICS */}

          <div className="iq-stats-grid">

            <StatCard
              label="Uploaded papers"
              value={stats.totalPapers}
            />

            <StatCard
              label="Source questions"
              value={stats.totalSourceQuestions}
            />

            <StatCard
              label="Ranked candidates"
              value={
                stats.totalImportantQuestions
              }
            />

            <StatCard
              label="Very high priority"
              value={
                stats.veryHighPriorityQuestions
              }
            />

            <StatCard
              label="High priority"
              value={
                stats.highPriorityQuestions
              }
            />

            <StatCard
              label="Average importance"
              value={

                stats.averageImportanceScore ??
                  "Unavailable"
              }
            />

            <StatCard
              label="Requires review"
              value={
                stats.questionsRequiringReview
              }
            />

            <StatCard
              label="Unscored questions"
              value={stats.unscoredQuestions}
            />

          </div>

          {/* INSUFFICIENT CROSS-PAPER EVIDENCE */}

          {stats.totalPapers < 2 && (

            <div className="iq-message iq-warning">

              <AlertTriangle size={20} />

              <span>

                Only one uploaded paper is available.

                Questions can still be studied and
                bookmarked, but cross-paper importance
                scoring may have insufficient evidence.

              </span>

            </div>
          )}

          {/* PREPARATION SUMMARY */}

          {preparationStats && (

            <section className="iq-section">

              <div className="iq-score-heading">

                <h3>

                  My examination preparation

                </h3>

                <strong>

                  {preparationStats
                    .completionPercentage}%

                </strong>

              </div>

              <div className="iq-progress-track">

                <div
                  className="iq-progress-fill"
                  style={{

                    width:

                      `${
                        preparationStats
                          .completionPercentage
                      }%`,
                  }}
                />

              </div>

              <div className="iq-stats-grid">

                <StatCard
                  label="Completed"
                  value={
                    preparationStats
                      .completedQuestions
                  }
                />

                <StatCard
                  label="Learning"
                  value={
                    preparationStats
                      .learningQuestions
                  }
                />

                <StatCard
                  label="Revision due"
                  value={
                    preparationStats
                      .revisionDueQuestions
                  }
                />

                <StatCard
                  label="Not started"
                  value={
                    preparationStats
                      .notStartedQuestions
                  }
                />

                <StatCard
                  label="Bookmarked"
                  value={
                    preparationStats
                      .bookmarkedQuestions
                  }
                />

                <StatCard
                  label="Priority questions pending"
                  value={
                    preparationStats
                      .pendingHighPriorityQuestions
                  }
                />

              </div>

              {Boolean(

                preparationDashboard
                  ?.orphanedPreparationCount

              ) && (

                <p className="iq-muted">

                  Some previous study records belong
                  to questions whose identifiers
                  changed after regeneration.
                  Those records remain stored.

                </p>
              )}

            </section>
          )}

          {/* DASHBOARD NAVIGATION */}

          <nav
            className="iq-tabs"
            aria-label="Important question views"
          >

            <button
              type="button"
              className={
                view === "questions"

                  ? "iq-tab iq-tab-active"

                  : "iq-tab"
              }
              aria-pressed={
                view === "questions"
              }
              onClick={() =>

                setView("questions")
              }
            >

              <BookOpen size={17} />

              Ranked questions

            </button>

            <button
              type="button"
              className={
                view === "analytics"

                  ? "iq-tab iq-tab-active"

                  : "iq-tab"
              }
              aria-pressed={
                view === "analytics"
              }
              onClick={() =>

                setView("analytics")
              }
            >

              <BarChart3 size={17} />

              Module intelligence

            </button>

            <button
              type="button"
              className={
                view === "revision"

                  ? "iq-tab iq-tab-active"

                  : "iq-tab"
              }
              aria-pressed={
                view === "revision"
              }
              onClick={() =>

                setView("revision")
              }
            >

              <Clock size={17} />

              Smart revision

            </button>

          </nav>

          {/* ANALYTICS VIEW */}

          {view === "analytics" ? (

            <>

              <section className="iq-section">

                <h3>

                  Module preparation priorities

                </h3>

                <div className="iq-chart">

                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >

                    <BarChart
                      data={result.moduleStatistics}
                    >

                      <CartesianGrid
                        strokeDasharray="3 3"
                        opacity={0.25}
                      />

                      <XAxis
                        dataKey="moduleName"
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis allowDecimals={false} />

                      <Tooltip />

                      <Legend />

                      <Bar
                        dataKey="veryHighPriorityQuestions"
                        name="Very high priority"
                        fill="#ef4444"
                        radius={[4, 4, 0, 0]}
                      />

                      <Bar
                        dataKey="highPriorityQuestions"
                        name="High priority"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                      />

                    </BarChart>

                  </ResponsiveContainer>

                </div>

              </section>

              <section className="iq-section">

                <h3>Module intelligence</h3>

                <div className="iq-module-grid">

                  {result.moduleStatistics.map(

                    (module) => (

                      <article
                        className="iq-module-card"
                        key={
                          module.moduleId ??
                            "unmapped"
                        }
                      >

                        <h4>

                          {module.moduleName}

                        </h4>

                        <strong>

                          {module.averageImportanceScore ??
                            "Unscored"}

                        </strong>

                        <small>

                          Average importance

                        </small>

                        <p>

                          Questions:{" "}

                          {module.totalQuestions}

                        </p>

                        <p>

                          Very high priority:{" "}

                          {
                            module
                              .veryHighPriorityQuestions
                          }

                        </p>

                        <p>

                          High priority:{" "}

                          {
                            module
                              .highPriorityQuestions
                          }

                        </p>

                        <p>

                          Historical papers:{" "}

                          {module.uniquePaperCount}

                        </p>

                        <p>

                          Known historical marks:{" "}

                          {module.totalKnownMarks}

                        </p>

                        <p>

                          Requires review:{" "}

                          {
                            module
                              .questionsRequiringReview
                          }

                        </p>

                      </article>
                    )
                  )}

                </div>

              </section>

              <section className="iq-section">

                <h3>Topic intelligence</h3>

                <div className="iq-table-wrapper">

                  <table className="iq-table">

                    <thead>

                      <tr>

                        <th>Topic</th>

                        <th>Questions</th>

                        <th>Priority questions</th>

                        <th>Average score</th>

                        <th>Papers</th>

                      </tr>

                    </thead>

                    <tbody>

                      {result.topicStatistics.map(

                        (topic) => (

                          <tr
                            key={JSON.stringify([

                              topic.moduleId,

                              topic.topicId,
                            ])}
                          >

                            <td>

                              {topic.topicName}

                            </td>

                            <td>

                              {topic.totalQuestions}

                            </td>

                            <td>

                              {topic.highPriorityQuestions}

                            </td>

                            <td>

                              {topic.averageImportanceScore ??
                                "Unavailable"}

                            </td>

                            <td>

                              {topic.uniquePaperCount}

                            </td>

                          </tr>
                        )
                      )}

                    </tbody>

                  </table>

                </div>

              </section>

            </>

          ) : (

            <>

              {/* QUESTION LIST AND REVISION */}

              {view === "revision" && (

                <section className="iq-section">

                  <h3>Questions due for revision</h3>

                  <p className="iq-muted">

                    Review previously studied questions
                    using the 1, 3, 7, 14 and 30-day
                    revision schedule.

                  </p>

                </section>
              )}

              {/* FILTERS */}

              <section className="iq-section">

                <div className="iq-search">

                  <Search size={18} />

                  <input
                    type="search"
                    aria-label="Search important questions"
                    placeholder="Search questions, modules or topics..."
                    value={search}
                    onChange={(event) =>

                      setSearch(
                        event.target.value
                      )
                    }
                  />

                </div>

                <div className="iq-filter-grid">

                  <label>

                    Priority

                    <select
                      value={priority}
                      onChange={(event) =>

                        setPriority(
                          event.target.value
                        )
                      }
                    >

                      <option value="all">
                        All priorities
                      </option>

                      <option value="very-high">
                        Very high
                      </option>

                      <option value="high">
                        High
                      </option>

                      <option value="medium">
                        Medium
                      </option>

                      <option value="low">
                        Low
                      </option>

                      <option value="unknown">
                        Unscored
                      </option>

                    </select>

                  </label>

                  <label>

                    Module

                    <select
                      value={moduleFilter}
                      onChange={(event) =>

                        setModuleFilter(
                          event.target.value
                        )
                      }
                    >

                      <option value="all">
                        All modules
                      </option>

                      {result.moduleStatistics.map(

                        (module) => (

                          <option
                            key={
                              module.moduleId ??
                                "unmapped"
                            }
                            value={
                              module.moduleId ??
                                "unmapped"
                            }
                          >

                            {module.moduleName}

                          </option>
                        )
                      )}

                    </select>

                  </label>

                  <label>

                    Marks category

                    <select
                      value={marksFilter}
                      onChange={(event) =>

                        setMarksFilter(
                          event.target.value
                        )
                      }
                    >

                      <option value="all">
                        All marks categories
                      </option>

                      <option value="short-answer">
                        Short answer
                      </option>

                      <option value="medium-answer">
                        Medium answer
                      </option>

                      <option value="long-answer">
                        Long answer
                      </option>

                      <option value="unknown">
                        Unknown marks
                      </option>

                    </select>

                  </label>

                  <label>

                    Preparation status

                    <select
                      value={statusFilter}
                      disabled={!preparationReady}
                      onChange={(event) =>

                        setStatusFilter(
                          event.target.value
                        )
                      }
                    >

                      <option value="all">
                        All statuses
                      </option>

                      <option value="not-started">
                        Not started
                      </option>

                      <option value="learning">
                        Learning
                      </option>

                      <option value="revision-required">
                        Revision required
                      </option>

                      <option value="completed">
                        Completed
                      </option>

                    </select>

                  </label>

                </div>

                <div className="iq-filter-options">

                  <label className="iq-checkbox">

                    <input
                      type="checkbox"
                      checked={bookmarksOnly}
                      disabled={!preparationReady}
                      onChange={(event) =>

                        setBookmarksOnly(
                          event.target.checked
                        )
                      }
                    />

                    Bookmarked only

                  </label>

                  <label className="iq-checkbox">

                    <input
                      type="checkbox"
                      checked={reviewOnly}
                      onChange={(event) =>

                        setReviewOnly(
                          event.target.checked
                        )
                      }
                    />

                    Requires review

                  </label>

                  <button
                    type="button"
                    className="iq-secondary-button"
                    onClick={clearFilters}
                  >

                    Clear filters

                  </button>

                </div>

              </section>

              {/* QUESTION RESULTS */}

              <div className="iq-result-heading">

                <h3>

                  {view === "revision"

                    ? "Revision questions"

                    : "Recommended preparation order"}

                </h3>

                <span>

                  {filteredQuestions.length} questions

                </span>

              </div>

              {visibleQuestions.length === 0 ? (

                <div className="iq-empty">

                  <BookOpen size={40} />

                  <h3>

                    No matching questions

                  </h3>

                  <p>

                    Try changing your filters or
                    generating a new analysis.

                  </p>

                </div>

              ) : (

                <div className="iq-question-list">

                  {visibleQuestions.map(

                    (question) => (

                      <ImportantQuestionCard
                        key={question.id}
                         userId={userId}
  subjectName={result?.subjectName ?? ""}
                        question={question}
                        preparation={

                          preparationMap.get(
                            question.id
                          ) ??

                          createDefaultPreparation(

                            subjectId,

                            question.id
                          )
                        }
                        rank={
                          rankMap.get(question.id) ??
                            0
                        }
                        referenceDate={referenceDate}
                        disabled={
                          preparationDisabled
                        }
                        onAction={(action) =>

                          handlePreparationAction(

                            question.id,

                            action
                          )
                        }
                      />
                    )
                  )}

                </div>
              )}

              {/* PAGINATION */}

              {filteredQuestions.length > 0 && (

                <div className="iq-pagination">

                  <button
                    type="button"
                    className="iq-secondary-button"
                    disabled={currentPage <= 1}
                    onClick={() =>

                      setPage(currentPage - 1)
                    }
                  >

                    Previous

                  </button>

                  <span>

                    Page {currentPage} of {totalPages}

                  </span>

                  <button
                    type="button"
                    className="iq-secondary-button"
                    disabled={
                      currentPage >= totalPages
                    }
                    onClick={() =>

                      setPage(currentPage + 1)
                    }
                  >

                    Next

                  </button>

                </div>
              )}

            </>
          )}

          {/* ANALYSIS WARNINGS */}

          {result.warnings.length > 0 && (

            <details className="iq-section">

              <summary>

                Analysis notes and limitations

                {" "}

                ({result.warnings.length})

              </summary>

              <ul className="iq-warning-list">

                {result.warnings.map(

                  (warning, index) => (

                    <li key={index}>

                      {warning}

                    </li>
                  )
                )}

              </ul>

            </details>
          )}

        </>
      )}

    </section>
  );
}

// ========================================
// AUTHENTICATED PANEL ENTRY POINT
// ========================================

export default function ImportantQuestionPanel({

  subjectId,

}: ImportantQuestionPanelProps) {

  const [userId, setUserId] =
    useState(

      auth.currentUser?.uid ?? ""
    );

  useEffect(() => {

    return onAuthStateChanged(

      auth,

      (user) => {

        setUserId(user?.uid ?? "");
      }
    );

  }, []);

  if (!userId) {

    return (

      <section className="iq-panel">

        <div className="iq-empty">

          <h3>Sign in required</h3>

          <p>

            Please sign in to access your
            important questions.

          </p>

        </div>

      </section>
    );
  }

  if (!subjectId.trim()) {

    return (

      <section className="iq-panel">

        <div className="iq-empty">

          <h3>Select a subject</h3>

        </div>

      </section>
    );
  }

  return (

    <ImportantQuestionWorkspace
      key={`${userId}:${subjectId}`}
      subjectId={subjectId}
      userId={userId}
    />
  );
}
