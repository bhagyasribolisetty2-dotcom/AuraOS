
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Sparkles,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  ScanText,
  Database,
  RefreshCw,
  XCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import { auth } from "../../services/firebase";

import {
  getQuestionPaper,
} from "../../services/questionPaperService";

import {
  analyzeAndSaveQuestionPaper,
  getSavedExtractionSummary,
  getExtractedQuestions,
} from "../../services/questionPaperPersistenceService";

import type {
  SavedExtractionSummary,
} from "../../services/questionPaperPersistenceService";

import type {
  QuestionPaperAnalysisProgress,
} from "../../services/questionPaperAnalysisService";

import type {
  QuestionPaper,
  ExtractedQuestion,
} from "../../types/questionPaper";

import AIAnalysisConsentModal from
  "./AIAnalysisConsentModal";

import "../../styles/questionPaperAnalysis.css";

// ========================================
// TYPES
// ========================================

interface QuestionPaperAnalysisPanelProps {

  paper: QuestionPaper;

  onPaperUpdated: (
    paper: QuestionPaper
  ) => void;

  onBusyChange: (
    busy: boolean
  ) => void;
}

const INITIAL_PROGRESS:
  QuestionPaperAnalysisProgress = {

    stage: "downloading",

    percentage: 0,

    currentPage: 0,

    totalPages: 0,

    currentBatch: 0,

    totalBatches: 0,

    extractedQuestions: 0,

    message: "Preparing AI analysis...",
  };

const ANALYSIS_STEPS = [

  {
    label: "Retrieve private PDF",
    percentage: 5,
    icon: FileText,
  },

  {
    label: "Inspect and prepare PDF pages",
    percentage: 28,
    icon: ScanText,
  },

  {
    label: "Extract questions with Gemini",
    percentage: 90,
    icon: Sparkles,
  },

  {
    label: "Validate and save questions",
    percentage: 100,
    icon: Database,
  },
];

// ========================================
// MAIN COMPONENT
// ========================================

