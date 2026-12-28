
import {
  useEffect,
  useState,
  useRef,
} from "react";

import type { FormEvent } from "react";
import RepeatedQuestionPanel from "../components/questionPapers/RepeatedQuestionPanel";
import ImportantQuestionPanel from "../components/questionPapers/ImportantQuestionPanel";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import {
  Files,
  FileText,
  BookOpen,
  Brain,
  Clock,
  Upload,
  Search,
  Filter,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Plus,
  X,
  CalendarDays,
  GraduationCap,
} from "lucide-react";

import {
  getSubjects,
} from "../services/subjectService";

import {
  getQuestionPapers,
  uploadQuestionPaper,
 
} from "../services/questionPaperService";

import type {
  QuestionPaper,
  ExaminationType,
} from "../types/questionPaper";


import type {
  Subject,
} from "../types/subject";

import { auth } from "../services/firebase";

import "../styles/dsa.css";
import "../styles/questionPapers.css";

// EXAMINATION TYPES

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

function getExaminationLabel(
  value: ExaminationType
) {

  return examinationTypes.find(
    (item) => item.value === value
  )?.label ?? value;
}

// SUPPORT EXISTING SUBJECT NAME FIELDS

function getSubjectName(
  subject: Subject
): string {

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

// FORMAT FILE SIZE

function formatFileSize(bytes: number) {

  if (bytes < 1024 * 1024) {

    return `${Math.max(
      1,
      Math.round(bytes / 1024)
    )} KB`;
  }

  return `${
    (bytes / (1024 * 1024)).toFixed(1)
  } MB`;
}

// QUESTION PAPER WORKSPACE

function QuestionPaperWorkspace({
  userId,
}: {
  userId: string;
}) {
    const navigate = useNavigate();

  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [papers, setPapers] =
    useState<QuestionPaper[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [uploading, setUploading] =
    useState(false);

 

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [showUpload, setShowUpload] =
    useState(false);

  // UPLOAD FORM
const [workspaceTab, setWorkspaceTab] =
  useState<
    "papers" | "repeated" | "important"
  >("papers");

const [importantSubjectId, setImportantSubjectId] =
  useState("");

const [repeatedSubjectId, setRepeatedSubjectId] =
  useState("");
  const [subjectId, setSubjectId] =
    useState("");

  const [title, setTitle] =
    useState("");

  const [examinationType, setExaminationType] =
    useState<ExaminationType>("semester");

  const [year, setYear] =
    useState(
      String(new Date().getFullYear())
    );

  const [semester, setSemester] =
    useState("1");

  const [totalMarks, setTotalMarks] =
    useState("");

  const [duration, setDuration] =
    useState("");

  const [file, setFile] =
    useState<File | null>(null);

  const fileInput =
    useRef<HTMLInputElement>(null);

  const uploadingRef = useRef(false);

  // LIBRARY FILTERS

  const [search, setSearch] =
    useState("");

  const [subjectFilter, setSubjectFilter] =
    useState("all");

  const [examFilter, setExamFilter] =
    useState("all");

  const [yearFilter, setYearFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  // LOAD EXISTING SUBJECTS AND PAPERS

  useEffect(() => {

    let cancelled = false;

    async function loadLibrary() {

      setLoading(true);
      setError("");

      try {

        const [
          existingSubjects,
          existingPapers,
        ] = await Promise.all([

          getSubjects(),

          getQuestionPapers(),

        ]);

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) {
          return;
        }

        setSubjects(existingSubjects);

        setPapers(existingPapers);
        setImportantSubjectId((previous) =>
  existingSubjects.some(
    (subject: Subject) =>
      subject.id === previous
  )
    ? previous
    : existingSubjects[0]?.id ?? ""
);
        setRepeatedSubjectId((previous) =>
  existingSubjects.some(
    (subject: Subject) => subject.id === previous
  )
    ? previous
    : existingSubjects[0]?.id ?? ""
);

        setSubjectId((previous) =>

         existingSubjects.some(
  (subject: Subject) => subject.id === previous
)

            ? previous

            : existingSubjects[0]?.id ?? ""
        );

      } catch (err) {

        if (!cancelled) {

          setError(
            err instanceof Error
              ? err.message
              : "Unable to load question papers."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadLibrary();

    return () => {
      cancelled = true;
    };

  }, [userId, reload]);

  // SELECT PDF FILE

  function selectFile(
    selectedFile: File | null
  ) {

    setError("");
    setSuccess("");

    if (!selectedFile) return;

    if (
      !selectedFile.name
        .toLowerCase()
        .endsWith(".pdf")
    ) {

      setError(
        "Please select a PDF file."
      );

      setFile(null);

      if (fileInput.current) {
        fileInput.current.value = "";
      }

      return;
    }

    if (
      selectedFile.size >
      20 * 1024 * 1024
    ) {

      setError(
        "The maximum PDF size is 20 MB."
      );

      setFile(null);

      if (fileInput.current) {
        fileInput.current.value = "";
      }

      return;
    }

    setFile(selectedFile);

    if (!title.trim()) {

      setTitle(
        selectedFile.name.replace(
          /\.pdf$/i,
          ""
        )
      );
    }
  }

  // UPLOAD QUESTION PAPER

  async function handleUpload(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (uploadingRef.current) return;

    setError("");
    setSuccess("");

    const subject = subjects.find(
      (item) => item.id === subjectId
    );

    if (!subject) {

      setError(
        "Please select an academic subject."
      );

      return;
    }

    if (!file) {

      setError(
        "Please select a question paper PDF."
      );

      return;
    }

    if (
      auth.currentUser?.uid !== userId
    ) {
      return;
    }

    uploadingRef.current = true;

    setUploading(true);

    try {

      const uploadedPaper =
        await uploadQuestionPaper(
          {
            subjectId: subject.id,

            subjectName:
              getSubjectName(subject),

            title,

            examinationType,

            year: Number(year),

            semester: Number(semester),

            totalMarks:
              totalMarks.trim()
                ? Number(totalMarks)
                : null,

            durationMinutes:
              duration.trim()
                ? Number(duration)
                : null,
          },

          file
        );

      if (
        auth.currentUser?.uid !== userId
      ) {
        return;
      }

      setPapers((previous) => [

        uploadedPaper,

        ...previous.filter(
          (paper) =>
            paper.id !== uploadedPaper.id
        ),

      ]);

      setSuccess(
        "Question paper uploaded successfully."
      );

      setTitle("");
      setFile(null);
      setTotalMarks("");
      setDuration("");

      if (fileInput.current) {
        fileInput.current.value = "";
      }

      setShowUpload(false);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload question paper."
      );

    } finally {

      uploadingRef.current = false;

      setUploading(false);
    }
  }

  
  // FILTER QUESTION PAPERS

  const filteredPapers =
    papers.filter((paper) => {

      const searchText =
        search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        paper.title
          .toLowerCase()
          .includes(searchText) ||
        paper.subjectName
          .toLowerCase()
          .includes(searchText) ||
        String(paper.year)
          .includes(searchText);

      const matchesSubject =
        subjectFilter === "all" ||
        paper.subjectId === subjectFilter;

      const matchesExam =
        examFilter === "all" ||
        paper.examinationType === examFilter;

      const matchesYear =
        yearFilter === "all" ||
        String(paper.year) === yearFilter;

      const matchesStatus =
        statusFilter === "all" ||
        paper.analysisStatus === statusFilter;

      return (
        matchesSearch &&
        matchesSubject &&
        matchesExam &&
        matchesYear &&
        matchesStatus
      );
    });

  const availableYears =
    [...new Set(
      papers.map((paper) => paper.year)
    )].sort(
      (first, second) => second - first
    );

  const filterSubjects = new Map(
    subjects.map((subject) => [
      subject.id,
      getSubjectName(subject),
    ])
  );

  for (const paper of papers) {

    if (!filterSubjects.has(paper.subjectId)) {

      filterSubjects.set(
        paper.subjectId,
        paper.subjectName
      );
    }
  }

  const analyzedCount =
    papers.filter(
      (paper) =>
        paper.analysisStatus === "completed"
    ).length;

  const coveredSubjects =
    new Set(
      papers.map(
        (paper) => paper.subjectId
      )
    ).size;

  if (loading) {

    return (
      <section className="dsa-map-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Loading Your Question Papers</h2>

        <p>Preparing your exam library...</p>

      </section>
    );
  }

  return (
    <div className="dsa-page question-papers-page">
      

      {/* QUESTION INTELLIGENCE WORKSPACE TABS */}

      <div
        role="group"
        aria-label="Question intelligence workspace"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "24px",
        }}
      >

        <button
          type="button"
          className={
            workspaceTab === "papers"
              ? "primary-button"
              : "secondary-button"
          }
          aria-pressed={workspaceTab === "papers"}
          disabled={uploading}
          onClick={() =>
            setWorkspaceTab("papers")
          }
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <BookOpen size={18} />

          Question Papers

        </button>

        <button
          type="button"
          className={
            workspaceTab === "repeated"
              ? "primary-button"
              : "secondary-button"
          }
          aria-pressed={workspaceTab === "repeated"}
          disabled={uploading}
          onClick={() =>
            setWorkspaceTab("repeated")
          }
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Brain size={18} />

          Repeated Questions

        </button>

<button
  type="button"
  className={
    workspaceTab === "important"
      ? "primary-button"
      : "secondary-button"
  }
  aria-pressed={
    workspaceTab === "important"
  }
  disabled={uploading}
  onClick={() =>
    setWorkspaceTab("important")
  }
  style={{
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
  }}
>
  <Brain size={18} />

  Important Questions

</button>


      </div>

      
{/* IMPORTANT AND REPEATED QUESTION WORKSPACE */}

{workspaceTab === "important" ? (

  <section
    style={{
      display: "flex",
      flexDirection: "column",
      gap: "24px",
      minWidth: 0,
    }}
  >

    <div className="iq-panel">

      <div className="iq-section">

        <h3>Select Examination Subject</h3>

        <p className="iq-muted">
          Generate important questions,
          explore historical examination patterns,
          and manage your preparation progress.
        </p>

        {subjects.length > 0 ? (

          <label>

            Examination subject

            <select
              value={importantSubjectId}
              onChange={(event) =>
                setImportantSubjectId(
                  event.target.value
                )
              }
            >

              {subjects.map((subject) => (

                <option
                  key={subject.id}
                  value={subject.id}
                >

                  {getSubjectName(subject)}

                </option>
              ))}

            </select>

          </label>

        ) : (

          <p className="iq-muted">

            No subjects are available.
            Create a subject before generating
            important questions.

          </p>

        )}

      </div>

    </div>

    {importantSubjectId &&

      subjects.some(
        (subject) =>
          subject.id === importantSubjectId
      ) && (

        <ImportantQuestionPanel
          key={`${userId}:${importantSubjectId}`}
          subjectId={importantSubjectId}
        />

      )}

  </section>

) : workspaceTab === "repeated" ? (


        <section
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >

          <div className="rq-panel">

            <div className="rq-config">

              <h3>
                Select Examination Subject
              </h3>

              <p>
                Analyse recurring questions across
                examination papers belonging to
                the same subject.
              </p>

              {subjects.length > 0 ? (

                <select
                  aria-label="Select examination subject"
                  value={repeatedSubjectId}
                  onChange={(event) =>
                    setRepeatedSubjectId(
                      event.target.value
                    )
                  }
                >

                  {subjects.map((subject) => (

                    <option
                      key={subject.id}
                      value={subject.id}
                    >

                      {getSubjectName(subject)}

                    </option>
                  ))}

                </select>

              ) : (

                <p className="dsa-muted">
                  No subjects are available.
                  Create a subject before starting
                  repeated question analysis.
                </p>

              )}

            </div>

          </div>

          {repeatedSubjectId &&
            subjects.some(
              (subject) =>
                subject.id === repeatedSubjectId
            ) && (

              <RepeatedQuestionPanel
                key={`${userId}:${repeatedSubjectId}`}
                subjectId={repeatedSubjectId}
              />

          )}

        </section>

      ) : (

        <>

      {/* PAGE HEADER */}

      <header className="dsa-header">

        <div className="dsa-eyebrow">

          <Files size={18} />

          AURAOS EXAMINATION INTELLIGENCE

        </div>

        <h1>Previous Question Papers</h1>

        <p>
          Organize your previous examinations
          and prepare smarter for upcoming tests.
        </p>

        <div className="dsa-banner-actions">

          <button
            className="primary-button"
            onClick={() =>
              setShowUpload((value) => !value)
            }
            disabled={uploading}
          >

            {showUpload
              ? <X size={18} />
              : <Plus size={18} />}

            {showUpload
              ? "Close Upload"
              : "Upload Question Paper"}

          </button>

          <button
            className="secondary-button"
            disabled={uploading}
            onClick={() =>
              setReload((value) => value + 1)
            }
          >
            <RefreshCw size={17} />
            Refresh Library
          </button>

        </div>

      </header>

      {/* STATISTICS */}

      <section className="dsa-stat-grid">

        {[
          {
            label: "Uploaded Papers",
            value: papers.length,
            icon: Files,
            color: "#60a5fa",
          },
          {
            label: "Subjects Covered",
            value: coveredSubjects,
            icon: BookOpen,
            color: "#a855f7",
          },
          {
            label: "Analyzed Papers",
            value: analyzedCount,
            icon: Brain,
            color: "#22c55e",
          },
          {
            label: "Not Yet Analyzed",
            value:
              papers.length - analyzedCount,
            icon: Clock,
            color: "#eab308",
          },

        ].map((item) => {

          const Icon = item.icon;

          return (

            <article
              key={item.label}
              className="dsa-stat-card"
            >

              <Icon
                size={27}
                color={item.color}
              />

              <strong>{item.value}</strong>

              <span>{item.label}</span>

            </article>
          );
        })}

      </section>

      {/* ERROR AND SUCCESS MESSAGES */}

      {error && (

        <div
          className="auth-error"
          role="alert"
        >
          {error}
        </div>

      )}

      {success && (

        <div
          className="qp-success-message"
          role="status"
        >

          <CheckCircle2 size={19} />

          {success}

        </div>

      )}

      {/* UPLOAD FORM */}

      {showUpload && (

        <section className="dsa-panel">

          <div className="dsa-panel-heading">

            <div>

              <h2>Upload Question Paper</h2>

              <p>
                Connect a previous examination
                with your existing academic subject.
              </p>

            </div>

            <Upload size={28} />

          </div>

          {subjects.length === 0 ? (

            <div className="qp-empty">

              <BookOpen size={42} />

              <h3>No Subjects Available</h3>

              <p>
                Create an academic subject first
                before uploading question papers.
              </p>

              <Link
                to="/subjects"
                className="primary-button"
              >
                Create Subject
              </Link>

            </div>

          ) : (

            <form
              className="qp-upload-form"
              onSubmit={handleUpload}
            >

              <fieldset disabled={uploading}>

                <div className="qp-form-grid">

                  <label className="qp-field">

                    <span>Academic Subject *</span>

                    <select
                      required
                      value={subjectId}
                      onChange={(event) =>
                        setSubjectId(event.target.value)
                      }
                    >

                      {subjects.map((subject) => (

                        <option
                          key={subject.id}
                          value={subject.id}
                        >
                          {getSubjectName(subject)}
                        </option>

                      ))}

                    </select>

                  </label>

                  <label className="qp-field">

                    <span>Paper Title *</span>

                    <input
                      required
                      value={title}
                      maxLength={180}
                      placeholder="Previous semester paper"
                      onChange={(event) =>
                        setTitle(event.target.value)
                      }
                    />

                  </label>

                  <label className="qp-field">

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

                  <label className="qp-field">

                    <span>Examination Year *</span>

                    <input
                      type="number"
                      required
                      min={1900}
                      max={new Date().getFullYear()}
                      value={year}
                      onChange={(event) =>
                        setYear(event.target.value)
                      }
                    />

                  </label>

                  <label className="qp-field">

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

                  <label className="qp-field">

                    <span>Total Marks (Optional)</span>

                    <input
                      type="number"
                      min={1}
                      value={totalMarks}
                      placeholder="Example: 70"
                      onChange={(event) =>
                        setTotalMarks(event.target.value)
                      }
                    />

                  </label>

                  <label className="qp-field">

                    <span>
                      Duration in Minutes (Optional)
                    </span>

                    <input
                      type="number"
                      min={1}
                      value={duration}
                      placeholder="Example: 180"
                      onChange={(event) =>
                        setDuration(event.target.value)
                      }
                    />

                  </label>

                </div>

                {/* PDF FILE SELECTOR */}

                <div className="qp-file-selector">

                  <input
                    ref={fileInput}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="qp-hidden-input"
                    onChange={(event) =>
                      selectFile(
                        event.target.files?.[0] ?? null
                      )
                    }
                  />

                  {file ? (

                    <>

                      <FileText
                        size={45}
                        color="#ef4444"
                      />

                      <h3>{file.name}</h3>

                      <p>
                        {formatFileSize(file.size)}
                      </p>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {

                          setFile(null);

                          if (fileInput.current) {

                            fileInput.current.value = "";
                          }
                        }}
                      >
                        <X size={16} />
                        Remove File
                      </button>

                    </>

                  ) : (

                    <>

                      <Upload
                        size={42}
                        color="#60a5fa"
                      />

                      <h3>Select Question Paper PDF</h3>

                      <p>
                        PDF documents only.
                        Maximum file size: 20 MB.
                      </p>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                          fileInput.current?.click()
                        }
                      >
                        Choose PDF File
                      </button>

                    </>

                  )}

                </div>

              </fieldset>

              <button
                type="submit"
                className="primary-button"
                disabled={uploading || !file}
              >

                {uploading ? (

                  <LoaderCircle
                    size={19}
                    className="loading-spinner"
                  />

                ) : (

                  <Upload size={19} />

                )}

                {uploading
                  ? "Uploading Question Paper..."
                  : "Upload Question Paper"}

              </button>

            </form>

          )}

        </section>

      )}

      {/* QUESTION PAPER LIBRARY */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Your Question Papers</h2>

            <p>
              {filteredPapers.length}
              {" "}of {papers.length}
              {" "}papers displayed.
            </p>

          </div>

          <Filter size={25} />

        </div>

        {/* SEARCH AND FILTERS */}

        <div className="qp-filters">

          <div className="qp-search">

            <Search size={18} />

            <input
              aria-label="Search question papers"
              placeholder="Search question papers..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

          </div>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(event) =>
              setSubjectFilter(event.target.value)
            }
          >

            <option value="all">
              All Subjects
            </option>

            {[...filterSubjects.entries()].map(
              ([id, name]) => (

                <option
                  key={id}
                  value={id}
                >
                  {name}
                </option>

              )
            )}

          </select>

          <select
            aria-label="Filter by examination type"
            value={examFilter}
            onChange={(event) =>
              setExamFilter(event.target.value)
            }
          >

            <option value="all">
              All Examinations
            </option>

            {examinationTypes.map((item) => (

              <option
                key={item.value}
                value={item.value}
              >
                {item.label}
              </option>

            ))}

          </select>

          <select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(event) =>
              setYearFilter(event.target.value)
            }
          >

            <option value="all">
              All Years
            </option>

            {availableYears.map((item) => (

              <option
                key={item}
                value={item}
              >
                {item}
              </option>

            ))}

          </select>

          <select
            aria-label="Filter by analysis status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >

            <option value="all">
              All Statuses
            </option>

            <option value="pending">
              Pending
            </option>

            <option value="completed">
              Analyzed
            </option>

            <option value="failed">
              Failed
            </option>

          </select>

        </div>

        {/* PAPER CARDS */}

        {filteredPapers.length === 0 ? (

          <div className="qp-empty">

            <Files
              size={55}
              color="#888888"
            />

            <h3>

              {papers.length === 0
                ? "Your Question Paper Library Is Empty"
                : "No Matching Question Papers"}

            </h3>

            <p>

              {papers.length === 0
                ? "Upload your first previous examination paper to begin building your exam preparation library."
                : "Try changing the search or filters."}

            </p>

            {papers.length === 0 ? (

              <button
                className="primary-button"
                onClick={() =>
                  setShowUpload(true)
                }
              >
                <Plus size={18} />
                Upload Your First Paper
              </button>

            ) : (

              <button
                className="secondary-button"
                onClick={() => {

                  setSearch("");
                  setSubjectFilter("all");
                  setExamFilter("all");
                  setYearFilter("all");
                  setStatusFilter("all");

                }}
              >
                Clear Filters
              </button>

            )}

          </div>

        ) : (

          <div className="qp-paper-grid">

            {filteredPapers.map((paper) => (

              <article
                key={paper.id}
                className="qp-paper-card"
              >

                <div className="qp-paper-top">

                  <div className="qp-pdf-icon">

                    <FileText
                      size={30}
                      color="#ef4444"
                    />

                  </div>

                  <span
                    className={
                      `qp-status ${paper.analysisStatus}`
                    }
                  >

                    {paper.analysisStatus === "completed"
                      ? "Analyzed"
                      : paper.analysisStatus}

                  </span>

                </div>

                <h3>{paper.title}</h3>

                <p className="qp-subject-name">

                  <BookOpen size={15} />

                  {paper.subjectName}

                </p>

                <div className="qp-paper-meta">

                  <span>
                    <CalendarDays size={15} />
                    {paper.year}
                  </span>

                  <span>
                    <GraduationCap size={15} />
                    Semester {paper.semester}
                  </span>

                </div>

                <p className="qp-exam-type">
                  {getExaminationLabel(
                    paper.examinationType
                  )}
                </p>

                <div className="qp-paper-info">

                  <span>
                    {paper.totalMarks === null
                      ? "Marks not specified"
                      : `${paper.totalMarks} Marks`}
                  </span>

                  <span>
                    {formatFileSize(paper.fileSize)}
                  </span>

                </div>

                <div className="qp-paper-actions">

                  <button
  type="button"
  className="primary-button"
  onClick={() => navigate(`/papers/${paper.id}`)}
>
  <ExternalLink size={17} />
  View PDF
</button>
                  <button
                    className="secondary-button"
                    disabled
                    title="AI analysis will be connected in the next development phase"
                  >
                    <Brain size={17} />
                    AI Analysis
                  </button>

                </div>

              </article>

            ))}

          </div>

        )}

      </section>

      <p className="dsa-muted">

  Your question papers are stored securely
  in your personal AuraOS account.
  Use the examination intelligence workspace
  to analyse repeated questions and
  prepare for examinations.

</p>

        </>

      )}

    </div>
  );
}

export default function QuestionPapers() {

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <QuestionPaperWorkspace
      key={userId}
      userId={userId}
    />
  );
}
