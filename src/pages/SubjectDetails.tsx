
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Plus,
  Pencil,
  Trash2,
  LoaderCircle,
  FileText,
} from "lucide-react";

import {
  getSubject,
  updateModules,
  setTopicCompletion,
} from "../services/subjectService";

import { calculateSubjectProgress } from "../types/subject";

import type {
  Subject,
  SubjectModule,
} from "../types/subject";

import "../styles/subjects.css";

export default function SubjectDetails() {
  const { subjectId } = useParams();

  const [subject, setSubject] = useState<Subject | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [reorganizing, setReorganizing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSubject() {
      if (!subjectId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const data = await getSubject(subjectId);

        if (!active) return;

        setSubject(data);

        if (data) {
          setExpanded(data.modules.map((module) => module.id));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load subject."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSubject();

    return () => {
      active = false;
    };
  }, [subjectId]);

  async function saveModules(modules: SubjectModule[]) {
    if (!subject || saving) return;

    setSaving(true);
    setError("");

    try {
      await updateModules(subject.id, modules);

      setSubject((previous) =>
        previous ? { ...previous, modules } : previous
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save changes."
      );
    } finally {
      setSaving(false);
    }
  }

  
async function reorganizeSyllabus() {
  if (!subject || saving || reorganizing) return;

  if (!subject.syllabusText.trim()) {
    setError("No syllabus text is available.");
    return;
  }

  const confirmed = window.confirm(
    "Reorganize this syllabus? Existing modules, " +
    "topic notes and completion progress will be replaced."
  );

  if (!confirmed) return;

  setReorganizing(true);
  setError("");

  try {
    const { parseSyllabus } = await import(
      "../services/documentParser"
    );

    const modules = parseSyllabus(
      subject.syllabusText
    );

    const approved = window.confirm(
      `${modules.length} modules and ${
        modules.reduce(
          (total, module) =>
            total + module.topics.length,
          0
        )
      } topics identified.\n\nSave this structure?`
    );

    if (!approved) return;

    await updateModules(subject.id, modules);

    setSubject((previous) =>
      previous
        ? { ...previous, modules }
        : previous
    );

    setExpanded(
      modules.map((module) => module.id)
    );
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to reorganize syllabus."
    );
  } finally {
    setReorganizing(false);
  }
}

  function toggleModule(moduleId: string) {
    setExpanded((previous) =>
      previous.includes(moduleId)
        ? previous.filter((id) => id !== moduleId)
        : [...previous, moduleId]
    );
  }

  async function addModule() {
    if (!subject || saving) return;

    const title = window.prompt("Enter module name:");

    if (!title?.trim()) return;

    const module: SubjectModule = {
      id: crypto.randomUUID(),
      title: title.trim(),
      topics: [],
    };

    await saveModules([...subject.modules, module]);

    setExpanded((previous) => [...previous, module.id]);
  }

  async function renameModule(moduleId: string) {
    if (!subject || saving) return;

    const module = subject.modules.find(
      (item) => item.id === moduleId
    );

    if (!module) return;

    const title = window.prompt(
      "Edit module name:",
      module.title
    );

    if (!title?.trim()) return;

    await saveModules(
      subject.modules.map((item) =>
        item.id === moduleId
          ? { ...item, title: title.trim() }
          : item
      )
    );
  }

  async function removeModule(moduleId: string) {
    if (!subject || saving) return;

    if (!window.confirm(
      "Delete this module and all its topics?"
    )) return;

    await saveModules(
      subject.modules.filter(
        (module) => module.id !== moduleId
      )
    );
  }

  async function addTopic(moduleId: string) {
    if (!subject || saving) return;

    const title = window.prompt("Enter topic name:");

    if (!title?.trim()) return;

    await saveModules(
      subject.modules.map((module) =>
        module.id === moduleId
          ? {
              ...module,
              topics: [
                ...module.topics,
                {
                  id: crypto.randomUUID(),
                  title: title.trim(),
                  description: "",
                  completed: false,
                  notes: "",
                },
              ],
            }
          : module
      )
    );
  }

  async function renameTopic(
    moduleId: string,
    topicId: string
  ) {
    if (!subject || saving) return;

    const module = subject.modules.find(
      (item) => item.id === moduleId
    );

    const topic = module?.topics.find(
      (item) => item.id === topicId
    );

    if (!topic) return;

    const title = window.prompt(
      "Edit topic name:",
      topic.title
    );

    if (!title?.trim()) return;

    await saveModules(
      subject.modules.map((item) =>
        item.id === moduleId
          ? {
              ...item,
              topics: item.topics.map((current) =>
                current.id === topicId
                  ? { ...current, title: title.trim() }
                  : current
              ),
            }
          : item
      )
    );
  }

  async function removeTopic(
    moduleId: string,
    topicId: string
  ) {
    if (!subject || saving) return;

    if (!window.confirm("Delete this topic?")) return;

    await saveModules(
      subject.modules.map((module) =>
        module.id === moduleId
          ? {
              ...module,
              topics: module.topics.filter(
                (topic) => topic.id !== topicId
              ),
            }
          : module
      )
    );
  }

  async function toggleTopic(
    moduleId: string,
    topicId: string,
    completed: boolean
  ) {
    if (!subject || saving) return;

    setSaving(true);
    setError("");

    try {
      await setTopicCompletion(
        subject.id,
        moduleId,
        topicId,
        completed
      );

      const updated = await getSubject(subject.id);
      setSubject(updated);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update topic."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="empty-state">
        <LoaderCircle className="loading-spinner" />
        <p>Loading your subject...</p>
      </div>
    );
  }

  if (!subject) {
    return (
      <section className="dashboard-panel empty-state">
        <BookOpen size={36} />
        <h2>Subject unavailable</h2>
        <p>{error || "This subject could not be found."}</p>

        <Link to="/subjects" className="secondary-button">
          <ArrowLeft size={18} />
          Back to Subjects
        </Link>
      </section>
    );
  }

  const progress = calculateSubjectProgress(subject);

  return (
    <div className="subject-details-page">

      <Link to="/subjects" className="subject-back">
        <ArrowLeft size={19} />
        Back to Subjects
      </Link>

      <section className="subject-details-header">
        <div
          className="subject-icon"
          style={{
            background: `${subject.color}20`,
            color: subject.color,
          }}
        >
          <BookOpen size={30} />
        </div>

        <div className="page-heading">
          <p className="eyebrow">ACADEMIC WORKSPACE</p>
          <h1>{subject.name}</h1>
          <p>
            {subject.code || "No code"} · Semester{" "}
            {subject.semester} · {subject.credits} Credits
          </p>
        </div>
      </section>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      <section className="dashboard-panel">

        <div className="panel-header">
          <div>
            <h2>Overall Learning Progress</h2>
            <p>Track your syllabus completion.</p>
          </div>

          <h2>{progress.percentage}%</h2>
        </div>

        <div className="subject-progress-track">
          <div
            style={{
              width: `${progress.percentage}%`,
              background: subject.color,
            }}
          />
        </div>

        <div className="subject-progress-summary">
          <span>
            {progress.completedTopics} / {progress.totalTopics}
            {" "}Topics completed
          </span>

          <span>
            {progress.completedModules} / {progress.totalModules}
            {" "}Modules completed
          </span>
        </div>

      </section>

      <div className="module-section-heading">
        <div>
          <h2>Syllabus Modules</h2>
          <p>Organize and complete your learning topics.</p>
        </div>

        <button
          className="primary-button"
          onClick={addModule}
          disabled={saving}
        >
          <Plus size={18} />
          Add Module
        </button>
      </div>

      {subject.modules.length === 0 && (
        <section className="dashboard-panel empty-state">
          <FolderOpen size={36} />
          <h3>No modules yet</h3>
          <p>Add your first module to start learning.</p>
        </section>
      )}

      {subject.modules.map((module) => {
        const completed = module.topics.filter(
          (topic) => topic.completed
        ).length;

        const percentage = module.topics.length
          ? Math.round(
              completed / module.topics.length * 100
            )
          : 0;

        const isExpanded = expanded.includes(module.id);

        return (
          <section
            key={module.id}
            className="module-card"
          >
            <div className="module-header">

              <button
                className="module-toggle"
                onClick={() => toggleModule(module.id)}
                aria-expanded={isExpanded}
              >
                <FolderOpen
                  size={24}
                  style={{ color: subject.color }}
                />

                <div>
                  <h3>{module.title}</h3>
                  <p>
                    {completed}/{module.topics.length}
                    {" "}Topics completed · {percentage}%
                  </p>
                </div>

                {isExpanded
                  ? <ChevronUp size={20} />
                  : <ChevronDown size={20} />}
              </button>

              <button
                className="icon-button"
                aria-label="Edit module"
                onClick={() => renameModule(module.id)}
                disabled={saving}
              >
                <Pencil size={17} />
              </button>

              <button
                className="icon-button delete-subject"
                aria-label="Delete module"
                onClick={() => removeModule(module.id)}
                disabled={saving}
              >
                <Trash2 size={17} />
              </button>
            </div>

            <div className="subject-progress-track">
              <div
                style={{
                  width: `${percentage}%`,
                  background: subject.color,
                }}
              />
            </div>

            {isExpanded && (
              <div className="module-topics">

                {module.topics.map((topic) => (
                  <div className="topic-row" key={topic.id}>

                    <input
                      type="checkbox"
                      aria-label={`Complete ${topic.title}`}
                      checked={topic.completed}
                      disabled={saving}
                      onChange={(event) =>
                        toggleTopic(
                          module.id,
                          topic.id,
                          event.target.checked
                        )
                      }
                    />

                   
<Link
  to={`/subjects/${subject.id}/modules/${module.id}/topics/${topic.id}`}
  className={
    topic.completed
      ? "topic-title completed-topic topic-learning-link"
      : "topic-title topic-learning-link"
  }
>
  {topic.title}
</Link>

<Link
  to={`/subjects/${subject.id}/modules/${module.id}/topics/${topic.id}`}
  className="icon-button"
  title="Start learning"
  aria-label={`Learn ${topic.title}`}
>
  <BookOpen size={18} />
</Link>


                    <button
                      className="icon-button"
                      aria-label="Edit topic"
                      disabled={saving}
                      onClick={() =>
                        renameTopic(module.id, topic.id)
                      }
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      className="icon-button delete-subject"
                      aria-label="Delete topic"
                      disabled={saving}
                      onClick={() =>
                        removeTopic(module.id, topic.id)
                      }
                    >
                      <Trash2 size={15} />
                    </button>

                  </div>
                ))}

                <button
                  className="secondary-button"
                  onClick={() => addTopic(module.id)}
                  disabled={saving}
                >
                  <Plus size={16} />
                  Add Topic
                </button>

              </div>
            )}
          </section>
        );
      })}

      {subject.syllabusText && (
        <section className="dashboard-panel">

          <div className="panel-header">
            <div>
              <h2>Original Syllabus Text</h2>
              <p>{subject.syllabusFileName}</p>
            </div>

            <FileText size={22} />
          </div>

         
<div className="syllabus-actions">
  <button
    className="secondary-button"
    onClick={() => setShowSyllabus(!showSyllabus)}
  >
    <FileText size={18} />

    {showSyllabus
      ? "Hide Syllabus"
      : "View Syllabus"}
  </button>

  <button
    className="primary-button"
    onClick={reorganizeSyllabus}
    disabled={saving || reorganizing}
  >
    {reorganizing ? (
      <>
        <LoaderCircle
          size={18}
          className="loading-spinner"
        />
        Reorganizing...
      </>
    ) : (
      <>
        Reorganize Syllabus
      </>
    )}
  </button>
</div>


          {showSyllabus && (
            <pre className="syllabus-text">
              {subject.syllabusText}
            </pre>
          )}

        </section>
      )}

    </div>
  );
}
