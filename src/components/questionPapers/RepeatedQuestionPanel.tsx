
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Brain,
  RefreshCw,
  Search,
  FileText,
  Layers,
  Repeat,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  X,
} from "lucide-react";

import { onAuthStateChanged } from "firebase/auth";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

import { auth } from "../../services/firebase";

import type {
  RepeatedQuestionAnalysisResult,
  RepeatedQuestionGroup,
  RepeatedAnalysisProgress,
} from "../../types/repeatedQuestion";

import "./repeatedQuestions.css";

// ========================================
// TYPE DEFINITIONS
// ========================================

interface RepeatedQuestionPanelProps {
  subjectId: string;
}

type AnalysisMode = "local" | "ai";

type RepetitionFilter =
  | "all"
  | "exact"
  | "semantic"
  | "numerical-pattern";

type PriorityFilter =
  | "all"
  | "high"
  | "medium"
  | "low";

type ReviewFilter =
  | "all"
  | "confirmed"
  | "review";

type SortMode =
  | "priority"
  | "frequency"
  | "marks"
  | "recent";

// ========================================
// DISPLAY HELPERS
// ========================================

function getRepetitionLabel(
  type: string
): string {
  switch (type) {
    case "exact":
      return "Exact repetition";

    case "semantic":
      return "Semantic repetition";

    case "numerical-pattern":
      return "Numerical pattern";

    default:
      return type;
  }
}

function formatMarks(
  marks: number | null
): string {
  return marks === null
    ? "Unknown"
    : marks.toFixed(1);
}

function formatDate(
  date: string
): string {
  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return "Unknown date";
  }

  return value.toLocaleString();
}

