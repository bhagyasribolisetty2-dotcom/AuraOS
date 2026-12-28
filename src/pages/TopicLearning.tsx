
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ArrowLeft,
  BookOpen,
  NotebookPen,
  Layers3,
  Network,
  Video,
  ListChecks,
  Bot,
  CheckCircle2,
  Circle,
  LoaderCircle,
  Save,
  ExternalLink,
  Lightbulb,
  FileText,
  Image as ImageIcon,
} from "lucide-react";

import {
  getSubject,
  setTopicCompletion,
  updateTopicNotes,
} from "../services/subjectService";

import type { Subject } from "../types/subject";
import type { LearningType } from "../services/aiService";

import AILearningPanel from "../components/AILearningPanel";
import AITutor from "../components/AITutor";

import "../styles/subjects.css";
import "../styles/ai.css";

const tabs = [
  { name: "Overview", icon: BookOpen },
  { name: "Notes", icon: NotebookPen },
  { name: "Flashcards", icon: Layers3 },
  { name: "Visual Cards", icon: ImageIcon },
  { name: "Mind Map", icon: Network },
  { name: "Examples", icon: Lightbulb },
  { name: "Videos", icon: Video },
  { name: "Quiz", icon: ListChecks },
  { name: "Revision", icon: FileText },
  { name: "AI Tutor", icon: Bot },
];

const learningTypes: Partial<Record<string, LearningType>> = {
  Overview: "overview",
  Notes: "notes",
  Flashcards: "cards",
  "Visual Cards": "visual",
  "Mind Map": "mindmap",
  Examples: "examples",
  Quiz: "quiz",
  Revision: "revision",
};