export default function QuestionPaperAnalysisPanel({

  paper,

  onPaperUpdated,

  onBusyChange,

}: QuestionPaperAnalysisPanelProps) {

  const controllerRef =
    useRef<AbortController | null>(null);

  const runningRef = useRef(false);

  const mountedRef = useRef(true);

  const [showConsent, setShowConsent] =
    useState(false);

  const [running, setRunning] =
    useState(false);

  const [cancelling, setCancelling] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [progress, setProgress] =
    useState<QuestionPaperAnalysisProgress>(
      INITIAL_PROGRESS
    );

  const [summary, setSummary] =
    useState<SavedExtractionSummary | null>(
      null
    );

  const [questions, setQuestions] =
    useState<ExtractedQuestion[]>([]);

  const [showQuestions, setShowQuestions] =
    useState(false);

  const [showWarnings, setShowWarnings] =
    useState(false);

  const [reloadKey, setReloadKey] =
    useState(0);

  // ======================================
  // COMPONENT CLEANUP
  // ======================================

  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      controllerRef.current?.abort();
    };

  }, []);

  // ======================================
  // LOAD SAVED ANALYSIS
  // ======================================

  useEffect(() => {

    let cancelled = false;

    if (
      paper.analysisStatus !== "completed"
    ) {

      setSummary(null);

      setQuestions([]);

      return;
    }

    async function loadSavedResults() {

      try {

        setLoading(true);

        setError("");

        const [
          savedSummary,
          savedQuestions,
        ] = await Promise.all([

          getSavedExtractionSummary(
            paper.id
          ),

          getExtractedQuestions(
            paper.id
          ),
        ]);

        if (
          cancelled ||
          auth.currentUser?.uid !== paper.userId
        ) {
          return;
        }

        if (!savedSummary) {

          throw new Error(
            "Saved analysis information is missing."
          );
        }

        if (
          savedQuestions.length !==
          savedSummary.questionCount
        ) {

          throw new Error(
            "Saved question results are incomplete."
          );
        }

        setSummary(savedSummary);

        setQuestions(savedQuestions);

      } catch (err) {

        if (!cancelled) {

          setError(

            err instanceof Error

              ? err.message

              : "Unable to load saved analysis."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSavedResults();

    return () => {
      cancelled = true;
    };

  }, [
    paper.id,
    paper.userId,
    paper.analysisStatus,
    reloadKey,
  ]);

  // ======================================
  // REFRESH PAPER METADATA
  // ======================================

  async function refreshPaper() {

    const updated =
      await getQuestionPaper(paper.id);

    if (

      mountedRef.current &&

      auth.currentUser?.uid === paper.userId

    ) {

      onPaperUpdated(updated);
    }

    return updated;
  }

  // ======================================
  // START QUESTION PAPER ANALYSIS
  // ======================================

  async function startAnalysis() {

    if (runningRef.current) {
      return;
    }

    if (
      auth.currentUser?.uid !== paper.userId
    ) {

      setError("Your account has changed.");

      setShowConsent(false);

      return;
    }

    runningRef.current = true;

    setRunning(true);

    onBusyChange(true);

    setShowConsent(false);

    setCancelling(false);

    setError("");

    setSuccess("");

    setProgress(INITIAL_PROGRESS);

    const controller =
      new AbortController();

    controllerRef.current = controller;

    let saved = false;

    try {

      const result =
        await analyzeAndSaveQuestionPaper(

          paper.id,

          {

            consentToAI: true,

            signal: controller.signal,

            onProgress: (nextProgress) => {

              if (

                mountedRef.current &&

                auth.currentUser?.uid ===
                  paper.userId

              ) {

                setProgress(nextProgress);
              }
            },
          }
        );

      saved = true;

      if (
        !mountedRef.current ||
        auth.currentUser?.uid !== paper.userId
      ) {
        return;
      }

      await refreshPaper();

      if (!mountedRef.current) {
        return;
      }

      setSuccess(
        `${result.questions.length} questions ` +
        "extracted and saved successfully."
      );

      setShowQuestions(true);

      setReloadKey(
        (previous) => previous + 1
      );

    } catch (err) {

      if (

        !mountedRef.current ||

        auth.currentUser?.uid !== paper.userId

      ) {

        return;
      }

      if (saved) {

        setError(

          "Analysis was saved, but the page " +
          "could not refresh. Reload the page " +
          "to view your results."
        );

      } else if (controller.signal.aborted) {

        setError(
          "Question paper analysis was cancelled."
        );

      } else {

        setError(

          err instanceof Error

            ? err.message

            : "Question paper analysis failed."
        );
      }

      try {

        await refreshPaper();

      } catch {

        // Preserve the original error.
      }

    } finally {

      runningRef.current = false;

      controllerRef.current = null;

      if (mountedRef.current) {

        setRunning(false);

        setCancelling(false);

        onBusyChange(false);
      }
    }
  }

  // ======================================
  // CANCEL ANALYSIS
  // ======================================

  function cancelAnalysis() {

    setCancelling(true);

    controllerRef.current?.abort();
  }

  // ======================================
  // REFRESH SAVED RESULTS OR STATUS
  // ======================================

  async function handleRefresh() {

    try {

      setError("");

      await refreshPaper();

      setReloadKey(
        (previous) => previous + 1
      );

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : "Unable to refresh analysis."
      );
    }
  }

  const completed =
    paper.analysisStatus === "completed";

  const externallyRunning =

    !running &&

    (
      paper.analysisStatus === "extracting" ||
      paper.analysisStatus === "analyzing"
    );

  const storedPaper = paper as QuestionPaper & {

    analysisLock?: {

      runId: string;

      expiresAt: number;
    } | null;

    analysisError?: string | null;
  };

  const expiredSession =

    externallyRunning &&

    typeof storedPaper.analysisLock?.expiresAt
      === "number" &&

    storedPaper.analysisLock.expiresAt
      <= Date.now();

  return (

    <section className="qpa-panel">

      {/* HEADER */}

      <header className="qpa-panel-header">

        <div className="qpa-panel-icon">
          <Sparkles size={23} />
        </div>

        <div>

          <h2>Aura AI Intelligence</h2>

          <p>
            Intelligent Question Paper Analysis
          </p>

        </div>

      </header>

      {/* CONSENT MODAL */}

      {showConsent && (

        <AIAnalysisConsentModal

          fileName={paper.fileName}

          onClose={() =>
            setShowConsent(false)
          }

          onConfirm={() =>
            void startAnalysis()
          }

        />
      )}

      {/* ERROR MESSAGE */}

      {error && (

        <div
          className="qpa-error"
          role="alert"
        >

          <AlertCircle size={19} />

          <span>{error}</span>

        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (

        <div
          className="qpa-success"
          role="status"
        >

          <CheckCircle2 size={19} />

          <span>{success}</span>

        </div>
      )}

      {/* ANALYSIS PROGRESS */}

      {running && (

        <div className="qpa-progress-section">

          <div className="qpa-progress-heading">

            <div>

              <strong>
                {cancelling
                  ? "Cancelling analysis..."
                  : "Analyzing Question Paper"}
              </strong>

              <p>{progress.message}</p>

            </div>

            <span>
              {progress.percentage}%
            </span>

          </div>

          <progress

            className="qpa-progress-track"

            value={progress.percentage}

            max={100}

            aria-label="Question paper analysis progress"

          />

          <div className="qpa-stat-grid">

            <div className="qpa-stat">

              <FileText size={19} />

              <span>Current Page</span>

              <strong>

                {progress.currentPage}

                {" / "}

                {progress.totalPages || "—"}

              </strong>

            </div>

            <div className="qpa-stat">

              <Layers size={19} />

              <span>Current Batch</span>

              <strong>

                {progress.currentBatch}

                {" / "}

                {progress.totalBatches || "—"}

              </strong>

            </div>

            <div className="qpa-stat">

              <ScanText size={19} />

              <span>Questions Found</span>

              <strong>
                {progress.extractedQuestions}
              </strong>

            </div>

          </div>

          <div className="qpa-steps">

            {ANALYSIS_STEPS.map((step) => {

              const Icon = step.icon;

              const isDone =

                progress.percentage >=
                step.percentage;

              return (

                <div

                  key={step.label}

                  className={
                    `qpa-step ${
                      isDone ? "done" : ""
                    }`
                  }

                >

                  {isDone ? (

                    <CheckCircle2 size={19} />

                  ) : (

                    <Icon size={19} />
                  )}

                  <span>{step.label}</span>

                </div>
              );
            })}

          </div>

          <div className="qpa-processing-note">

            <LoaderCircle
              size={17}
              className="qpa-spinner"
            />

            <span>

              Keep this page open while
              the question paper is processed.

            </span>

          </div>

          <button

            type="button"

            className="qpa-cancel-analysis"

            disabled={
              cancelling ||
              progress.percentage >= 97
            }

            onClick={cancelAnalysis}

          >

            <XCircle size={17} />

            {cancelling

              ? "Cancelling..."

              : "Cancel Analysis"}

          </button>

        </div>
      )}

      {/* ANOTHER ACTIVE ANALYSIS */}

      {externallyRunning && !expiredSession && (

        <div className="qpa-empty-state">

          <LoaderCircle
            size={32}
            className="qpa-spinner"
          />

          <h3>Analysis Session Active</h3>

          <p>

            This paper may be processing in
            another browser tab. Refresh
            its status before starting again.

          </p>

          <button

            type="button"

            className="qpa-secondary-button"

            onClick={() =>
              void handleRefresh()
            }

          >

            <RefreshCw size={16} />

            Refresh Status

          </button>

        </div>
      )}

      {/* START OR RETRY ANALYSIS */}

      {!running &&
       !completed &&
       (!externallyRunning || expiredSession) && (

        <div className="qpa-empty-state">

          <div className="qpa-ai-icon">
            <Sparkles size={30} />
          </div>

          <h3>

            {expiredSession

              ? "Recover Analysis"

              : paper.analysisStatus === "failed"

                ? "Retry Question Analysis"

                : "Unlock Your Question Paper"}

          </h3>

          <p>

            Automatically extract examination
            questions, marks, question types
            and source page information.

          </p>

          {!error &&
           paper.analysisStatus === "failed" &&
           storedPaper.analysisError && (

            <div className="qpa-error">
              {storedPaper.analysisError}
            </div>
          )}

          {expiredSession && (

            <p className="qpa-recovery-note">

              The previous analysis session has
              expired. You can begin a new session.

            </p>
          )}

          <button

            type="button"

            className="qpa-primary-button"

            onClick={() => {

              setShowConsent(true);
            }}

          >

            <Sparkles size={18} />

            {paper.analysisStatus === "failed" ||
             expiredSession

              ? "Retry Analysis"

              : "Analyze with AI"}

          </button>

        </div>
      )}

      {/* LOAD SAVED RESULTS */}

      {!running && completed && loading && (

        <div className="qpa-empty-state">

          <LoaderCircle
            size={30}
            className="qpa-spinner"
          />

          <p>Loading saved analysis...</p>

        </div>
      )}

      {/* SAVED RESULT LOADING ERROR */}

      {!running &&
       completed &&
       !loading &&
       !summary && (

        <button

          type="button"

          className="qpa-secondary-button"

          onClick={() =>
            void handleRefresh()
          }

        >

          <RefreshCw size={17} />

          Reload Saved Results

        </button>
      )}

      {/* COMPLETED ANALYSIS */}

      {!running &&
       completed &&
       !loading &&
       summary && (

        <div className="qpa-results">

          <div className="qpa-completed-header">

            <CheckCircle2 size={25} />

            <div>

              <h3>Extraction Completed</h3>

              <p>
                Your questions have been saved.
              </p>

            </div>

          </div>

          <div className="qpa-stat-grid">

            <div className="qpa-stat">

              <FileText size={18} />

              <span>Questions</span>

              <strong>
                {summary.questionCount}
              </strong>

            </div>

            <div className="qpa-stat">

              <Layers size={18} />

              <span>Total Pages</span>

              <strong>
                {summary.totalPages}
              </strong>

            </div>

            <div className="qpa-stat">

              <ScanText size={18} />

              <span>Scanned Pages</span>

              <strong>
                {summary.scannedPages}
              </strong>

            </div>

          </div>

          <div className="qpa-document-info">

            <span>Document Type</span>

            <strong>
              {summary.documentType.toUpperCase()}
            </strong>

          </div>

          <div className="qpa-document-info">

            <span>Analyzed On</span>

            <strong>

              {new Date(
                summary.extractedAt
              ).toLocaleDateString()}

            </strong>

          </div>

          {/* EXTRACTION WARNINGS */}

          {summary.warnings.length > 0 && (

            <div className="qpa-warning-section">

              <button

                type="button"

                className="qpa-collapse-button"

                onClick={() =>
                  setShowWarnings(
                    (previous) => !previous
                  )
                }

              >

                <AlertCircle size={18} />

                <span>

                  Extraction Warnings

                  {" ("}

                  {summary.warnings.length}

                  {")"}

                </span>

                {showWarnings

                  ? <ChevronUp size={17} />

                  : <ChevronDown size={17} />}

              </button>

              {showWarnings && (

                <ul>

                  {summary.warnings.map(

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

          {/* EXTRACTED QUESTIONS */}

          <button

            type="button"

            className="qpa-collapse-button"

            onClick={() =>
              setShowQuestions(
                (previous) => !previous
              )
            }

          >

            <FileText size={18} />

            <span>

              Extracted Questions

              {" ("}

              {questions.length}

              {")"}

            </span>

            {showQuestions

              ? <ChevronUp size={17} />

              : <ChevronDown size={17} />}

          </button>

          {showQuestions && (

            <div className="qpa-question-list">

              {questions.map(

                (question) => (

                  <article

                    key={question.id}

                    className="qpa-question-card"

                  >

                    <div className="qpa-question-top">

                      <strong>

                        Question {question.questionNumber}

                      </strong>

                      <span className="qpa-marks">

                        {question.marks !== null

                          ? `${question.marks} marks`

                          : "Marks unavailable"}

                      </span>

                    </div>

                    <p className="qpa-question-text">

                      {question.questionText}

                    </p>

                    <div className="qpa-question-tags">

                      <span>

                        Page {question.sourcePage ?? "—"}

                      </span>

                      <span>

                        {question.questionType
                          .replace(/-/g, " ")}

                      </span>

                      {question.section && (

                        <span>
                          {question.section}
                        </span>
                      )}

                      {question.isOptional && (

                        <span>Optional</span>
                      )}

                    </div>

                  </article>
                )
              )}

            </div>
          )}

          <div className="qpa-review-note">

            <AlertCircle size={16} />

            Review extracted questions against
            the original examination paper.

          </div>

        </div>
      )}

    </section>
  );
}