function getErrorMessage(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

// ========================================
// MAIN COMPONENT
// ========================================

export default function RepeatedQuestionPanel({
  subjectId,
}: RepeatedQuestionPanelProps) {

  const [analysis, setAnalysis] =
    useState<RepeatedQuestionAnalysisResult | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [analyzing, setAnalyzing] =
    useState(false);

  const [checkingFreshness, setCheckingFreshness] =
    useState(false);

  const [error, setError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  const [freshnessReasons, setFreshnessReasons] =
    useState<string[]>([]);

  const [freshnessKnown, setFreshnessKnown] =
    useState(false);

  const [progress, setProgress] =
    useState<RepeatedAnalysisProgress | null>(
      null
    );

  const [mode, setMode] =
    useState<AnalysisMode>("local");

  const [budget, setBudget] =
    useState(100);

  const [consent, setConsent] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const [typeFilter, setTypeFilter] =
    useState<RepetitionFilter>("all");

  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("all");

  const [reviewFilter, setReviewFilter] =
    useState<ReviewFilter>("all");

  const [moduleFilter, setModuleFilter] =
    useState("all");

  const [sortMode, setSortMode] =
    useState<SortMode>("priority");

  const [expandedGroups, setExpandedGroups] =
    useState<Set<string>>(new Set());

  const [showWarnings, setShowWarnings] =
    useState(false);

  const [visibleCount, setVisibleCount] =
    useState(20);

  const [reloadVersion, setReloadVersion] =
    useState(0);

  const mountedRef =
    useRef(false);

  const operationRef =
    useRef<AbortController | null>(null);

  const freshnessRequestRef =
    useRef(0);

  const scopeRef =
    useRef(0);

  // ======================================
  // LOAD SAVED ANALYSIS
  // ======================================

  useEffect(() => {

    mountedRef.current = true;

    const scope = ++scopeRef.current;

    let loadVersion = 0;

    const unsubscribe =
      onAuthStateChanged(auth, async (user) => {

        const currentLoad = ++loadVersion;

        operationRef.current?.abort();

        operationRef.current = null;

        freshnessRequestRef.current++;

        setLoading(true);
        setAnalyzing(false);
        setCheckingFreshness(false);

        setAnalysis(null);
        setProgress(null);

        setFreshnessKnown(false);
        setFreshnessReasons([]);

        setError("");
        setSuccessMessage("");

        setExpandedGroups(new Set());

        setConsent(false);

        const isCurrent = () =>
          mountedRef.current &&
          scopeRef.current === scope &&
          currentLoad === loadVersion;

        if (!user) {
          if (isCurrent()) {
            setLoading(false);
            setError(
              "Please sign in to view repeated questions."
            );
          }

          return;
        }

        const userId = user.uid;

        try {

          const service = await import(
            "../../services/repeatedQuestionPersistenceService"
          );

          if (
            !isCurrent() ||
            auth.currentUser?.uid !== userId
          ) {
            return;
          }

          const saved =
            await service.getSavedRepeatedQuestionAnalysis(
              subjectId
            );

          if (
            !isCurrent() ||
            auth.currentUser?.uid !== userId
          ) {
            return;
          }

          setAnalysis(saved);

          if (saved) {

            try {

              const freshness =
                await service.checkRepeatedAnalysisFreshness(
                  subjectId,
                  saved.sources
                );

              if (isCurrent()) {
                setFreshnessKnown(true);

                setFreshnessReasons(
                  freshness.reasons
                );
              }

            } catch {

              if (isCurrent()) {
                setFreshnessKnown(false);
              }
            }
          }

        } catch (error) {

          if (isCurrent()) {
            setError(
              getErrorMessage(error)
            );
          }

        } finally {

          if (isCurrent()) {
            setLoading(false);
          }
        }
      });

    return () => {
      mountedRef.current = false;

      scopeRef.current++;

      unsubscribe();

      operationRef.current?.abort();

      operationRef.current = null;

      freshnessRequestRef.current++;
    };

  }, [subjectId, reloadVersion]);

  // ======================================
  // RESET SUBJECT-SPECIFIC FILTERS
  // ======================================

  useEffect(() => {

    setSearch("");
    setTypeFilter("all");
    setPriorityFilter("all");
    setReviewFilter("all");
    setModuleFilter("all");
    setSortMode("priority");

    setExpandedGroups(new Set());

    setVisibleCount(20);

    setShowWarnings(false);

  }, [subjectId]);

  // ======================================
  // REFRESH SOURCE FRESHNESS
  // ======================================

  async function refreshFreshness() {

    if (
      !analysis ||
      analyzing ||
      checkingFreshness
    ) {
      return;
    }

    const scope = scopeRef.current;

    const requestId =
      ++freshnessRequestRef.current;

    const userId = auth.currentUser?.uid;

    const isCurrent = () =>
      mountedRef.current &&
      scopeRef.current === scope &&
      freshnessRequestRef.current === requestId &&
      auth.currentUser?.uid === userId;

    setCheckingFreshness(true);

    setError("");

    try {

      const service = await import(
        "../../services/repeatedQuestionPersistenceService"
      );

      const freshness =
        await service.checkRepeatedAnalysisFreshness(
          subjectId,
          analysis.sources
        );

      if (!isCurrent()) {
        return;
      }

      setFreshnessKnown(true);

      setFreshnessReasons(
        freshness.reasons
      );

    } catch (error) {

      if (isCurrent()) {

        setFreshnessKnown(false);

        setError(
          getErrorMessage(error)
        );
      }

    } finally {

      if (isCurrent()) {
        setCheckingFreshness(false);
      }
    }
  }

  // ======================================
  // RUN NEW ANALYSIS
  // ======================================

  async function startAnalysis() {

    if (
      loading ||
      analyzing ||
      checkingFreshness ||
      operationRef.current
    ) {
      return;
    }

    if (
      mode === "ai" &&
      !consent
    ) {

      setError(
        "Please provide consent before using AI verification."
      );

      return;
    }

    const userId =
      auth.currentUser?.uid;

    if (!userId) {

      setError(
        "Please sign in before starting analysis."
      );

      return;
    }

    const controller =
      new AbortController();

    const scope =
      scopeRef.current;

    operationRef.current =
      controller;

    const isCurrent = () =>
      mountedRef.current &&
      scopeRef.current === scope &&
      operationRef.current === controller &&
      auth.currentUser?.uid === userId;

    setAnalyzing(true);

    setError("");
    setSuccessMessage("");

    setProgress({
      stage: "loading",
      percentage: 0,
      processedQuestions: 0,
      totalQuestions: 0,
      message: "Preparing repeated question analysis...",
    });

    try {

      const service = await import(
        "../../services/repeatedQuestionPersistenceService"
      );

      if (
        controller.signal.aborted ||
        !isCurrent()
      ) {
        return;
      }

      const result =
        await service.analyzeAndSaveRepeatedQuestions(
          subjectId,
          {
            consentToAI:
              mode === "ai" && consent,

            enableSemanticVerification:
              mode === "ai",

            maxVerificationPairs:
              mode === "ai"
                ? budget
                : 0,

            signal:
              controller.signal,

            onProgress: (value) => {

              if (isCurrent()) {
                setProgress(value);
              }
            },
          }
        );

      if (!isCurrent()) {
        return;
      }

      setAnalysis(result);

      setFreshnessKnown(true);

      setFreshnessReasons([]);

      setExpandedGroups(new Set());

      setVisibleCount(20);

      setModuleFilter("all");

      setSuccessMessage(
        "Repeated question analysis saved successfully."
      );

    } catch (error) {

      if (!isCurrent()) {
        return;
      }

      if (controller.signal.aborted) {

        setSuccessMessage(
          "Analysis cancelled. Previously saved results were preserved."
        );

      } else {

        setError(
          getErrorMessage(error)
        );
      }

    } finally {

      if (isCurrent()) {

        operationRef.current = null;

        setAnalyzing(false);

        setProgress(null);

        setConsent(false);
      }
    }
  }

  // ======================================
  // CANCEL ANALYSIS
  // ======================================

  function cancelAnalysis() {

    operationRef.current?.abort();

    setProgress((previous) => {

      if (!previous) {
        return previous;
      }

      return {
        ...previous,
        message: "Cancellation requested...",
      };
    });
  }

  // ======================================
  // GROUP EXPANSION
  // ======================================

  function toggleGroup(
    groupId: string
  ) {

    setExpandedGroups((previous) => {

      const next =
        new Set(previous);

      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }

      return next;
    });
  }

  // ======================================
  // AVAILABLE MODULES
  // ======================================

  const availableModules = useMemo(() => {

    const modules =
      new Map<string, string>();

    for (const group of analysis?.groups ?? []) {

      if (group.moduleId) {

        modules.set(
          group.moduleId,
          group.moduleName || "Unnamed module"
        );
      }
    }

    return [...modules.entries()]
      .sort((first, second) =>
        first[1].localeCompare(second[1])
      );

  }, [analysis]);

  // ======================================
  // SEARCH AND FILTER
  // ======================================

  const filteredGroups = useMemo(() => {

    const query =
      search.trim().toLowerCase();

    const groups =
      (analysis?.groups ?? []).filter(
        (group) => {

          if (
            typeFilter !== "all" &&
            group.repetitionType !== typeFilter
          ) {
            return false;
          }

          if (
            priorityFilter !== "all" &&
            group.priority !== priorityFilter
          ) {
            return false;
          }

          if (
            reviewFilter === "confirmed" &&
            group.requiresReview
          ) {
            return false;
          }

          if (
            reviewFilter === "review" &&
            !group.requiresReview
          ) {
            return false;
          }

          if (
            moduleFilter === "unmapped" &&
            group.moduleId !== null
          ) {
            return false;
          }

          if (
            moduleFilter !== "all" &&
            moduleFilter !== "unmapped" &&
            group.moduleId !== moduleFilter
          ) {
            return false;
          }

          if (!query) {
            return true;
          }

          return (
            group.representativeQuestion
              .toLowerCase()
              .includes(query) ||

            group.moduleName
              ?.toLowerCase()
              .includes(query) ||

            group.topicName
              ?.toLowerCase()
              .includes(query) ||

            group.occurrences.some(
              (occurrence) =>
                occurrence.questionText
                  .toLowerCase()
                  .includes(query) ||

                occurrence.paperTitle
                  .toLowerCase()
                  .includes(query) ||

                String(occurrence.year)
                  .includes(query)
            )
          );
        }
      );

    const priorityValues = {
      high: 3,
      medium: 2,
      low: 1,
    };

    return [...groups].sort(
      (first, second) => {

        if (sortMode === "frequency") {

          return (
            second.uniquePaperCount -
            first.uniquePaperCount ||

            second.occurrenceCount -
            first.occurrenceCount
          );
        }

        if (sortMode === "marks") {

          return (
            (second.averageMarks ?? -1) -
            (first.averageMarks ?? -1)
          );
        }

        if (sortMode === "recent") {

          return (
            Math.max(
              0,
              ...second.examinationYears
            ) -

            Math.max(
              0,
              ...first.examinationYears
            )
          );
        }

        return (
          Number(first.requiresReview) -
          Number(second.requiresReview) ||

          priorityValues[second.priority] -
          priorityValues[first.priority] ||

          second.uniquePaperCount -
          first.uniquePaperCount
        );
      }
    );

  }, [
    analysis,
    search,
    typeFilter,
    priorityFilter,
    reviewFilter,
    moduleFilter,
    sortMode,
  ]);

  useEffect(() => {
    setVisibleCount(20);
  }, [
    search,
    typeFilter,
    priorityFilter,
    reviewFilter,
    moduleFilter,
    sortMode,
  ]);

  // ======================================
  // GROUP CARD
  // ======================================

  function renderGroup(
    group: RepeatedQuestionGroup
  ) {

    const expanded =
      expandedGroups.has(group.id);

    return (

      <article
        key={group.id}
        className="rq-question-card"
      >

        <div className="rq-group-header">

          <span
            className={
              `rq-priority rq-priority-${group.priority}`
            }
          >
            {group.priority.toUpperCase()} PRIORITY
          </span>

          <span className="rq-type">
            {getRepetitionLabel(
              group.repetitionType
            )}
          </span>

        </div>

        <h3>
          {group.representativeQuestion}
        </h3>

        {group.requiresReview && (

          <div className="rq-review-message">

            <AlertTriangle size={15} />

            Requires manual review

          </div>
        )}

        <div className="rq-question-meta">

          <span>
            {group.moduleName || "Unmapped module"}
          </span>

          {group.topicName && (
            <span>{group.topicName}</span>
          )}

        </div>

        <div className="rq-group-metrics">

          <div>
            <strong>
              {group.occurrenceCount}
            </strong>
            <small>Occurrences</small>
          </div>

          <div>
            <strong>
              {group.uniquePaperCount}
            </strong>
            <small>Uploaded papers</small>
          </div>

          <div>
            <strong>
              {formatMarks(group.averageMarks)}
            </strong>
            <small>Average marks</small>
          </div>

          <div>
            <strong>
              {group.highestMarks ?? "Unknown"}
            </strong>
            <small>Highest marks</small>
          </div>

        </div>

        <div className="rq-years">

          {group.examinationYears.map(
            (year) => (
              <span key={year}>
                {year}
              </span>
            )
          )}

        </div>

        <button
          type="button"
          className="rq-expand-button"
          aria-expanded={expanded}
          onClick={() => toggleGroup(group.id)}
        >

          {expanded
            ? "Hide occurrences"
            : "View occurrences"}

          {expanded
            ? <ChevronUp size={16} />
            : <ChevronDown size={16} />}

        </button>

        {expanded && (

          <div className="rq-occurrences">

            <p className="rq-explanation">

              {group.explanation}

            </p>

            {group.occurrences.map(
              (occurrence) => (

                <div
                  key={occurrence.id}
                  className="rq-occurrence"
                >

                  <div className="rq-occurrence-header">

                    <strong>
                      {occurrence.paperTitle}
                    </strong>

                    <span>
                      {occurrence.year}
                    </span>

                  </div>

                  <div className="rq-occurrence-meta">

                    Question {occurrence.questionNumber}

                    {" · "}

                    {occurrence.examinationType}

                    {" · "}

                    {occurrence.marks === null
                      ? "Marks unknown"
                      : `${occurrence.marks} marks`}

                    {occurrence.sourcePage !== null &&
                      ` · Page ${occurrence.sourcePage}`}

                  </div>

                  <p>
                    {occurrence.questionText}
                  </p>

                  {occurrence.isOptional && (

                    <small>
                      Optional question
                    </small>
                  )}

                </div>
              )
            )}

          </div>
        )}

      </article>
    );
  }

  // ======================================
  // LOADING STATE
  // ======================================

  if (loading) {

    return (

      <section className="rq-panel">

        <div className="rq-loading">

          <Loader2
            size={28}
            className="rq-spinner"
          />

          <p>
            Loading repeated question analysis...
          </p>

        </div>

      </section>
    );
  }

  // ======================================
  // DASHBOARD
  // ======================================

  return (

    <section className="rq-panel">

      <header className="rq-header">

        <div className="rq-header-icon">
          <Brain size={28} />
        </div>

        <div className="rq-header-text">

          <h2>
            Repeated Question Intelligence
          </h2>

          <p>
            Discover patterns. Prepare smarter.
          </p>

        </div>

      </header>

      {/* ERROR MESSAGE */}

      {error && (

        <div
          className="rq-alert rq-alert-error"
          role="alert"
        >

          <AlertTriangle size={18} />

          <span>{error}</span>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>

        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {successMessage && (

        <div
          className="rq-alert rq-alert-success"
          role="status"
        >

          <CheckCircle2 size={18} />

          <span>
            {successMessage}
          </span>

        </div>
      )}

      {/* ANALYSIS FRESHNESS */}

      {analysis && (

        <div className="rq-freshness">

          <div>

            <strong>

              {!freshnessKnown

                ? "Analysis freshness not verified"

                : freshnessReasons.length > 0

                  ? "Analysis update recommended"

                  : "Analysis up to date"}

            </strong>

            <p>
              Last analysed:{" "}
              {formatDate(analysis.analyzedAt)}
            </p>

            {freshnessReasons.length > 0 && (

              <ul>

                {freshnessReasons.map(
                  (reason) => (
                    <li key={reason}>
                      {reason}
                    </li>
                  )
                )}

              </ul>
            )}

          </div>

          <button
            type="button"
            className="rq-secondary-button"
            onClick={refreshFreshness}
            disabled={
              analyzing ||
              checkingFreshness
            }
          >

            <RefreshCw
              size={16}
              className={
                checkingFreshness
                  ? "rq-spinner"
                  : ""
              }
            />

            Check updates

          </button>

        </div>
      )}

      {/* ANALYSIS CONFIGURATION */}

      <div className="rq-config">

        <h3>
          {analysis
            ? "Run a new analysis"
            : "Start repeated question analysis"}
        </h3>

        <p>
          Analyse extracted questions from
          your previous examination papers.
        </p>

        <div className="rq-mode-options">

          <button
            type="button"
            disabled={analyzing}
            className={
              mode === "local"
                ? "rq-mode rq-mode-active"
                : "rq-mode"
            }
            onClick={() => setMode("local")}
            aria-pressed={mode === "local"}
          >

            <Repeat size={22} />

            <strong>Local analysis</strong>

            <small>
              Exact matching without AI quota.
            </small>

          </button>

          <button
            type="button"
            disabled={analyzing}
            className={
              mode === "ai"
                ? "rq-mode rq-mode-active"
                : "rq-mode"
            }
            onClick={() => setMode("ai")}
            aria-pressed={mode === "ai"}
          >

            <Brain size={22} />

            <strong>AI-enhanced analysis</strong>

            <small>
              Semantic and numerical patterns.
            </small>

          </button>

        </div>

        {mode === "ai" && (

          <div className="rq-ai-settings">

            <label>

              AI verification budget

              <select
                value={budget}
                disabled={analyzing}
                onChange={(event) =>
                  setBudget(
                    Number(event.target.value)
                  )
                }
              >

                <option value={50}>
                  Economy — 50 pairs
                </option>

                <option value={100}>
                  Standard — 100 pairs
                </option>

                <option value={200}>
                  Extended — 200 pairs
                </option>

              </select>

            </label>

            <label className="rq-consent">

              <input
                type="checkbox"
                checked={consent}
                disabled={analyzing}
                onChange={(event) =>
                  setConsent(event.target.checked)
                }
              />

              <span>
                I consent to sending selected
                examination question text to Google
                Gemini for semantic verification.
              </span>

            </label>

          </div>
        )}

        <div className="rq-actions">

          <button
            type="button"
            className="rq-primary-button"
            disabled={
              analyzing ||
              checkingFreshness ||
              (mode === "ai" && !consent)
            }
            onClick={startAnalysis}
          >

            {analyzing

              ? <Loader2
                  size={18}
                  className="rq-spinner"
                />

              : <Brain size={18} />}

            {analyzing
              ? "Analysing..."
              : "Analyze Repeated Questions"}

          </button>

          {analyzing && (

            <button
              type="button"
              className="rq-secondary-button"
              onClick={cancelAnalysis}
            >

              <X size={16} />

              Cancel

            </button>
          )}

          {!analyzing && (

            <button
              type="button"
              className="rq-secondary-button"
              disabled={checkingFreshness}
              onClick={() =>
                setReloadVersion(
                  (previous) => previous + 1
                )
              }
            >

              <RefreshCw size={16} />

              Reload saved results

            </button>
          )}

        </div>

      </div>

      {/* ANALYSIS PROGRESS */}

      {analyzing && progress && (

        <div
          className="rq-progress"
          role="status"
          aria-live="polite"
        >

          <div className="rq-progress-header">

            <span>
              {progress.message}
            </span>

            <strong>
              {progress.percentage}%
            </strong>

          </div>

          <div
            className="rq-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percentage}
          >

            <div
              className="rq-progress-fill"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(
                    100,
                    progress.percentage
                  )
                )}%`,
              }}
            />

          </div>

          <small>
            Stage: {progress.stage}
          </small>

        </div>
      )}

      {/* EMPTY STATE */}

      {!analysis && !analyzing && (

        <div className="rq-empty">

          <Layers size={42} />

          <h3>No saved analysis yet</h3>

          <p>
            Extract questions from your examination
            papers and start a repeated question
            analysis to discover historical patterns.
          </p>

        </div>
      )}

      {/* SAVED ANALYSIS RESULTS */}

      {analysis && (

        <>

          <div className="rq-statistics">

            <div className="rq-stat-card">
              <FileText size={21} />
              <strong>
                {analysis.statistics.totalPapers}
              </strong>
              <span>Papers analysed</span>
            </div>

            <div className="rq-stat-card">
              <Layers size={21} />
              <strong>
                {analysis.statistics.totalQuestions}
              </strong>
              <span>Total questions</span>
            </div>

            <div className="rq-stat-card">
              <Repeat size={21} />
              <strong>
                {analysis.statistics.totalRepeatedGroups}
              </strong>
              <span>Repeated groups</span>
            </div>

            <div className="rq-stat-card">
              <Brain size={21} />
              <strong>
                {analysis.statistics.repetitionRate}%
              </strong>
              <span>Repetition rate</span>
            </div>

            <div className="rq-stat-card">
              <CheckCircle2 size={21} />
              <strong>
                {analysis.statistics.exactGroups}
              </strong>
              <span>Exact groups</span>
            </div>

            <div className="rq-stat-card">
              <Brain size={21} />
              <strong>
                {analysis.statistics.semanticGroups}
              </strong>
              <span>Semantic groups</span>
            </div>

            <div className="rq-stat-card">
              <Repeat size={21} />
              <strong>
                {analysis.statistics.numericalPatternGroups}
              </strong>
              <span>Numerical patterns</span>
            </div>

            <div className="rq-stat-card">
              <AlertTriangle size={21} />
              <strong>
                {analysis.statistics.groupsRequiringReview}
              </strong>
              <span>Requires review</span>
            </div>

          </div>

          {/* MODULE CHART */}

          {analysis.moduleStatistics.length > 0 && (

            <div className="rq-chart">

              <h3>
                Repeated groups by module
              </h3>

              <ResponsiveContainer
                width="100%"
                height={280}
              >

                <BarChart
                  data={analysis.moduleStatistics}
                >

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--rq-border)"
                  />

                  <XAxis
                    dataKey="moduleName"
                    tick={{
                      fontSize: 11,
                      fill: "currentColor",
                    }}
                    tickFormatter={(value) =>
                      String(value).length > 18
                        ? `${String(value).slice(0, 18)}…`
                        : String(value)
                    }
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fontSize: 11,
                      fill: "currentColor",
                    }}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "var(--rq-card)",
                      color: "var(--rq-text)",
                      border: "1px solid var(--rq-border)",
                      borderRadius: "10px",
                    }}
                    labelStyle={{
                      color: "var(--rq-text)",
                    }}
                    itemStyle={{
                      color: "var(--rq-text)",
                    }}
                  />

                  <Bar
                    dataKey="repeatedQuestionGroups"
                    name="Repeated groups"
                    fill="#8b5cf6"
                    radius={[6, 6, 0, 0]}
                  />

                </BarChart>

              </ResponsiveContainer>

            </div>
          )}

          {/* ANALYSIS WARNINGS */}

          {analysis.warnings.length > 0 && (

            <div className="rq-warnings">

              <button
                type="button"
                aria-expanded={showWarnings}
                onClick={() =>
                  setShowWarnings(
                    (previous) => !previous
                  )
                }
              >

                <AlertTriangle size={18} />

                Analysis notes and limitations

                ({analysis.warnings.length})

                {showWarnings

                  ? <ChevronUp size={16} />

                  : <ChevronDown size={16} />}

              </button>

              {showWarnings && (

                <ul>

                  {analysis.warnings.map(
                    (warning, index) => (

                      <li key={index}>
                        {warning}
                      </li>
                    )
                  )}

                </ul>
              )}

            </div>
          )}

          {/* SEARCH AND FILTERS */}

          <div className="rq-filter-section">

            <h3>
              Repeated Examination Questions
            </h3>

            <div className="rq-search">

              <Search size={19} />

              <input
                type="search"
                aria-label="Search repeated questions"
                placeholder="Search questions, topics, papers..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />

            </div>

            <div className="rq-filters">

              <select
                aria-label="Repetition type"
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(
                    event.target.value as RepetitionFilter
                  )
                }
              >

                <option value="all">
                  All repetition types
                </option>

                <option value="exact">
                  Exact repetitions
                </option>

                <option value="semantic">
                  Semantic repetitions
                </option>

                <option value="numerical-pattern">
                  Numerical patterns
                </option>

              </select>

              <select
                aria-label="Question priority"
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(
                    event.target.value as PriorityFilter
                  )
                }
              >

                <option value="all">
                  All priorities
                </option>

                <option value="high">
                  High priority
                </option>

                <option value="medium">
                  Medium priority
                </option>

                <option value="low">
                  Low priority
                </option>

              </select>

              <select
                aria-label="Syllabus module"
                value={moduleFilter}
                onChange={(event) =>
                  setModuleFilter(event.target.value)
                }
              >

                <option value="all">
                  All modules
                </option>

                {availableModules.map(
                  ([id, name]) => (

                    <option
                      key={id}
                      value={id}
                    >
                      {name}
                    </option>
                  )
                )}

                <option value="unmapped">
                  Unmapped
                </option>

              </select>

              <select
                aria-label="Review status"
                value={reviewFilter}
                onChange={(event) =>
                  setReviewFilter(
                    event.target.value as ReviewFilter
                  )
                }
              >

                <option value="all">
                  All review statuses
                </option>

                <option value="confirmed">
                  No review flag
                </option>

                <option value="review">
                  Requires review
                </option>

              </select>

              <select
                aria-label="Sort questions"
                value={sortMode}
                onChange={(event) =>
                  setSortMode(
                    event.target.value as SortMode
                  )
                }
              >

                <option value="priority">
                  Sort by priority
                </option>

                <option value="frequency">
                  Sort by frequency
                </option>

                <option value="marks">
                  Sort by average marks
                </option>

                <option value="recent">
                  Sort by recent year
                </option>

              </select>

            </div>

            <p className="rq-result-count">

              Showing{" "}

              {Math.min(
                visibleCount,
                filteredGroups.length
              )}

              {" of "}

              {filteredGroups.length}

              {" matching groups"}

              {" · "}

              {analysis.groups.length}

              {" total groups"}

            </p>

          </div>

          {/* QUESTION GROUP CARDS */}

          <div className="rq-groups">

            {filteredGroups
              .slice(0, visibleCount)
              .map(renderGroup)}

          </div>

          {filteredGroups.length === 0 && (

            <div className="rq-empty">

              <Search size={32} />

              <h3>
                No matching repeated questions
              </h3>

              <p>
                Try changing your search or filters.
              </p>

            </div>
          )}

          {visibleCount < filteredGroups.length && (

            <button
              type="button"
              className="rq-secondary-button rq-load-more"
              onClick={() =>
                setVisibleCount(
                  (previous) => previous + 20
                )
              }
            >

              Load more questions

            </button>
          )}

          <p className="rq-disclaimer">

            Historical repetition is a study-priority
            indicator, not a guarantee of future
            examination questions. Review flagged
            groups before relying on them.

          </p>

        </>
      )}

    </section>
  );
}
