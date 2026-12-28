
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  X,
  Save,
  LoaderCircle,
  FileText,
  Lock,
  AlertCircle,
} from "lucide-react";

import {
  getSubjects,
} from "../../services/subjectService";

import {
  updateQuestionPaper,
  getQuestionPaper,
} from "../../services/questionPaperService";

import { auth } from "../../services/firebase";

import type {
  QuestionPaper,
  QuestionPaperInput,
  ExaminationType,
} from "../../types/questionPaper";

import type {
  Subject,
} from "../../types/subject";

import "../../styles/editQuestionPaper.css";

interface EditQuestionPaperModalProps {
  paper: QuestionPaper;
  onClose: () => void;
  onSaved: (paper: QuestionPaper) => void;
}

const examinationTypes: {
  value: ExaminationType;
  label: string;
}[] = [
  {
    value: "mid-1",
    label: "Mid Examination 1",
  },
  {
    value: "mid-2",
    label: "Mid Examination 2",
  },
  {
    value: "internal",
    label: "Internal Examination",
  },
  {
    value: "semester",
    label: "Semester Examination",
  },
  {
    value: "supplementary",
    label: "Supplementary Examination",
  },
  {
    value: "model",
    label: "Model Question Paper",
  },
  {
    value: "other",
    label: "Other Examination",
  },
];

function getSubjectName(subject: Subject): string {
  const item = subject as Subject & {
    name?: string;
    title?: string;
    subjectName?: string;
  };

  return (
    item.name?.trim() ||
    item.title?.trim() ||
    item.subjectName?.trim() ||
    "Untitled Subject"
  );
}

