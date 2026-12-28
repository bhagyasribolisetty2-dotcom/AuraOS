
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Brain,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
  BookOpen,
  ChartBar,
  Search,
  XCircle,
  FileText,
  Pencil,
} from "lucide-react";

import { auth } from "../../services/firebase";

import {
  getQuestionPaper,
} from "../../services/questionPaperService";

import type {
  QuestionPaper,
} from "../../types/questionPaper";

import type {
  QuestionMappingProgress,
} from "../../services/questionMappingService";

import type {
  SavedMappingSummary,
  MappedQuestion,
} from "../../services/questionMappingPersistenceService";
import CorrectMappingModal from "./CorrectMappingModal";
import QuestionRemappingPanel from "./QuestionRemappingPanel";

import "../../styles/correctMapping.css";
import "../../styles/questionPaperAnalysis.css";

import "../../styles/questionMapping.css";

// ========================================
// TYPES
// ========================================

interface QuestionMappingPanelProps {

  paper: QuestionPaper;

  onPaperUpdated: (
    paper: QuestionPaper
  ) => void;

  onBusyChange: (
    busy: boolean
  ) => void;
}

const INITIAL_PROGRESS:
  QuestionMappingProgress = {

    stage: "loading",

    percentage: 0,

    currentBatch: 0,

    totalBatches: 0,

    processedQuestions: 0,

    totalQuestions: 0,

    message: "Preparing syllabus mapping...",
  };

// ========================================
// MAIN COMPONENT
// ========================================

