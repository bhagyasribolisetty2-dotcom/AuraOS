
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  RefreshCw,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  XCircle,
} from "lucide-react";

import { auth } from "../../services/firebase";

import {
  getQuestionPaper,
} from "../../services/questionPaperService";

import type {
  QuestionPaper,
} from "../../types/questionPaper";

import type {
  RemappingPlan,
} from "../../services/questionRemappingService";

import type {
  QuestionMappingProgress,
} from "../../services/questionMappingService";

import "../../styles/questionPaperAnalysis.css";
import "../../styles/questionRemapping.css";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface QuestionRemappingPanelProps {
  paper: QuestionPaper;
  syllabusChanged: boolean;
  disabled: boolean;

  onPaperUpdated: (
    paper: QuestionPaper
  ) => void;

  onBusyChange: (
    busy: boolean
  ) => void;

  onRemapped: () => void;
}

// ========================================
// INITIAL PROGRESS
// ========================================

const INITIAL_PROGRESS:
  QuestionMappingProgress = {
    stage: "loading",
    percentage: 0,
    currentBatch: 0,
    totalBatches: 0,
    processedQuestions: 0,
    totalQuestions: 0,
    message: "Preparing syllabus remapping...",
  };

// ========================================
// MAIN COMPONENT
// ========================================

