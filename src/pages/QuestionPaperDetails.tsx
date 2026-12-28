
import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  FileText,
  GraduationCap,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  getQuestionPaper,
  getQuestionPaperPDF,
} from "../services/questionPaperService";

import type {
  QuestionPaper,
} from "../types/questionPaper";

import "../styles/questionPaperDetails.css";
import EditQuestionPaperModal from "../components/questionPapers/EditQuestionPaperModal";
import DeleteQuestionPaperModal from "../components/questionPapers/DeleteQuestionPaperModal";
import QuestionPaperAnalysisPanel from "../components/questionPapers/QuestionPaperAnalysisPanel";
import QuestionMappingPanel from "../components/questionPapers/QuestionMappingPanel";
// Load the PDF viewer only when required.

const PDFViewer = lazy(
  () => import("../components/questionPapers/PDFViewer")
);

const examLabels: Record<string, string> = {
  "mid-1": "Mid Examination 1",
  "mid-2": "Mid Examination 2",
  internal: "Internal Examination",
  semester: "Semester Examination",
  supplementary: "Supplementary Examination",
  model: "Model Examination",
  other: "Other Examination",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function QuestionPaperDetails() {
  const { paperId } = useParams<{
    paperId: string;
  }>();

  const navigate = useNavigate();

  const [paper, setPaper] =
    useState<QuestionPaper | null>(null);

  const [pdfFile, setPdfFile] =
    useState<Blob | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [pdfLoading, setPdfLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [pdfError, setPdfError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);
    const [showEdit, setShowEdit] =
  useState(false);
  const [showDelete, setShowDelete] =
  useState(false);
  const [analysisBusy, setAnalysisBusy] =
  useState(false);
  const [mappingBusy, setMappingBusy] =
  useState(false);

const [success, setSuccess] =
  useState("");

  // LOAD QUESTION PAPER AND PDF

  useEffect(() => {
    let cancelled = false;

    async function loadPaper() {
      setLoading(true);
      setPdfLoading(true);
      setError("");
      setPdfError("");
      setPaper(null);
      setPdfFile(null);

      if (!paperId) {
        setError("Invalid question paper ID.");
        setLoading(false);
        setPdfLoading(false);
        return;
      }

      try {
        const result = await getQuestionPaper(paperId);

        if (cancelled) return;

        if (!result) {
          throw new Error(
            "Question paper could not be found."
          );
        }

        setPaper(result);
        setLoading(false);

      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load question paper."
        );

        setLoading(false);
        setPdfLoading(false);

        return;
      }

      try {
        const blob = await getQuestionPaperPDF(paperId);

        if (cancelled) return;

        setPdfFile(blob);

      } catch (err) {
        if (cancelled) return;

        setPdfError(
          err instanceof Error
            ? err.message
            : "Unable to retrieve PDF."
        );

      } finally {
        if (!cancelled) {
          setPdfLoading(false);
        }
      }
    }

    void loadPaper();

    return () => {
      cancelled = true;
    };

  }, [paperId, reloadKey]);

  function retry() {
    setReloadKey((current) => current + 1);
  }

  // LOADING STATE

  if (loading) {
    return (
      <div className="qpd-state">
        <Loader2
          size={36}
          className="qpd-spinner"
        />

        <h2>Loading question paper</h2>

        <p>Retrieving your academic document...</p>
      </div>
    );
  }

  // ERROR STATE

  if (error || !paper) {
    return (
      <div className="qpd-state">
        <AlertCircle size={36} />

        <h2>Unable to open question paper</h2>

        <p>{error || "Question paper not found."}</p>

        <div className="qpd-state-actions">
          <button
            className="qpd-button"
            onClick={() => navigate("/papers")}
          >
            <ArrowLeft size={17} />
            Back to library
          </button>

          <button
            className="qpd-button"
            onClick={retry}

          >
            <RefreshCw size={17} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="qpd-page">
        {showDelete && (
  <DeleteQuestionPaperModal
    paper={paper}
    onClose={() => setShowDelete(false)}
    onDeleted={() => {
      setShowDelete(false);

      navigate("/papers", {
        replace: true,
      });
    }}
  />
)}
        {showEdit && (
  <EditQuestionPaperModal
    paper={paper}
    onClose={() => setShowEdit(false)}
    onSaved={(updatedPaper) => {
      setPaper(updatedPaper);
      setShowEdit(false);

      setSuccess(
        "Question paper details updated successfully."
      );
    }}
  />
)}

{success && (
  <div
    className="qpd-success-message"
    role="status"
  >
    <ShieldCheck size={18} />
    {success}
  </div>
)}

      {/* BACK NAVIGATION */}

      <button
        type="button"
        className="qpd-back"
        onClick={() => navigate("/papers")}
      >
        <ArrowLeft size={18} />
        Question Paper Library
      </button>

      {/* PAGE HEADER */}

      <header className="qpd-header">
        <div className="qpd-heading">
          <div className="qpd-heading-icon">
            <FileText size={27} />
          </div>

          <div>
            <span className="qpd-eyebrow">
              EXAMINATION RESOURCE
            </span>

            <h1>{paper.title}</h1>

            <p>{paper.subjectName}</p>
          </div>
        </div>

       
<div className="qpd-header-actions">

  <button
  type="button"
  className="qpd-button"
  disabled={
  analysisBusy ||
  mappingBusy ||
  paper.analysisStatus === "extracting" ||
  paper.analysisStatus === "analyzing" ||
  paper.mappingStatus === "mapping"||
   (
    paper.remappingStatus === "remapping" &&
    (paper.remappingLock?.expiresAt ?? 0) >
      Date.now()
  )
}
  onClick={() => {
    setSuccess("");
    setShowEdit(true);
  }}
>
  <Pencil size={17} />
  Edit Details
</button>

  <button
    type="button"
    className="qpd-delete-button"
    disabled={
      paper.analysisStatus === "extracting" ||
      paper.analysisStatus === "analyzing"
    }
    onClick={() => setShowDelete(true)}
  >
    <Trash2 size={17} />
    Delete Paper
  </button>

  <span className="qpd-secure">
    <ShieldCheck size={17} />
    Private document
  </span>

</div>



      </header>

      {/* MAIN CONTENT */}

      <div className="qpd-layout">

        {/* PDF VIEWER */}

        <section className="qpd-document">

          {pdfLoading && (
            <div className="qpd-panel qpd-state">
              <Loader2
                size={32}
                className="qpd-spinner"
              />

              <h3>Retrieving PDF</h3>

              <p>
                Loading your private document
                from storage...
              </p>
            </div>
          )}

          {pdfError && (
            <div className="qpd-panel qpd-state">
              <AlertCircle size={30} />

              <h3>PDF could not be loaded</h3>

              <p>{pdfError}</p>

              <button
  type="button"
  className="qpd-delete-button"
  disabled={
    analysisBusy ||
    paper.analysisStatus === "extracting" ||
    paper.analysisStatus === "analyzing"
  }
  onClick={() => setShowDelete(true)}
>
  <Trash2 size={17} />
  Delete Paper
</button>
            </div>
          )}

          {pdfFile && !pdfLoading && (
            <Suspense
              fallback={
                <div className="qpd-panel qpd-state">
                  <Loader2
                    className="qpd-spinner"
                    size={30}
                  />

                  <p>Preparing PDF viewer...</p>
                </div>
              }
            >
              <PDFViewer
                file={pdfFile}
                fileName={paper.fileName}
              />
            </Suspense>
          )}

        </section>

        {/* INFORMATION SIDEBAR */}

        <aside className="qpd-sidebar">

          <section className="qpd-panel">
            <h2>
              <FileText size={19} />
              Paper Details
            </h2>

            <div className="qpd-information">

              <div className="qpd-information-row">
                <BookOpen size={18} />

                <div>
                  <span>Subject</span>
                  <strong>{paper.subjectName}</strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <GraduationCap size={18} />

                <div>
                  <span>Examination</span>

                  <strong>
                    {examLabels[paper.examinationType] ||
                      paper.examinationType}
                  </strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <Calendar size={18} />

                <div>
                  <span>Academic Year</span>
                  <strong>{paper.year}</strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <GraduationCap size={18} />

                <div>
                  <span>Semester</span>
                  <strong>{paper.semester}</strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <FileText size={18} />

                <div>
                  <span>Total Marks</span>

                  <strong>
                    {paper.totalMarks ?? "Not specified"}
                  </strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <Clock size={18} />

                <div>
                  <span>Duration</span>

                  <strong>
                    {paper.durationMinutes
                      ? `${paper.durationMinutes} minutes`
                      : "Not specified"}
                  </strong>
                </div>
              </div>

              <div className="qpd-information-row">
                <FileText size={18} />

                <div>
                  <span>File Size</span>

                  <strong>
                    {formatFileSize(paper.fileSize)}
                  </strong>
                </div>
              </div>

            </div>
          </section>

          {/* AI ANALYSIS PANEL */}

          <section className="qpd-panel qpd-ai-panel">
            <div className="qpd-ai-icon">
              <Sparkles size={25} />
            </div>

            <h2>AI Paper Analysis</h2>

            <p>
              Understand examination patterns,
              identify important questions and
              prepare smarter for your exams.
            </p>

            <div className="qpd-ai-features">
              <span>Automatic question extraction</span>
              <span>Module-wise marks distribution</span>
              <span>Repeated question detection</span>
              <span>Important question identification</span>
              <span>AI-generated answers</span>
            </div>

            <button
              className="qpd-analyze-button"
              disabled
              type="button"
            >
              <Sparkles size={18} />
              
            </button>

            <small>
              Coming in the next development phase
            </small>

          </section>

          {/* ANALYSIS STATUS */}

          <section className="qpd-panel">
            <h2>Analysis Status</h2>

            <span className="qpd-analysis-status">
              {paper.analysisStatus}
            </span>

            <div className="qpd-question-count">
              <strong>{paper.questionCount ?? 0}</strong>
              <span>Extracted questions</span>
            </div>
          </section>

        </aside>

      </div>
      <QuestionPaperAnalysisPanel
  key={`${paper.userId}:${paper.id}`}
  paper={paper}
  onPaperUpdated={(updatedPaper) => {
    setPaper(updatedPaper);
  }}
  onBusyChange={setAnalysisBusy}
/>
<QuestionMappingPanel
  key={`mapping:${paper.userId}:${paper.id}`}
  paper={paper}
  onPaperUpdated={(updatedPaper) => {
    setPaper(updatedPaper);
  }}
  onBusyChange={setMappingBusy}
/>
    </main>
  );
}