export default function TopicLearning() {
  const { subjectId, moduleId, topicId } = useParams();

  const [subject, setSubject] = useState<Subject | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("Overview");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTopic() {
      setLoading(true);
      setError("");
      setMessage("");
      setActiveTab("Overview");

      try {
        if (!subjectId) {
          throw new Error("Subject not found.");
        }

        const data = await getSubject(subjectId);

        if (!active) return;

        setSubject(data);

        const module = data?.modules.find(
          (item) => item.id === moduleId
        );

        const topic = module?.topics.find(
          (item) => item.id === topicId
        );

        setNotes(topic?.notes || "");
      } catch (err) {
        if (active) {
          setSubject(null);

          setError(
            err instanceof Error
              ? err.message
              : "Unable to load topic."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadTopic();

    return () => {
      active = false;
    };
  }, [subjectId, moduleId, topicId]);

  const module = subject?.modules.find(
    (item) => item.id === moduleId
  );

  const topic = module?.topics.find(
    (item) => item.id === topicId
  );

  const learningType = learningTypes[activeTab];

  async function toggleCompletion() {
    if (
      !subjectId ||
      !moduleId ||
      !topicId ||
      !topic ||
      saving
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await setTopicCompletion(
        subjectId,
        moduleId,
        topicId,
        !topic.completed
      );

      setSubject(await getSubject(subjectId));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update completion."
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    if (
      !subjectId ||
      !moduleId ||
      !topicId ||
      saving
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await updateTopicNotes(
        subjectId,
        moduleId,
        topicId,
        notes
      );

      setMessage("Your notes have been saved.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save notes."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="empty-state">
        <LoaderCircle className="loading-spinner" />

        <p>Preparing your learning workspace...</p>
      </div>
    );
  }

  if (!subject || !module || !topic) {
    return (
      <section className="dashboard-panel empty-state">
        <BookOpen size={36} />

        <h2>Topic unavailable</h2>

        <p>
          {error || "This topic could not be found."}
        </p>

        <Link
          to={
            subjectId
              ? `/subjects/${subjectId}`
              : "/subjects"
          }
          className="secondary-button"
        >
          <ArrowLeft size={18} />
          Back to Subjects
        </Link>
      </section>
    );
  }

  const youtubeQuery = encodeURIComponent(
    `${subject.name} ${topic.title} explained`
  );

  return (
    <div className="topic-learning-page">

      {/* BACK NAVIGATION */}

      <Link
        to={`/subjects/${subject.id}`}
        className="subject-back"
      >
        <ArrowLeft size={18} />
        {subject.name}
      </Link>

      {/* TOPIC HEADER */}

      <div className="learning-header">
        <div className="page-heading">
          <p className="eyebrow">
            {module.title}
          </p>

          <h1>{topic.title}</h1>

          <p>Your personal AI-powered learning workspace.</p>
        </div>

        <button
          className="primary-button"
          onClick={toggleCompletion}
          disabled={saving}
        >
          {topic.completed ? (
            <CheckCircle2 size={19} />
          ) : (
            <Circle size={19} />
          )}

          {topic.completed
            ? "Completed"
            : "Mark Complete"}
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {/* LEARNING NAVIGATION */}

      <div className="learning-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.name}
              className={
                activeTab === tab.name
                  ? "learning-tab active"
                  : "learning-tab"
              }
              onClick={() => setActiveTab(tab.name)}
            >
              <Icon size={18} />
              {tab.name}
            </button>
          );
        })}
      </div>

      {/* AI LEARNING CONTENT */}

      {learningType && (
        <AILearningPanel
  key={`${topic.id}-${learningType}`}
  subjectId={subject.id}
  moduleId={module.id}
  topicId={topic.id}
  subject={subject.name}
  module={module.title}
  topic={topic.title}
  type={learningType}
/>
      )}

      {/* PERSONAL STUDY NOTES */}

      {activeTab === "Notes" && (
        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <h2>Personal Study Notes</h2>

              <p>
                Capture your understanding of this topic.
              </p>
            </div>

            <NotebookPen size={23} />
          </div>

          <textarea
            className="topic-notes-editor"
            value={notes}
            maxLength={20000}
            onChange={(event) => {
              setNotes(event.target.value);
              setMessage("");
            }}
            placeholder="Start writing your study notes here..."
          />

          {message && (
            <p
              className="learning-success"
              role="status"
            >
              {message}
            </p>
          )}

          <button
            className="primary-button"
            onClick={saveNotes}
            disabled={saving}
          >
            <Save size={18} />

            {saving ? "Saving..." : "Save Notes"}
          </button>
        </section>
      )}

      {/* VIDEO LEARNING */}

      {activeTab === "Videos" && (
        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <h2>Video Learning Resources</h2>

              <p>
                Find video explanations for this topic.
              </p>
            </div>

            <Video size={24} />
          </div>

          <div className="empty-state">
            <Video size={45} />

            <h3>{topic.title}</h3>

            <p>
              Explore relevant educational videos
              on YouTube.
            </p>

            <a
              href={`https://www.youtube.com/results?search_query=${youtubeQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              className="primary-button"
            >
              Find Video Lessons
              <ExternalLink size={17} />
            </a>
          </div>
        </section>
      )}

      {/* AURA AI TUTOR */}

      {activeTab === "AI Tutor" && (
        <AITutor
  subjectId={subject.id}
  moduleId={module.id}
  topicId={topic.id}
  subject={subject.name}
  topic={topic.title}
/>
      )}

      {/* MODULE TOPIC NAVIGATION */}

      <section className="dashboard-panel">
        <div className="panel-header">
          <div>
            <h2>Module Topics</h2>

            <p>
              Continue learning other topics in this module.
            </p>
          </div>
        </div>

        <div className="learning-topic-list">
          {module.topics.map((item) => (
            <Link
              key={item.id}
              className={`learning-topic-link ${
                item.id === topic.id ? "active" : ""
              }`}
              to={`/subjects/${subject.id}/modules/${module.id}/topics/${item.id}`}
            >
              {item.completed ? (
                <CheckCircle2 size={18} />
              ) : (
                <Circle size={18} />
              )}

              <span>{item.title}</span>
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}