export default function QuestionRemappingPanel({
  paper,
  syllabusChanged,
  disabled,
  onPaperUpdated,
  onBusyChange,
  onRemapped,
}: QuestionRemappingPanelProps) {

  const mountedRef = useRef(true);

  const busyRef = useRef(false);

  const controllerRef =
    useRef<AbortController | null>(null);

  const [plan, setPlan] =
    useState<RemappingPlan | null>(null);

  const [preparing, setPreparing] =
    useState(false);

  const [running, setRunning] =
    useState(false);

  const [cancelling, setCancelling] =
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

  // ======================================
  // COMPONENT CLEANUP
  // ======================================

  useEffect(() => {
  mountedRef.current = true;

  console.log("[Remapping] Component mounted");

  return () => {
    console.warn(
      "[Remapping] Component unmounted",
      {
        activeController: !!controllerRef.current,
        busy: busyRef.current,
      }
    );

    mountedRef.current = false;

    controllerRef.current?.abort(
      new DOMException(
        "Remapping component unmounted",
        "AbortError"
      )
    );
  };
}, []);

  // ======================================
  // ACCOUNT VERIFICATION
  // ======================================

  function isCurrentAccount() {

    return (
      mountedRef.current &&
      auth.currentUser?.uid === paper.userId
    );
  }

  // ======================================
  // REFRESH PAPER METADATA
  // ======================================

  async function refreshPaper() {

    const updated =
      await getQuestionPaper(paper.id);

    if (isCurrentAccount()) {

      onPaperUpdated(updated);
    }

    return updated;
  }

  // ======================================
  // PREPARE REMAPPING PREVIEW
  // ======================================

  async function preparePreview() {

    if (
      busyRef.current ||
      disabled
    ) {
      return;
    }

    if (!isCurrentAccount()) {

      setError("Your account has changed.");

      return;
    }

    busyRef.current = true;

    setPreparing(true);
    setConsent(false);
    setError("");
    setSuccess("");
    setPlan(null);

    const controller =
      new AbortController();

    controllerRef.current = controller;

    try {

      const service = await import(
        "../../services/questionRemappingService"
      );

      const result =
        await service.prepareRemappingPlan(
          paper.id,
          controller.signal
        );

      if (
        isCurrentAccount() &&
        !controller.signal.aborted
      ) {

        setPlan(result);
      }

    } catch (err) {

      if (
        isCurrentAccount() &&
        !controller.signal.aborted
      ) {

        setError(
          err instanceof Error

            ? err.message

            : "Unable to prepare remapping."
        );
      }

    } finally {

      busyRef.current = false;

      controllerRef.current = null;

      if (isCurrentAccount()) {

        setPreparing(false);
      }
    }
  }

  // ======================================
  // CLOSE PREVIEW
  // ======================================

  function closePreview() {

    if (busyRef.current) {
      return;
    }

    setPlan(null);

    setConsent(false);
  }

  // ======================================
  // START REMAPPING
  // ======================================

  async function startRemapping() {

    if (
      !plan ||
      !consent ||
      disabled ||
      busyRef.current
    ) {
      return;
    }

    if (!isCurrentAccount()) {

      setError("Your account has changed.");

      return;
    }

    busyRef.current = true;

    setRunning(true);

    onBusyChange(true);

    setError("");
    setSuccess("");
    setCancelling(false);

    setProgress(INITIAL_PROGRESS);

    const controller =
      new AbortController();

    controllerRef.current = controller;

    let saved = false;

    try {

      const service = await import(
        "../../services/questionRemappingService"
      );

      // VERIFY THAT THE PREVIEW IS STILL CURRENT

      const latestPlan =
        await service.prepareRemappingPlan(
          paper.id,
          controller.signal
        );

      const mappingService = await import(
        "../../services/questionMappingService"
      );

      if (
        latestPlan.previousMappingRunId !==
          plan.previousMappingRunId ||

        latestPlan.extractionRunId !==
          plan.extractionRunId ||

        !mappingService.areSyllabusesEqual(
          latestPlan.currentSyllabus,
          plan.currentSyllabus
        ) ||

        JSON.stringify(
          latestPlan.originalQuestions.map(
            (question) => [
              question.id,
              question.questionText,
              question.moduleId,
              question.topicId,
              question.mappingSource,
              question.requiresReview,
              question.mappedAt,
            ]
          )
        ) !==

        JSON.stringify(
          plan.originalQuestions.map(
            (question) => [
              question.id,
              question.questionText,
              question.moduleId,
              question.topicId,
              question.mappingSource,
              question.requiresReview,
              question.mappedAt,
            ]
          )
        )
      ) {

        if (isCurrentAccount()) {

          setPlan(latestPlan);

          setConsent(false);
        }

        throw new Error(
          "The syllabus or mappings changed. " +
          "Review the updated preview before continuing."
        );
      }

      if (controller.signal.aborted) {

        throw new DOMException(
          "Remapping cancelled.",
          "AbortError"
        );
      }

      setPlan(null);

      setConsent(false);

      // RUN REMAPPING AND SAVE RESULTS

      await service.remapAndSaveQuestionPaper(
        paper.id,
        {
          consentToAI: true,

          signal: controller.signal,

          onProgress: (nextProgress) => {

            if (isCurrentAccount()) {

              setProgress(nextProgress);
            }
          },
        }
      );

      saved = true;

      if (!isCurrentAccount()) {
        return;
      }

      await refreshPaper();

      if (!isCurrentAccount()) {
        return;
      }

      setSuccess(
        "Syllabus remapping completed successfully. " +
        "Your examination analytics have been updated."
      );

      onRemapped();

    } catch (err) {

  console.error("[Remapping] Operation failed", {
    error: err,
    aborted: controller.signal.aborted,
    reason: controller.signal.reason,
    mounted: mountedRef.current,
  });

  if (!isCurrentAccount()) {
    return;
  }

      if (saved) {

        setError(
          "Remapping was saved successfully, " +
          "but the dashboard could not refresh. " +
          "Reload the page to view your updated results."
        );

        onRemapped();

      } else if (controller.signal.aborted) {

        setError(
          "Remapping was cancelled. " +
          "Refresh the status to confirm your saved results."
        );

      } else {

        setError(
          err instanceof Error

            ? err.message

            : "Unable to complete syllabus remapping."
        );
      }

      try {

        await refreshPaper();

      } catch {

        // Preserve the original error.
      }

    } finally {

      busyRef.current = false;

      controllerRef.current = null;

      if (isCurrentAccount()) {

        setRunning(false);

        setCancelling(false);

        onBusyChange(false);
      }
    }
  }

  // ======================================
  // CANCEL ACTIVE REMAPPING
  // ======================================

  function cancelRemapping() {

    if (progress.percentage >= 97) {
      return;
    }

    setCancelling(true);

    controllerRef.current?.abort();
  }

  // ======================================
  // REFRESH EXTERNAL SESSION
  // ======================================

  async function handleRefresh() {

    if (busyRef.current) {
      return;
    }

    try {

      setError("");

      await refreshPaper();

      if (isCurrentAccount()) {

        onRemapped();
      }

    } catch (err) {

      if (isCurrentAccount()) {

        setError(
          err instanceof Error

            ? err.message

            : "Unable to refresh remapping status."
        );
      }
    }
  }

  // ======================================
  // DERIVED SESSION STATUS
  // ======================================

  const activeExternalSession =
    !running &&
    paper.remappingStatus === "remapping" &&
    (
      paper.remappingLock?.expiresAt ?? 0
    ) > Date.now();

  const expiredSession =
    !running &&
    paper.remappingStatus === "remapping" &&
    !activeExternalSession;

  // SHOW ONLY AFTER INITIAL MAPPING

  if (
    paper.analysisStatus !== "completed" ||
    paper.mappingStatus !== "completed"
  ) {
    return null;
  }

  return (

    <section className="qrp-panel">

      {/* HEADER */}

      <div className="qrp-heading">

        <div className="qrp-icon">
          <RefreshCw size={23} />
        </div>

        <div>

          <h3>Controlled Syllabus Remapping</h3>

          <p>
            Update question mappings using your
            current academic syllabus.
          </p>

        </div>

      </div>

      {/* SYLLABUS CHANGE NOTICE */}

      {syllabusChanged && (

        <div className="qpa-notice">

          <AlertCircle size={19} />

          <span>

            Your saved syllabus could be outdated
            or could not be verified. Prepare a
            remapping preview to check the
            current syllabus.

          </span>

        </div>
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

      {/* EXTERNAL ACTIVE SESSION */}

      {activeExternalSession && (

        <div className="qrp-session">

          <LoaderCircle
            size={24}
            className="qpa-spinner"
          />

          <strong>
            Another remapping session is active.
          </strong>

          <p>
            Refresh the status before starting
            another session.
          </p>

          <button
            type="button"
            className="qpa-secondary-button"
            onClick={() => void handleRefresh()}
          >

            <RefreshCw size={16} />

            Refresh Status

          </button>

        </div>
      )}

      {/* EXPIRED SESSION */}

      {expiredSession && (

        <div className="qpa-notice">

          <AlertCircle size={18} />

          <span>

            The previous remapping session
            has expired. You can start a
            new session.

          </span>

        </div>
      )}

      {/* PREVIOUS FAILURE */}

      {!running &&
       !error &&
       paper.remappingStatus === "failed" &&
       paper.remappingError && (

        <div className="qpa-error">

          <AlertCircle size={18} />

          <span>{paper.remappingError}</span>

        </div>
      )}

      {/* START BUTTON */}

      {!running &&
       !plan &&
       !activeExternalSession && (

        <div className="qrp-start">

          <div className="qrp-safe-note">

            <ShieldCheck size={20} />

            <span>

              Valid manually verified mappings
              will be preserved. Your original
              PDF and extracted questions will
              remain unchanged.

            </span>

          </div>

          <button

            type="button"

            className="qpa-primary-button"

            disabled={preparing || disabled}

            onClick={() => void preparePreview()}

          >

            {preparing ? (

              <LoaderCircle
                size={18}
                className="qpa-spinner"
              />

            ) : (

              <RefreshCw size={18} />
            )}

            {preparing

              ? "Preparing Preview..."

              : "Remap to Syllabus"}

          </button>

        </div>
      )}

      {/* REMAPPING PREVIEW */}

      {plan && !running && (

        <div className="qrp-preview">

          <h3>Remapping Preview</h3>

          <p>

            Review the planned changes before
            sending questions to Gemini.

          </p>

          {!plan.syllabusChanged && (

            <div className="qrp-safe-note">

              <CheckCircle2 size={18} />

              <span>

                No syllabus changes were detected.
                You can still re-evaluate existing
                AI-generated mappings.

              </span>

            </div>
          )}

          <div className="qrp-stat-grid">

            <div className="qpa-stat">

              <span>Total Questions</span>

              <strong>
                {plan.statistics.totalQuestions}
              </strong>

            </div>

            <div className="qpa-stat">

              <span>Manual Mappings Preserved</span>

              <strong className="qrp-preserved">

                {plan.statistics.preservedQuestions}

              </strong>

            </div>

            <div className="qpa-stat">

              <span>Questions to Remap</span>

              <strong>

                {plan.statistics.questionsToRemap}

              </strong>

            </div>

            <div className="qpa-stat">

              <span>Manual Mappings to Review</span>

              <strong className="qrp-review">

                {plan.statistics.invalidatedManualMappings}

              </strong>

            </div>

            <div className="qpa-stat">

              <span>Minimum Gemini Batches</span>

              <strong>

                {Math.ceil(
                  plan.statistics.questionsToRemap / 15
                )}

              </strong>

            </div>

          </div>

          <p className="qrp-muted">

            The actual number of requests may
            increase because of request-size
            limits. This preview is recalculated
            before remapping starts.

          </p>

          <div className="qrp-safe-note">

            <ShieldCheck size={21} />

            <span>

              Previous mappings remain saved
              until the new results are
              successfully committed to Firestore.

            </span>

          </div>

          <div className="qpa-notice">

            <AlertCircle size={19} />

            <span>

              Required examination questions
              and syllabus titles will be sent
              to Google Gemini. AI mapping may
              contain mistakes and consumes
              API quota.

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

              I agree to send the required
              examination questions and syllabus
              information to Google Gemini.

            </span>

          </label>

          <div className="qpa-consent-footer">

            <button

              type="button"

              className="qpa-secondary-button"

              onClick={closePreview}

            >

              Cancel

            </button>

            <button

              type="button"

              className="qpa-primary-button"

              disabled={!consent || disabled}

              onClick={() => void startRemapping()}

            >

              <Sparkles size={18} />

              Start Remapping

            </button>

          </div>

        </div>
      )}

      {/* LIVE PROGRESS */}

      {running && (

        <div className="qrp-progress">

          <div className="qpa-progress-heading">

            <div>

              <strong>

                {cancelling

                  ? "Cancelling remapping..."

                  : "Updating Syllabus Mappings"}

              </strong>

              <p>{progress.message}</p>

            </div>

            <span>{progress.percentage}%</span>

          </div>

          <progress

            className="qpa-progress-track"

            value={progress.percentage}

            max={100}

            aria-label="Syllabus remapping progress"

          />

          <div className="qrp-stat-grid">

            <div className="qpa-stat">

              <span>Questions Processed</span>

              <strong>

                {progress.processedQuestions}

                {" / "}

                {progress.totalQuestions || "—"}

              </strong>

            </div>

            <div className="qpa-stat">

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

            Keep this page open while remapping.

          </div>

          <button

            type="button"

            className="qpa-cancel-analysis"

            disabled={
              cancelling ||
              progress.percentage >= 97
            }

            onClick={cancelRemapping}

          >

            <XCircle size={17} />

            {cancelling

              ? "Cancelling..."

              : "Cancel Remapping"}

          </button>

        </div>
      )}

      {/* LAST REMAPPING INFORMATION */}

      {paper.lastRemappedAt && (

        <div className="qrp-last-update">

          <CheckCircle2 size={15} />

          Last remapped:{" "}

          {new Date(
            paper.lastRemappedAt
          ).toLocaleString()}

        </div>
      )}

    </section>
  );
}