export default function QuestionMappingPanel({

  paper,

  onPaperUpdated,

  onBusyChange,

}: QuestionMappingPanelProps) {

  const mountedRef = useRef(true);

  const runningRef = useRef(false);

  const controllerRef =
    useRef<AbortController | null>(null);

  const [running, setRunning] =
    useState(false);

  const [cancelling, setCancelling] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [showConsent, setShowConsent] =
    useState(false);

  const [consent, setConsent] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [progress, setProgress] =
    useState<QuestionMappingProgress>(
      INITIAL_PROGRESS
    );

  const [summary, setSummary] =
    useState<SavedMappingSummary | null>(
      null
    );

  const [questions, setQuestions] =
    useState<MappedQuestion[]>([]);

  const [search, setSearch] =
    useState("");

  const [moduleFilter, setModuleFilter] =
    useState("all");

  const [reviewOnly, setReviewOnly] =
    useState(false);

  const [showWarnings, setShowWarnings] =
    useState(false);

  const [reloadKey, setReloadKey] =
    useState(0);

  const [syllabusChanged, setSyllabusChanged] =
    useState(false);
    const [selectedQuestion, setSelectedQuestion] =
  useState<MappedQuestion | null>(null);

const [correctionBusy, setCorrectionBusy] =
  useState(false);
  const [remappingBusy, setRemappingBusy] =
  useState(false);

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
  // LOAD SAVED MAPPING RESULTS
  // ======================================

  useEffect(() => {

    let cancelled = false;

    if (
      paper.mappingStatus !== "completed"
    ) {

      setSummary(null);

      setQuestions([]);

      setLoading(false);

      return;
    }

    async function loadResults() {

      setLoading(true);

      setError("");

      setSyllabusChanged(false);

      try {

        const service = await import(
          "../../services/questionMappingPersistenceService"
        );

        const [

          savedSummary,

          savedQuestions,

        ] = await Promise.all([

          service.getSavedMappingSummary(
            paper.id
          ),

          service.getMappedQuestions(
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
            "Saved syllabus mapping could not be found."
          );
        }

        if (

          savedQuestions.length !==

          savedSummary.statistics.totalQuestions

        ) {

          throw new Error(
            "Saved mapping results are incomplete."
          );
        }

        setSummary(savedSummary);

        setQuestions(savedQuestions);

        // CHECK WHETHER THE SYLLABUS CHANGED

        try {

          const mappingService =
            await import(
              "../../services/questionMappingService"
            );

          const currentSyllabus =
            await mappingService.getMappingSyllabus(
              paper.subjectId
            );

          if (
            !cancelled &&
            auth.currentUser?.uid === paper.userId
          ) {

           setSyllabusChanged(
  !mappingService.areSyllabusesEqual(
    currentSyllabus,
    savedSummary.syllabus
  )
);
          }

        } catch (syllabusError) {

  console.error(
    "Syllabus verification failed:",
    syllabusError
  );

          if (
            !cancelled &&
            auth.currentUser?.uid === paper.userId
          ) {

            setSyllabusChanged(true);
          }
        }

      } catch (err) {

        if (!cancelled) {

          setError(

            err instanceof Error

              ? err.message

              : "Unable to load syllabus mappings."
          );
        }

      } finally {

        if (!cancelled) {

          setLoading(false);
        }
      }
    }

    void loadResults();

    return () => {

      cancelled = true;
    };

  }, [

    paper.id,

    paper.userId,

    paper.subjectId,

    paper.mappingStatus,
     paper.mappingRunId,

    reloadKey,
  ]);

  // ======================================
  // REFRESH PAPER INFORMATION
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

          : "Unable to refresh mapping results."
      );
    }
  }

  // ======================================
  // START SYLLABUS MAPPING
  // ======================================

  async function startMapping() {

    if (
      runningRef.current ||
      !consent
    ) {

      return;
    }

    if (
      auth.currentUser?.uid !== paper.userId
    ) {

      setError(
        "Your account has changed."
      );

      return;
    }

    runningRef.current = true;

    setRunning(true);

    onBusyChange(true);

    setShowConsent(false);

    setConsent(false);

    setCancelling(false);

    setError("");

    setSuccess("");

    setProgress(INITIAL_PROGRESS);

    const controller =
      new AbortController();

    controllerRef.current = controller;

    let saved = false;

    try {

      const service = await import(
        "../../services/questionMappingPersistenceService"
      );

      const result =
        await service.mapAndSaveQuestionPaper(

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

      setSummary(result);

      await refreshPaper();

      if (
        !mountedRef.current ||
        auth.currentUser?.uid !== paper.userId
      ) {

        return;
      }

      setSuccess(

        `${result.statistics.mappedQuestions} ` +

        "questions mapped to your syllabus successfully."
      );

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
          "Mapping results were saved, but the page " +
          "could not refresh. Reload the page to view them."
        );

      } else if (controller.signal.aborted) {

        setError(
          "Syllabus mapping was cancelled."
        );

      } else {

        setError(

          err instanceof Error

            ? err.message

            : "Unable to map questions."
        );
      }

      try {

        await refreshPaper();

      } catch {

        // Preserve original error.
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
  // CANCEL MAPPING
  // ======================================

  function cancelMapping() {

    setCancelling(true);

    controllerRef.current?.abort();
  }

  // ======================================
  // DERIVED STATUS
  // ======================================

  const completed =
    paper.mappingStatus === "completed";

  const externallyRunning =

    !running &&

    paper.mappingStatus === "mapping";

  const expiredSession =

    externallyRunning &&

    typeof paper.mappingLock?.expiresAt
      === "number" &&

    paper.mappingLock.expiresAt
      <= Date.now();

  // ======================================
  // SEARCH AND FILTER QUESTIONS
  // ======================================

  const searchTerm =
    search.trim().toLowerCase();

  const filteredQuestions =
    questions.filter((question) => {

      const matchesSearch =

        !searchTerm ||

        [

          question.questionText,

          question.questionNumber,

          question.moduleName ?? "",

          question.topicName ?? "",

        ].some(

          (value) =>
            value.toLowerCase().includes(
              searchTerm
            )
        );

      const matchesModule =

        moduleFilter === "all" ||

        (
          moduleFilter === "unmapped"

            ? question.moduleId === null

            : question.moduleId === moduleFilter
        );

      const matchesReview =

        !reviewOnly ||

        question.requiresReview === true;

      return (

        matchesSearch &&

        matchesModule &&

        matchesReview
      );
    });

  const maxMarks = Math.max(

    1,

    ...(summary?.moduleDistribution.map(

      (module) =>
        module.totalMarks

    ) ?? [])
  );

  // ONLY SHOW MAPPING AFTER EXTRACTION

  if (
    paper.analysisStatus !== "completed"
  ) {

    return null;
  }

  return (

    <section className="qpa-panel qmp-panel">
        {selectedQuestion && summary && (

  <CorrectMappingModal

    key={selectedQuestion.id}

    paperId={paper.id}

    userId={paper.userId}

    question={selectedQuestion}

    syllabus={summary.syllabus}

    onClose={() =>
      setSelectedQuestion(null)
    }

    onBusyChange={(busy) => {

      setCorrectionBusy(busy);

      onBusyChange(busy);
    }}

    onSaved={() => {

      setSelectedQuestion(null);

      setSuccess(
        "Mapping correction saved and analytics updated."
      );

      setReloadKey(
        (previous) => previous + 1
      );

      void refreshPaper().catch(() => {

        setError(
          "Correction saved. Refresh the page to update paper metadata."
        );
      });
    }}

  />
)}

      {/* HEADER */}

      <header className="qpa-panel-header">

        <div className="qpa-panel-icon">

          <Brain size={25} />

        </div>

        <div>

          <h2>
            Intelligent Syllabus Mapping
          </h2>

          <p>
            {paper.subjectName}
          </p>

        </div>

      </header>

      {/* ERROR */}

      {error && (

        <div
          className="qpa-error"
          role="alert"
        >

          <AlertCircle size={19} />

          <span>{error}</span>

        </div>
      )}

      {/* SUCCESS */}

      {success && (

        <div
          className="qpa-success"
          role="status"
        >

          <CheckCircle2 size={19} />

          <span>{success}</span>

        </div>
      )}

      {/* INITIAL STATE */}

      {!running &&
       !completed &&
       !showConsent &&
       (!externallyRunning || expiredSession) && (

        <div className="qpa-empty-state">

          <div className="qpa-ai-icon">

            <Brain size={32} />

          </div>

          <h3>

            {expiredSession

              ? "Recover Syllabus Mapping"

              : paper.mappingStatus === "failed"

                ? "Retry Syllabus Mapping"

                : "Connect Questions to Your Syllabus"}

          </h3>

          <p>

            Identify the academic modules and
            topics tested in your examination
            questions using Aura AI.

          </p>

          {!error &&
           paper.mappingStatus === "failed" &&
           paper.mappingError && (

            <div className="qpa-error">

              {paper.mappingError}

            </div>
          )}

          <button

            type="button"

            className="qpa-primary-button"

            onClick={() => {

              setConsent(false);

              setShowConsent(true);
            }}

          >

            <Sparkles size={18} />

            {expiredSession ||
             paper.mappingStatus === "failed"

              ? "Retry Mapping"

              : "Map to Syllabus"}

          </button>

        </div>
      )}

      {/* AI CONSENT */}

      {showConsent && !running && (

        <div className="qmp-consent">

          <h3>

            <Sparkles size={20} />

            Start AI Syllabus Mapping

          </h3>

          <p>

            AuraOS will send your extracted
            examination questions and syllabus
            module and topic titles to Google
            Gemini for classification.

          </p>

          <div className="qpa-notice">

            <AlertCircle size={19} />

            <span>

              Personal notes and topic completion
              records are excluded. Mapping may
              contain inaccuracies and uses
              Gemini API quota. Avoid processing
              confidential academic material.

            </span>

          </div>

          <label className="qpa-consent-checkbox">

            <input

              type="checkbox"

              checked={consent}

              onChange={(event) =>

                setConsent(event.target.checked)
              }

            />

            <span>

              I agree to send the examination
              questions and syllabus titles
              to Gemini for mapping.

            </span>

          </label>

          <div className="qpa-consent-footer">

            <button

              type="button"

              className="qpa-secondary-button"

              onClick={() => {

                setShowConsent(false);

                setConsent(false);
              }}

            >

              Cancel

            </button>

            <button

              type="button"

              className="qpa-primary-button"

              disabled={!consent}

              onClick={() =>

                void startMapping()
              }

            >

              <Sparkles size={17} />

              Start Mapping

            </button>

          </div>

        </div>
      )}

      {/* LIVE MAPPING PROGRESS */}

      {running && (

        <div className="qmp-progress">

          <div className="qpa-progress-heading">

            <div>

              <strong>

                {cancelling

                  ? "Cancelling mapping..."

                  : "Mapping Examination Questions"}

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

            aria-label="Syllabus mapping progress"

          />

          <div className="qpa-stat-grid">

            <div className="qpa-stat">

              <FileText size={19} />

              <span>Questions Processed</span>

              <strong>

                {progress.processedQuestions}

                {" / "}

                {progress.totalQuestions || "—"}

              </strong>

            </div>

            <div className="qpa-stat">

              <Brain size={19} />

              <span>Current Batch</span>

              <strong>

                {progress.currentBatch || "—"}

                {" / "}

                {progress.totalBatches || "—"}

              </strong>

            </div>

          </div>

          <div className="qpa-processing-note">

            <LoaderCircle

              size={18}

              className="qpa-spinner"

            />

            Keep this page open while
            AI mapping is running.

          </div>

          <button

            type="button"

            className="qpa-cancel-analysis"

            disabled={

              cancelling ||

              progress.percentage >= 97
            }

            onClick={cancelMapping}

          >

            <XCircle size={17} />

            {cancelling

              ? "Cancelling..."

              : "Cancel Mapping"}

          </button>

        </div>
      )}

      {/* ACTIVE SESSION */}

      {externallyRunning &&
       !expiredSession && (

        <div className="qpa-empty-state">

          <LoaderCircle

            size={32}

            className="qpa-spinner"

          />

          <h3>
            Mapping Session Active
          </h3>

          <p>

            Mapping may be running in another
            browser tab. Refresh the status
            before trying again.

          </p>

          <button

            type="button"

            className="qpa-secondary-button"

            onClick={() =>

              void handleRefresh()
            }

          >

            <RefreshCw size={17} />

            Refresh Status

          </button>

        </div>
      )}

      {/* LOADING SAVED RESULTS */}

      {completed &&
       !running &&
       loading && (

        <div className="qpa-empty-state">

          <LoaderCircle

            size={30}

            className="qpa-spinner"

          />

          <p>
            Loading saved syllabus mapping...
          </p>

        </div>
      )}

      {/* RELOAD RESULTS */}

      {completed &&
       !running &&
       !loading &&
       (!summary || error) && (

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

      {/* MAPPING DASHBOARD */}

      {completed &&
       !running &&
       
       summary && (

        <div className="qmp-dashboard">

          <div className="qpa-completed-header">

            <CheckCircle2 size={25} />

            <div>

              <h3>

                Syllabus Mapping Completed

              </h3>

              <p>

                Your mapping results are
                saved to Firestore.

              </p>

            </div>

          </div>

          {/* OUTDATED SYLLABUS NOTICE */}

          {syllabusChanged && (

            <div className="qpa-notice">

              <AlertCircle size={19} />

              <span>

                The current syllabus differs
                from the saved mapping or
                could not be verified. These
                results use the original
                syllabus snapshot.

              </span>

            </div>
          )}

         
<QuestionRemappingPanel
  key={`remap:${paper.userId}:${paper.id}`}
  paper={paper}
  syllabusChanged={syllabusChanged}
  disabled={
    running ||
    correctionBusy ||
    selectedQuestion !== null ||
    loading
  }
  onPaperUpdated={onPaperUpdated}
  onBusyChange={(busy) => {
    setRemappingBusy(busy);
    onBusyChange(busy);
  }}
  onRemapped={() => {
    setReloadKey(
      (previous) => previous + 1
    );
  }}
/>

{/* STATISTIC CARDS */}

<div className="qmp-stat-grid">


            {[

              {

                label: "Total Questions",

                value:
                  summary.statistics.totalQuestions,
              },

              {

                label: "Mapped Questions",

                value:
                  summary.statistics.mappedQuestions,
              },

              {

                label: "Unmapped Questions",

                value:
                  summary.statistics.unmappedQuestions,
              },

              {

                label: "Requires Review",

                value:
                  summary.statistics.requiresReview,
              },

              {

                label: "Covered Topics",

                value:

                  `${summary.statistics.coveredTopics}` +

                  ` / ${summary.statistics.totalSyllabusTopics}`,
              },

              {

                label: "Known Marks",

                value:
                  summary.statistics.totalKnownMarks,
              },

            ].map((item) => (

              <div

                key={item.label}

                className="qpa-stat"

              >

                <span>{item.label}</span>

                <strong>{item.value}</strong>

              </div>
            ))}

          </div>

          {/* COVERAGE */}

          <div className="qmp-coverage">

            <div className="qmp-coverage-heading">

              <span>
                Question Mapping Coverage
              </span>

              <strong>

                {summary.statistics.mappingCoverage}%

              </strong>

            </div>

            <progress

              className="qpa-progress-track"

              max={100}

              value={
                summary.statistics.mappingCoverage
              }

              aria-label="Question mapping coverage"

            />

            <p>

              Percentage of extracted questions
              matched to syllabus modules.

            </p>

            <div className="qmp-coverage-heading">

              <span>

                Syllabus Topic Coverage

              </span>

              <strong>

                {summary.statistics.syllabusCoverage}%

              </strong>

            </div>

            <progress

              className="qpa-progress-track qmp-green-progress"

              max={100}

              value={
                summary.statistics.syllabusCoverage
              }

              aria-label="Syllabus topic coverage"

            />

            <p>

              Percentage of syllabus topics
              appearing in these questions.

            </p>

          </div>

          {/* MODULE MARKS DISTRIBUTION */}

          <div className="qmp-section">

            <h3>

              <ChartBar size={20} />

              Module-wise Marks Distribution

            </h3>

            {summary.moduleDistribution.map(

              (module) => (

                <div

                  className="qmp-module-row"

                  key={module.moduleId ?? "unmapped"}

                >

                  <div className="qmp-module-heading">

                    <strong>

                      {module.moduleName}

                    </strong>

                    <span>

                      {module.totalMarks} marks

                    </span>

                  </div>

                  <progress

                    className="qpa-progress-track"

                    value={module.totalMarks}

                    max={maxMarks}

                    aria-label={
                      `${module.moduleName} known marks`
                    }

                  />

                  <small>

                    {module.questionCount} questions

                  </small>

                </div>
              )
            )}

            <p className="qmp-muted">

              Marks represent the sum of known
              extracted question marks, including
              optional questions and multiple
              examinations where applicable.

              {" "}

              {summary.statistics.questionsWithoutMarks}

              {" question(s) have unknown marks."}

            </p>

          </div>

          {/* WARNINGS */}

          {summary.warnings.length > 0 && (

            <div className="qmp-section">

              <button

                type="button"

                className="qpa-collapse-button"

                onClick={() =>

                  setShowWarnings(
                    (previous) => !previous
                  )
                }

                aria-expanded={showWarnings}

              >

                <AlertCircle size={18} />

                <span>

                  Mapping Warnings

                  {" ("}

                  {summary.warnings.length}

                  {")"}

                </span>

                {showWarnings ? "Hide" : "Show"}

              </button>

              {showWarnings && (

                <ul className="qmp-warning-list">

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

          {/* QUESTION FILTERS */}

          <div className="qmp-section">

            <h3>

              <BookOpen size={20} />

              Mapped Examination Questions

            </h3>

            <div className="qmp-filters">

              <label className="qmp-search">

                <Search size={18} />

                <input

                  value={search}

                  onChange={(event) =>

                    setSearch(event.target.value)
                  }

                  placeholder="Search questions or topics..."

                  aria-label="Search mapped questions"

                />

              </label>

              <select

                value={moduleFilter}

                onChange={(event) =>

                  setModuleFilter(event.target.value)
                }

                aria-label="Filter questions by module"

              >

                <option value="all">

                  All Modules

                </option>

                <option value="unmapped">

                  Unmapped Questions

                </option>

                {summary.syllabus.modules.map(

                  (module) => (

                    <option

                      key={module.id}

                      value={module.id}

                    >

                      {module.name}

                    </option>
                  )
                )}

              </select>

            </div>

            <label className="qmp-review-filter">

              <input

                type="checkbox"

                checked={reviewOnly}

                onChange={(event) =>

                  setReviewOnly(
                    event.target.checked
                  )
                }

              />

              Show only questions requiring review

            </label>

            <p className="qmp-muted">

              Showing {filteredQuestions.length}

              {" of "}

              {questions.length} questions

            </p>

            {/* QUESTION CARDS */}

            <div className="qpa-question-list">

              {filteredQuestions.map(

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

                      {question.isOptional && (

                        <span>Optional</span>

                      )}

                    </div>

                    <div className="qmp-mapping-info">

                      <div>

                        <small>Mapped Module</small>

                        <strong>

                          {question.moduleName ??

                            "Unmapped"}

                        </strong>

                      </div>

                      <div>

                        <small>Mapped Topic</small>

                        <strong>

                          {question.topicName ??

                            "No topic assigned"}

                        </strong>

                      </div>

                      <div>

                       <small>
  {question.mappingSource === "manual"
    ? "Verification Status"
    : "AI Confidence"}
</small>
                        <strong

                          className={

                            `qmp-confidence ${

                              question.mappingConfidence ??

                              "unmapped"

                            }`
                          }

                        >

                          {question.mappingSource === "manual"

  ? question.requiresReview

    ? "Needs Review"

    : "Manually Verified"

  : question.mappingConfidence ??
    "unmapped"}

                        </strong>

                      </div>

                      {question.mappingExplanation && (

                        <p>

                          {question.mappingExplanation}

                        </p>
                      )}

                      {question.requiresReview && (

                        <div className="qmp-review-note">
                            

                          <AlertCircle size={16} />

                          Manual review recommended

                        </div>
                      )}
                      

                    </div>
                    
<div className="qcm-question-actions">

  <button

    type="button"

    className="qcm-edit-button"
   

    disabled={
  correctionBusy ||
  running ||
  loading ||
  remappingBusy ||
  syllabusChanged ||
  (
    paper.remappingStatus === "remapping" &&
    (paper.remappingLock?.expiresAt ?? 0) >
      Date.now()
  )
}

    onClick={() => {

      setSuccess("");

      setSelectedQuestion(question);
    }}

  >

    <Pencil size={15} />

    Correct Mapping

  </button>

  {question.mappingSource === "manual" &&
   !question.requiresReview && (

    <span className="qcm-manual-status">

      <CheckCircle2 size={16} />

      Manually Verified

    </span>
  )}

  {question.mappingSource === "manual" &&
   question.requiresReview && (

    <span className="qmp-muted">

      Manually Assigned

    </span>
  )}

</div>

                    

                  </article>
                )
              )}

            </div>

            {filteredQuestions.length === 0 && (

              <div className="qpa-empty-state">

                <Search size={28} />

                <p>

                  No questions match your filters.

                </p>

              </div>
            )}

          </div>

          <div className="qpa-review-note">

            <AlertCircle size={16} />

            AI mapping confidence does not
            guarantee academic accuracy.
            Review important mappings against
            your syllabus.

          </div>

        </div>
      )}

    </section>
  );
}
