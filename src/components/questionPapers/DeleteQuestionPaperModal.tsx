
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Trash2,
  X,
  FileText,
  AlertTriangle,
  LoaderCircle,
} from "lucide-react";

import {
  deleteQuestionPaper,
} from "../../services/questionPaperService";

import { auth } from "../../services/firebase";

import type {
  QuestionPaper,
} from "../../types/questionPaper";

import "../../styles/deleteQuestionPaper.css";

interface DeleteQuestionPaperModalProps {
  paper: QuestionPaper;
  onClose: () => void;
  onDeleted: () => void;
}

export default function DeleteQuestionPaperModal({
  paper,
  onClose,
  onDeleted,
}: DeleteQuestionPaperModalProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const deletingRef = useRef(false);

  const [deleting, setDeleting] =
    useState(false);

  const [confirmed, setConfirmed] =
    useState(false);

  const [error, setError] =
    useState("");

  // OPEN CONFIRMATION MODAL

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

  // CLOSE MODAL

  function closeModal() {

    if (deletingRef.current) return;

    onClose();
  }

  // PERMANENT DELETE

  async function handleDelete() {

    if (
      deletingRef.current ||
      !confirmed
    ) {
      return;
    }

    setError("");

    if (
      auth.currentUser?.uid !== paper.userId
    ) {
      setError(
        "Your account has changed."
      );

      return;
    }

    deletingRef.current = true;

    setDeleting(true);

    try {

      await deleteQuestionPaper(paper.id);

      if (
        auth.currentUser?.uid !== paper.userId
      ) {
        return;
      }

      onDeleted();

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete question paper."
      );

    } finally {

      deletingRef.current = false;

      setDeleting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dqp-dialog"
      aria-labelledby="dqp-title"
      onCancel={(event) => {

        event.preventDefault();

        closeModal();
      }}
    >

      {/* CLOSE BUTTON */}

      <button
        type="button"
        className="dqp-close"
        disabled={deleting}
        onClick={closeModal}
        aria-label="Close deletion dialog"
      >
        <X size={21} />
      </button>

      {/* WARNING HEADER */}

      <div className="dqp-header">

        <div className="dqp-danger-icon">
          <Trash2 size={30} />
        </div>

        <h2 id="dqp-title">
          Delete Question Paper?
        </h2>

        <p>
          This will permanently remove the
          selected question paper and its
          associated records.
        </p>

      </div>

      {/* SELECTED PAPER */}

      <div className="dqp-paper">

        <div className="dqp-paper-icon">
          <FileText size={26} />
        </div>

        <div>
          <strong>{paper.title}</strong>

          <span>{paper.subjectName}</span>

          <small>{paper.fileName}</small>
        </div>

      </div>

      {/* DELETION INFORMATION */}

      <div className="dqp-information">

        <h3>Data to be removed</h3>

        <ul>
          <li>Original PDF from Supabase Storage</li>

          <li>Question paper information</li>

          <li>Associated extracted questions</li>

          <li>Associated AI analysis and answers</li>
        </ul>

      </div>

      {/* WARNING MESSAGE */}

      <div className="dqp-warning">

        <AlertTriangle size={20} />

        <span>
          This action cannot be undone.
        </span>

      </div>

      {/* CONFIRMATION CHECKBOX */}

      <label className="dqp-confirmation">

        <input
          type="checkbox"
          checked={confirmed}
          disabled={deleting}
          onChange={(event) =>
            setConfirmed(event.target.checked)
          }
        />

        <span>
          I understand that this question paper
          will be permanently deleted.
        </span>

      </label>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          className="dqp-error"
          role="alert"
        >
          <AlertTriangle size={18} />

          <span>{error}</span>
        </div>
      )}

      {/* ACTIONS */}

      <footer className="dqp-footer">

        <button
          type="button"
          className="dqp-cancel"
          onClick={closeModal}
          disabled={deleting}
          autoFocus
        >
          Cancel
        </button>

        <button
          type="button"
          className="dqp-delete"
          disabled={!confirmed || deleting}
          onClick={handleDelete}
        >

          {deleting ? (
            <LoaderCircle
              size={18}
              className="dqp-spinner"
            />
          ) : (
            <Trash2 size={18} />
          )}

          {deleting
            ? "Deleting..."
            : "Delete Permanently"}

        </button>

      </footer>

    </dialog>
  );
}