export default function EditQuestionPaperModal({
  paper,
  onClose,
  onSaved,
}: EditQuestionPaperModalProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const savingRef = useRef(false);

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  // FORM STATE

  const [title, setTitle] =
    useState(paper.title);

  const [subjectId, setSubjectId] =
    useState(paper.subjectId);

  const [examinationType, setExaminationType] =
    useState<ExaminationType>(
      paper.examinationType
    );

  const [year, setYear] =
    useState(String(paper.year));

  const [semester, setSemester] =
    useState(String(paper.semester));

  const [totalMarks, setTotalMarks] =
    useState(
      paper.totalMarks === null
        ? ""
        : String(paper.totalMarks)
    );

  const [duration, setDuration] =
    useState(
      paper.durationMinutes === null
        ? ""
        : String(paper.durationMinutes)
    );

  const subjectLocked =
    paper.analysisStatus !== "pending";

  // OPEN NATIVE MODAL

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  // LOAD EXISTING SUBJECTS

  useEffect(() => {
    let cancelled = false;

    async function loadSubjects() {
      try {
        setLoading(true);

        const result = await getSubjects();

        if (cancelled) return;

        if (
          auth.currentUser?.uid !== paper.userId
        ) {
          throw new Error(
            "Your account has changed."
          );
        }

        setSubjects(result);

      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load academic subjects."
        );

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSubjects();

    return () => {
      cancelled = true;
    };

  }, [paper.userId]);

  // CLOSE MODAL

  function closeModal() {
    if (savingRef.current) return;

    onClose();
  }

  // SAVE QUESTION PAPER

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (savingRef.current || loading) {
      return;
    }

    setError("");

    if (
      auth.currentUser?.uid !== paper.userId
    ) {
      setError("Your account has changed.");
      return;
    }

    if (!title.trim()) {
      setError(
        "Please enter a question paper title."
      );

      return;
    }

    const selectedSubject = subjects.find(
      (subject) => subject.id === subjectId
    );

    if (
      !selectedSubject &&
      subjectId !== paper.subjectId
    ) {
      setError("Please select a valid subject.");
      return;
    }

    if (
      subjectLocked &&
      subjectId !== paper.subjectId
    ) {
      setError(
        "The subject cannot be changed after analysis has started."
      );

      return;
    }

    const input: QuestionPaperInput = {
      title: title.trim(),

      subjectId,

      subjectName: selectedSubject
        ? getSubjectName(selectedSubject)
        : paper.subjectName,

      examinationType,

      year: Number(year),

      semester: Number(semester),

      totalMarks: totalMarks.trim()
        ? Number(totalMarks)
        : null,

      durationMinutes: duration.trim()
        ? Number(duration)
        : null,
    };

    savingRef.current = true;

    setSaving(true);

    let saved = false;

    try {
      await updateQuestionPaper(
        paper.id,
        input
      );

      saved = true;

      const updatedPaper =
        await getQuestionPaper(paper.id);

      if (
        auth.currentUser?.uid !== paper.userId
      ) {
        throw new Error(
          "Your account has changed."
        );
      }

      onSaved(updatedPaper);

    } catch (err) {
      if (saved) {
        setError(
          "Changes were saved, but the updated paper could not be retrieved. Close this window and refresh the page."
        );

      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to update question paper."
        );
      }

    } finally {
      savingRef.current = false;

      setSaving(false);
    }
  }

  const originalSubjectExists = subjects.some(
    (subject) => subject.id === paper.subjectId
  );

  return (
    <dialog
      ref={dialogRef}
      className="eqp-dialog"
      aria-labelledby="eqp-title"
      onCancel={(event) => {
        event.preventDefault();
        closeModal();
      }}
    >

      {/* MODAL HEADER */}

      <header className="eqp-header">

        <div className="eqp-heading">

          <div className="eqp-heading-icon">
            <FileText size={24} />
          </div>

          <div>
            <h2 id="eqp-title">
              Edit Question Paper
            </h2>

            <p>
              Update your examination information.
            </p>
          </div>

        </div>

        <button
          type="button"
          className="eqp-close"
          onClick={closeModal}
          disabled={saving}
          aria-label="Close edit dialog"
        >
          <X size={22} />
        </button>

      </header>

      {/* EDIT FORM */}

      <form
        className="eqp-form"
        onSubmit={handleSave}
      >

        {error && (
          <div
            className="eqp-error"
            role="alert"
          >
            <AlertCircle size={19} />

            <span>{error}</span>
          </div>
        )}

        <fieldset disabled={saving}>

          {/* PAPER TITLE */}

          <label className="eqp-field">

            <span>Paper Title *</span>

            <input
              required
              maxLength={180}
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder="Enter question paper title"
            />

          </label>

          {/* ACADEMIC SUBJECT */}

          <label className="eqp-field">

            <span>Academic Subject *</span>

            <select
              required
              value={subjectId}
              disabled={subjectLocked || loading}
              onChange={(event) =>
                setSubjectId(event.target.value)
              }
            >

              {!originalSubjectExists && (
                <option value={paper.subjectId}>
                  {paper.subjectName}
                </option>
              )}

              {subjects.map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                >
                  {getSubjectName(subject)}
                </option>
              ))}

            </select>

            {subjectLocked && (
              <small className="eqp-lock-note">
                <Lock size={13} />

                The subject is locked because
                analysis has already started.
              </small>
            )}

          </label>

          {/* EXAMINATION TYPE */}

          <label className="eqp-field">

            <span>Examination Type *</span>

            <select
              value={examinationType}
              onChange={(event) =>
                setExaminationType(
                  event.target.value as ExaminationType
                )
              }
            >

              {examinationTypes.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}

            </select>

          </label>

          <div className="eqp-grid">

            {/* YEAR */}

            <label className="eqp-field">

              <span>Examination Year *</span>

              <input
                type="number"
                required
                min={1900}
                max={new Date().getFullYear()}
                step={1}
                value={year}
                onChange={(event) =>
                  setYear(event.target.value)
                }
              />

            </label>

            {/* SEMESTER */}

            <label className="eqp-field">

              <span>Semester *</span>

              <select
                value={semester}
                onChange={(event) =>
                  setSemester(event.target.value)
                }
              >

                {Array.from(
                  { length: 20 },
                  (_, index) => index + 1
                ).map((item) => (
                  <option
                    key={item}
                    value={item}
                  >
                    Semester {item}
                  </option>
                ))}

              </select>

            </label>

            {/* MARKS */}

            <label className="eqp-field">

              <span>Total Marks (Optional)</span>

              <input
                type="number"
                min="0.01"
                step="any"
                value={totalMarks}
                onChange={(event) =>
                  setTotalMarks(event.target.value)
                }
                placeholder="Example: 70"
              />

            </label>

            {/* EXAM DURATION */}

            <label className="eqp-field">

              <span>Duration in Minutes</span>

              <input
                type="number"
                min={1}
                step={1}
                value={duration}
                onChange={(event) =>
                  setDuration(event.target.value)
                }
                placeholder="Example: 180"
              />

            </label>

          </div>

        </fieldset>

        {/* PDF INFORMATION */}

        <div className="eqp-file-note">

          <Lock size={19} />

          <div>

            <strong>
              Original PDF remains unchanged
            </strong>

            <span>{paper.fileName}</span>

          </div>

        </div>

        {/* FOOTER ACTIONS */}

        <footer className="eqp-footer">

          <button
            type="button"
            className="eqp-cancel-button"
            disabled={saving}
            onClick={closeModal}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="eqp-save-button"
            disabled={saving || loading}
          >

            {saving || loading ? (
              <LoaderCircle
                size={18}
                className="eqp-spinner"
              />
            ) : (
              <Save size={18} />
            )}

            {saving
              ? "Saving Changes..."
              : loading
                ? "Loading Subjects..."
                : "Save Changes"}

          </button>

        </footer>

      </form>

    </dialog>
  );
}
