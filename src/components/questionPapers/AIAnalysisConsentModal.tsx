
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  X,
  FileText,
} from "lucide-react";

import "../../styles/questionPaperAnalysis.css";

interface AIAnalysisConsentModalProps {
  fileName: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function AIAnalysisConsentModal({
  fileName,
  onClose,
  onConfirm,
}: AIAnalysisConsentModalProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const [consent, setConsent] =
    useState(false);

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

  return (
    <dialog
      ref={dialogRef}
      className="qpa-consent-dialog"
      aria-labelledby="qpa-consent-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >

      <button
        type="button"
        className="qpa-close"
        onClick={onClose}
        aria-label="Close consent dialog"
      >
        <X size={21} />
      </button>

      <div className="qpa-consent-header">

        <div className="qpa-ai-icon">
          <Sparkles size={30} />
        </div>

        <h2 id="qpa-consent-title">
          Analyze Question Paper
        </h2>

        <p>
          Unlock intelligent examination
          question extraction with Aura AI.
        </p>

      </div>

      <div className="qpa-file-card">

        <FileText size={25} />

        <div>
          <strong>Selected Question Paper</strong>
          <span>{fileName}</span>
        </div>

      </div>

      <div className="qpa-consent-information">

        <h3>What happens during analysis?</h3>

        <ul>

          <li>
            AuraOS extracts text and scanned
            page images from your PDF.
          </li>

          <li>
            Document contents are sent to
            Google Gemini for AI processing.
          </li>

          <li>
            Extracted questions and results
            are saved to your AuraOS account.
          </li>

          <li>
            Your original PDF remains unchanged.
          </li>

          <li>
            Processing consumes Gemini API quota.
          </li>

        </ul>

      </div>

      <div className="qpa-notice">

        <AlertTriangle size={20} />

        <span>
          AI-generated extraction may contain
          mistakes. Avoid submitting confidential
          documents or documents containing
          sensitive personal information.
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
          I agree to send this question paper's
          contents to Google Gemini for analysis.
        </span>

      </label>

      <div className="qpa-consent-footer">

        <button
          type="button"
          className="qpa-secondary-button"
          onClick={onClose}
          autoFocus
        >
          Cancel
        </button>

        <button
          type="button"
          className="qpa-primary-button"
          disabled={!consent}
          onClick={() => {

            if (consent) {
              onConfirm();
            }
          }}
        >
          <Sparkles size={18} />
          Start Analysis
        </button>

      </div>

      <div className="qpa-privacy-note">
        <ShieldCheck size={14} />

        Your original PDF remains in private storage.
      </div>

    </dialog>
  );
}
