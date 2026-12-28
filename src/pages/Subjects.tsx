
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpRight,
  Upload,
  X,
  LoaderCircle,
  GraduationCap,
  ListChecks,
  ChartNoAxesCombined,
} from "lucide-react";

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  createSubject,
  updateSubject,
  deleteSubject,
  subscribeToSubjects,
} from "../services/subjectService";

import { calculateSubjectProgress } from "../types/subject";

import type {
  Subject,
  SubjectInput,
} from "../types/subject";

import "../styles/subjects.css";

const colors = [
  "#a78bfa",
  "#60a5fa",
  "#34d399",
  "#fbbf24",
  "#f472b6",
  "#f97316",
  "#ef4444",
  "#a1a1aa",
];

function emptySubject(): SubjectInput {
  return {
    name: "",
    code: "",
    credits: 3,
    semester: "1",
    description: "",
    color: colors[0],
    modules: [],
    syllabusText: "",
    syllabusFileName: "",
  };
}

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [semester, setSemester] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState<SubjectInput>(
    emptySubject
  );

  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const unsubscribe = subscribeToSubjects(
      (data) => {
        setSubjects(data);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const filteredSubjects = subjects.filter((subject) => {
    const query = search.toLowerCase().trim();

    const matchesSearch =
      subject.name.toLowerCase().includes(query) ||
      subject.code.toLowerCase().includes(query);

    const matchesSemester =
      semester === "all" ||
      subject.semester === semester;

    return matchesSearch && matchesSemester;
  });

  const totalTopics = subjects.reduce(
    (sum, subject) =>
      sum + calculateSubjectProgress(subject).totalTopics,
    0
  );

  const completedTopics = subjects.reduce(
    (sum, subject) =>
      sum + calculateSubjectProgress(subject).completedTopics,
    0
  );

  const overallProgress =
    totalTopics === 0
      ? 0
      : Math.round((completedTopics / totalTopics) * 100);

  function openCreateModal() {
    setEditingId(null);
    setForm(emptySubject());
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(subject: Subject) {
    setEditingId(subject.id);

    setForm({
      name: subject.name,
      code: subject.code,
      credits: subject.credits,
      semester: subject.semester,
      description: subject.description,
      color: subject.color,
      modules: subject.modules,
      syllabusText: subject.syllabusText,
      syllabusFileName: subject.syllabusFileName,
    });

    setFormError("");
    setModalOpen(true);
  }

  function updateField<K extends keyof SubjectInput>(
    key: K,
    value: SubjectInput[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function handleUpload(file: File) {
    if (
      form.modules.length > 0 &&
      !window.confirm(
        "Uploading a new syllabus will replace existing modules and topic progress. Continue?"
      )
    ) {
      return;
    }

    setParsing(true);
    setFormError("");

    try {
      const {
        extractDocumentText,
        parseSyllabus,
      } = await import("../services/documentParser");

      const text = await extractDocumentText(file);
      const modules = parseSyllabus(text);

      setForm((previous) => ({
        ...previous,
        syllabusText: text,
        syllabusFileName: file.name,
        modules,
      }));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Unable to read the document."
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || parsing) return;

    if (!form.name.trim()) {
      setFormError("Please enter a subject name.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const data: SubjectInput = {
        ...form,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
      };

      if (editingId) {
        await updateSubject(editingId, data);
      } else {
        await createSubject(data);
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Unable to save subject."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(subject: Subject) {
    const confirmed = window.confirm(
      `Delete "${subject.name}" and all its learning progress?`
    );

    if (!confirmed) return;

    try {
      await deleteSubject(subject.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete subject."
      );
    }
  }

  return (
    <motion.div
      className="subjects-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="subjects-heading">
        <div className="page-heading">
          <p className="eyebrow">ACADEMIC WORKSPACE</p>
          <h1>My Subjects</h1>
          <p>
            Organize your academics and track your
            learning journey.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openCreateModal}
        >
          <Plus size={19} />
          Add Subject
        </button>
      </div>

      <div className="subjects-stats">
        <div className="dashboard-panel">
          <GraduationCap size={24} />
          <p>Total Subjects</p>
          <h2>{subjects.length}</h2>
        </div>

        <div className="dashboard-panel">
          <ListChecks size={24} />
          <p>Total Topics</p>
          <h2>{totalTopics}</h2>
        </div>

        <div className="dashboard-panel">
          <ChartNoAxesCombined size={24} />
          <p>Overall Progress</p>
          <h2>{overallProgress}%</h2>
        </div>
      </div>

      <div className="subjects-toolbar">
        <div className="subject-search">
          <Search size={19} />

          <input
            placeholder="Search subjects..."
            aria-label="Search subjects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by semester"
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
        >
          <option value="all">All Semesters</option>

          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={String(i + 1)}>
              Semester {i + 1}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <LoaderCircle className="loading-spinner" />
          <p>Loading your subjects...</p>
        </div>
      ) : filteredSubjects.length === 0 ? (
        <section className="dashboard-panel">
          <div className="empty-state">
            <div className="empty-icon">
              <BookOpen size={35} />
            </div>

            <h3>
              {subjects.length === 0
                ? "No subjects yet"
                : "No matching subjects"}
            </h3>

            <p>
              {subjects.length === 0
                ? "Create your first subject and begin your learning journey."
                : "Try changing your search or semester filter."}
            </p>

            <button
              className="primary-button"
              onClick={openCreateModal}
            >
              <Plus size={18} />
              Add Subject
            </button>
          </div>
        </section>
      ) : (
        <div className="subjects-grid">
          {filteredSubjects.map((subject) => {
            const progress =
              calculateSubjectProgress(subject);

            return (
              <motion.article
                layout
                className="subject-card"
                key={subject.id}
                whileHover={{ y: -3 }}
              >
                <div className="subject-card-top">
                  <div
                    className="subject-icon"
                    style={{
                      color: subject.color,
                      background: `${subject.color}20`,
                    }}
                  >
                    <BookOpen size={25} />
                  </div>

                  <div className="subject-card-actions">
                    <button
                      className="icon-button"
                      title="Edit subject"
                      aria-label={`Edit ${subject.name}`}
                      onClick={() => openEditModal(subject)}
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      className="icon-button delete-subject"
                      title="Delete subject"
                      aria-label={`Delete ${subject.name}`}
                      onClick={() => handleDelete(subject)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                <h2>{subject.name}</h2>

                <p className="subject-meta">
                  {subject.code || "No code"} · Semester{" "}
                  {subject.semester} · {subject.credits} Credits
                </p>

                {subject.description && (
                  <p className="subject-description">
                    {subject.description}
                  </p>
                )}

                <div className="subject-progress">
                  <div className="progress-label">
                    <span>Learning progress</span>
                    <strong>{progress.percentage}%</strong>
                  </div>

                  <div className="subject-progress-track">
                    <div
                      style={{
                        width: `${progress.percentage}%`,
                        background: subject.color,
                      }}
                    />
                  </div>

                  <p>
                    {progress.completedTopics} of{" "}
                    {progress.totalTopics} topics completed
                  </p>
                </div>

                <div className="subject-card-footer">
                  <span>
                    {progress.totalModules} Modules
                  </span>

                  <Link to={`/subjects/${subject.id}`}>
                    Open Subject
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="subject-modal-overlay"
          onClick={() => {
            if (!saving && !parsing) {
              setModalOpen(false);
            }
          }}
        >
          <motion.div
            className="subject-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-modal-title"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="subject-modal-header">
              <div>
                <h2 id="subject-modal-title">
                  {editingId ? "Edit Subject" : "Add Subject"}
                </h2>

                <p>Manage your academic subject.</p>
              </div>

              <button
                className="icon-button"
                aria-label="Close"
                disabled={saving || parsing}
                onClick={() => setModalOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            {formError && (
              <div className="auth-error" role="alert">
                {formError}
              </div>
            )}

            <form
              className="subject-form"
              onSubmit={handleSubmit}
            >
              <label className="subject-field">
                Subject Name
                <input
                  value={form.name}
                  placeholder="Database Management Systems"
                  onChange={(e) =>
                    updateField("name", e.target.value)
                  }
                  required
                  maxLength={150}
                />
              </label>

              <div className="subject-form-row">
                <label className="subject-field">
                  Subject Code

                  <input
                    value={form.code}
                    placeholder="DBMS"
                    onChange={(e) =>
                      updateField("code", e.target.value)
                    }
                    maxLength={30}
                  />
                </label>

                <label className="subject-field">
                  Credits

                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={form.credits}
                    onChange={(e) =>
                      updateField(
                        "credits",
                        Number(e.target.value)
                      )
                    }
                    required
                  />
                </label>
              </div>

              <label className="subject-field">
                Semester

                <select
                  value={form.semester}
                  onChange={(e) =>
                    updateField("semester", e.target.value)
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option
                      key={i + 1}
                      value={String(i + 1)}
                    >
                      Semester {i + 1}
                    </option>
                  ))}
                </select>
              </label>

              <label className="subject-field">
                Description

                <textarea
                  placeholder="About this subject..."
                  value={form.description}
                  rows={3}
                  maxLength={1000}
                  onChange={(e) =>
                    updateField(
                      "description",
                      e.target.value
                    )
                  }
                />
              </label>

              <div className="subject-field">
                Subject Color

                <div className="subject-colors">
                  {colors.map((color) => (
                    <button
                      type="button"
                      key={color}
                      aria-label={`Choose color ${color}`}
                      aria-pressed={form.color === color}
                      className={
                        form.color === color
                          ? "subject-color selected"
                          : "subject-color"
                      }
                      style={{ background: color }}
                      onClick={() =>
                        updateField("color", color)
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="subject-field">
                Upload Syllabus (Optional)

                <label className="syllabus-upload">
                  {parsing ? (
                    <LoaderCircle
                      className="loading-spinner"
                      size={28}
                    />
                  ) : (
                    <Upload size={28} />
                  )}

                  <strong>
                    {parsing
                      ? "Extracting syllabus..."
                      : form.syllabusFileName ||
                        "Choose syllabus document"}
                  </strong>

                  <span>PDF, DOCX or TXT · Max 10 MB</span>

                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    disabled={saving || parsing}
                    onChange={(e) => {
                      const file = e.target.files?.[0];

                      if (file) {
                        void handleUpload(file);
                      }

                      e.target.value = "";
                    }}
                  />
                </label>

                {form.modules.length > 0 && (
                  <p className="syllabus-result">
                    {form.modules.length} modules and{" "}
                    {form.modules.reduce(
                      (sum, module) =>
                        sum + module.topics.length,
                      0
                    )}{" "}
                    topics extracted. Review them after saving.
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="primary-button"
                disabled={saving || parsing}
              >
                {saving ? (
                  <>
                    <LoaderCircle
                      size={18}
                      className="loading-spinner"
                    />
                    Saving...
                  </>
                ) : (
                  editingId
                    ? "Save Changes"
                    : "Create Subject"
                )}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
