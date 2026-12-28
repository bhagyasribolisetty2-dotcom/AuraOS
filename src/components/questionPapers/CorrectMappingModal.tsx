
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Pencil,
  X,
  Save,
  LoaderCircle,
  AlertCircle,
  BookOpen,
  Database,
} from "lucide-react";

import { auth } from "../../services/firebase";

import type {
  MappingSyllabus,
} from "../../services/questionMappingService";

import type {
  MappedQuestion,
} from "../../services/questionMappingPersistenceService";

import "../../styles/questionPaperAnalysis.css";

import "../../styles/correctMapping.css";

interface CorrectMappingModalProps {

  paperId: string;

  userId: string;

  question: MappedQuestion;

  syllabus: MappingSyllabus;

  onClose: () => void;

  onSaved: () => void;

  onBusyChange: (busy: boolean) => void;
}

export default function CorrectMappingModal({

  paperId,

  userId,

  question,

  syllabus,

  onClose,

  onSaved,

  onBusyChange,

}: CorrectMappingModalProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const savingRef = useRef(false);

  const mountedRef = useRef(true);

  const [moduleId, setModuleId] =
    useState(question.moduleId ?? "");

  const [topicId, setTopicId] =
    useState(question.topicId ?? "");

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const selectedModule =
    syllabus.modules.find(
      (module) => module.id === moduleId
    );

  useEffect(() => {

    mountedRef.current = true;

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {

      mountedRef.current = false;

      if (dialog?.open) {
        dialog.close();
      }
    };

  }, []);

  function closeModal() {

    if (savingRef.current) {
      return;
    }

    onClose();
  }

  async function handleSave() {

    if (savingRef.current) {
      return;
    }

    setError("");

    if (auth.currentUser?.uid !== userId) {

      setError("Your account has changed.");

      return;
    }

    savingRef.current = true;

    setSaving(true);

    onBusyChange(true);

    try {

      const service = await import(
        "../../services/questionMappingPersistenceService"
      );

      await service.correctQuestionMapping(

        paperId,

        question.id,

        {
          moduleId: moduleId || null,

          topicId: topicId || null,
        }
      );

      if (
        mountedRef.current &&
        auth.currentUser?.uid === userId
      ) {
        onSaved();
      }

    } catch (err) {

      if (mountedRef.current) {

        setError(
          err instanceof Error

            ? err.message

            : "Unable to save mapping correction."
        );
      }

    } finally {

      savingRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }

      onBusyChange(false);
    }
  }

  return (

    <dialog

      ref={dialogRef}

      className="qpa-consent-dialog qcm-dialog"

      aria-labelledby="qcm-title"

      onCancel={(event) => {

        event.preventDefault();

        closeModal();
      }}

    >

      {/* CLOSE BUTTON */}

      <button

        type="button"

        className="qpa-close"

        disabled={saving}

        onClick={closeModal}

        aria-label="Close correction dialog"

      >

        <X size={21} />

      </button>

      {/* HEADER */}

      <div className="qpa-consent-header">

        <div className="qpa-ai-icon">

          <Pencil size={29} />

        </div>

        <h2 id="qcm-title">

          Correct Syllabus Mapping

        </h2>

        <p>

          Assign the correct academic module
          and topic to this question.

        </p>

      </div>

      {/* QUESTION PREVIEW */}

      <div className="qcm-question">

        <div className="qcm-question-heading">

          <BookOpen size={18} />

          <strong>

            Question {question.questionNumber}

          </strong>

          <span>

            {question.marks !== null

              ? `${question.marks} marks`

              : "Marks unavailable"}

          </span>

        </div>

        <p>{question.questionText}</p>

        <small>

          Source page: {question.sourcePage ?? "—"}

        </small>

      </div>

      {/* ERROR */}

      {error && (

        <div
          className="qpa-error"
          role="alert"
        >

          <AlertCircle size={18} />

          <span>{error}</span>

        </div>
      )}

      {/* MODULE SELECTOR */}

      <label className="qcm-field">

        <span>Academic Module</span>

        <select

          value={moduleId}

          disabled={saving}

          onChange={(event) => {

            setModuleId(event.target.value);

            setTopicId("");
          }}

        >

          <option value="">

            Unmapped Question

          </option>

          {syllabus.modules.map((module) => (

            <option

              key={module.id}

              value={module.id}

            >

              {module.name}

            </option>
          ))}

        </select>

      </label>

      {/* TOPIC SELECTOR */}

      <label className="qcm-field">

        <span>Academic Topic</span>

        <select

          value={topicId}

          disabled={saving || !selectedModule}

          onChange={(event) =>

            setTopicId(event.target.value)
          }

        >

          <option value="">

            No Topic Assigned

          </option>

          {selectedModule?.topics.map((topic) => (

            <option

              key={topic.id}

              value={topic.id}

            >

              {topic.name}

            </option>
          ))}

        </select>

      </label>

      {/* REVIEW STATUS */}

      <div className="qcm-review-status">

        {moduleId && topicId

          ? "This question will be marked as manually verified."

          : "This question will remain flagged for review."}

      </div>

      {/* INFORMATION */}

      <div className="qcm-information">

        <Database size={20} />

        <div>

          <strong>

            Automatic Analytics Update

          </strong>

          <p>

            Module marks distribution and
            syllabus coverage will be recalculated.
            No Gemini API quota is required.

          </p>

        </div>

      </div>

      {/* FOOTER */}

      <footer className="qpa-consent-footer">

        <button

          type="button"

          className="qpa-secondary-button"

          disabled={saving}

          onClick={closeModal}

        >

          Cancel

        </button>

        <button

          type="button"

          className="qpa-primary-button"

          disabled={saving}

          onClick={() =>
            void handleSave()
          }

        >

          {saving ? (

            <LoaderCircle

              size={18}

              className="qpa-spinner"

            />

          ) : (

            <Save size={18} />
          )}

          {saving

            ? "Saving..."

            : "Save Correction"}

        </button>

      </footer>

    </dialog>
  );
}
