import ProgrammingVideos from "../components/ProgrammingVideos";
import { useEffect, useRef, useState } from "react";
import ProgrammingPractice from "../components/ProgrammingPractice";
import ProgrammingInterview from "../components/ProgrammingInterview";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  NotebookPen,
  Code2,
  Image as ImageIcon,
  Network,
  Layers3,
  Video,
  ListChecks,
  FileText,
  Bot,
  Terminal,
  Briefcase,
  CheckCircle2,
  LoaderCircle,
  Clock,
  Lock,
  
  Trophy,
} from "lucide-react";

import AILearningPanel from "../components/AILearningPanel";
import AITutor from "../components/AITutor";

import {
  getProgrammingLanguage,
} from "../data/programmingRoadmaps";

import {
  getProgrammingProgress,
  completeProgrammingTopic,
  calculateProgrammingProgress,
} from "../services/programmingService";

import type {
  ProgrammingLanguage,
  ProgrammingProgress,
  ProgrammingLearningTab,
} from "../types/programming";

import type {
  LearningType,
} from "../services/aiService";

import { auth } from "../services/firebase";

import "../styles/programming.css";
import "../styles/subjects.css";
import "../styles/ai.css";

const tabs = [
  { id: "learn", name: "Learn", icon: BookOpen },
  { id: "notes", name: "Notes", icon: NotebookPen },
  { id: "examples", name: "Code Examples", icon: Code2 },
  { id: "visual", name: "Visual Cards", icon: ImageIcon },
  { id: "mindmap", name: "Mind Map", icon: Network },
  { id: "cards", name: "Flashcards", icon: Layers3 },
  { id: "videos", name: "YouTube Videos", icon: Video },
  { id: "practice", name: "Practice", icon: Terminal },
  { id: "quiz", name: "Quiz", icon: ListChecks },
  { id: "interview", name: "Interview Questions", icon: Briefcase },
  { id: "revision", name: "Revision", icon: FileText },
  { id: "tutor", name: "AI Tutor", icon: Bot },
] as const;

const learningTypes: Partial<
  Record<ProgrammingLearningTab, LearningType>
> = {
  learn: "overview",
  notes: "notes",
  examples: "examples",
  visual: "visual",
  mindmap: "mindmap",
  cards: "cards",
  quiz: "quiz",
  revision: "revision",
};

export default function ProgrammingTopic() {
  const { languageId, topicId } = useParams();

  const language = getProgrammingLanguage(
    languageId ?? ""
  );

  if (!language || !topicId) {
    return (
      <section className="dashboard-panel empty-state">
        <BookOpen size={35} />

        <h2>Programming concept not found</h2>

        <Link
          to="/programming"
          className="secondary-button"
        >
          <ArrowLeft size={18} />
          Back to Programming
        </Link>
      </section>
    );
  }

  const userId = auth.currentUser?.uid ?? "";

  return (
    <ProgrammingTopicWorkspace
      key={`${userId}:${language.id}:${topicId}`}
      language={language}
      topicId={topicId}
      userId={userId}
    />
  );
}

function ProgrammingTopicWorkspace({
  language,
  topicId,
  userId,
}: {
  language: ProgrammingLanguage;
  topicId: string;
  userId: string;
}) {
  const navigate = useNavigate();

  const [progress, setProgress] =
    useState<ProgrammingProgress | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const [activeTab, setActiveTab] =
    useState<ProgrammingLearningTab>("learn");

  
  const savingRef = useRef(false);

  const module = language.modules.find(
    (item) =>
      item.topics.some(
        (topic) => topic.id === topicId
      )
  );

  const topic = module?.topics.find(
    (item) => item.id === topicId
  );

  const allTopics = language.modules.flatMap(
    (item) => item.topics
  );

  const topicIndex = allTopics.findIndex(
    (item) => item.id === topicId
  );

  const roadmapUrl =
    `/programming/${language.id}`;

  // LOAD PERMANENT PROGRAMMING PROGRESS

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      setLoading(true);
      setError("");

      try {
        if (
          !userId ||
          auth.currentUser?.uid !== userId
        ) {
          throw new Error("Please sign in again.");
        }

        const result =
          await getProgrammingProgress(language.id);

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {
          setProgress(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load programming progress."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, [language.id, userId, reloadKey]);

  const completed =
    progress?.completedTopicIds.includes(topicId) ??
    false;

  const unlocked =
    progress?.started === true &&
    (
      completed ||
      progress.currentTopicId === topicId
    );

  // COMPLETE CONCEPT AND RETURN TO ROADMAP

  async function completeConcept() {
    if (
      savingRef.current ||
      saving ||
      !progress ||
      !unlocked ||
      completed
    ) {
      return;
    }

    if (auth.currentUser?.uid !== userId) {
      setError("Please sign in again.");
      return;
    }

    savingRef.current = true;

    setSaving(true);
    setError("");

    try {
      const result =
        await completeProgrammingTopic(
          language.id,
          topicId
        );

      if (auth.currentUser?.uid !== userId) {
        return;
      }

      setProgress(result);

      navigate(roadmapUrl, {
        state: {
          focusJourney: true,
          completedTopicId: topicId,
          nextTopicId: result.currentTopicId,
        },
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save concept completion."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // INVALID CONCEPT

  if (!module || !topic) {
    return (
      <section className="dashboard-panel empty-state">

        <BookOpen size={35} />

        <h2>Concept unavailable</h2>

        <Link
          to={roadmapUrl}
          className="secondary-button"
        >
          Back to Roadmap
        </Link>

      </section>
    );
  }

  // LOADING STATE

  if (loading) {
    return (
      <div className="analytics-loading">

        <LoaderCircle
          size={38}
          className="loading-spinner"
        />

        <h2>Preparing your learning workspace</h2>

      </div>
    );
  }

  // STORAGE ERROR

  if (!progress) {
    return (
      <section className="dashboard-panel empty-state">

        <h2>Unable to load your progress</h2>

        <p>{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          Try Again
        </button>

        <Link to={roadmapUrl}>
          Back to Roadmap
        </Link>

      </section>
    );
  }

  // PREVENT SKIPPING LOCKED CONCEPTS

  if (!unlocked) {
    return (
      <section className="dashboard-panel empty-state">

        <Lock size={45} />

        <h2>Concept Locked</h2>

        <p>
          Start your journey and complete the previous
          concepts to unlock this topic.
        </p>

        <Link
          to={roadmapUrl}
          className="primary-button"
        >
          Return to Roadmap
          <ArrowRight size={18} />
        </Link>

      </section>
    );
  }

  // PROGRAMMING STORAGE NAMESPACE

  const storageSubjectId =
    `programming:${language.id}`;

  const aiSubject =
    `${language.name} Programming`;

  const learningType =
    learningTypes[activeTab];

  const percentage =
    calculateProgrammingProgress(progress);

  

  return (
    <div className="programming-page">

      {/* BREADCRUMB NAVIGATION */}

      <Link
        to={roadmapUrl}
        className="subject-back"
      >
        <ArrowLeft size={18} />
        {language.name} Roadmap
      </Link>

      {/* CONCEPT HEADER */}

      <header className="programming-lesson-header">

        <div className="programming-lesson-info">

          <div
            className="programming-language-logo"
            style={{
              color: language.color,
              background: `${language.color}18`,
            }}
          >
            {language.symbol}
          </div>

          <div>

            <p className="programming-eyebrow">
              {module.title.toUpperCase()}
            </p>

            <h1>{topic.title}</h1>

            <p>{topic.description}</p>

            <div className="programming-lesson-meta">

              <span>
                <Clock size={15} />
                {topic.estimatedMinutes} minutes
              </span>

              <span>
                {topic.difficulty.toUpperCase()}
              </span>

              <span>
                Concept {topicIndex + 1} of{" "}
                {allTopics.length}
              </span>

            </div>

          </div>

        </div>

        {completed ? (
          <div className="programming-completed-label">

            <CheckCircle2 size={20} />
            Completed

          </div>
        ) : (
          <button
            className="primary-button"
            onClick={() => void completeConcept()}
            disabled={saving}
          >
            {saving ? (
              <LoaderCircle
                size={18}
                className="loading-spinner"
              />
            ) : (
              <CheckCircle2 size={18} />
            )}

            {saving
              ? "Saving Progress..."
              : "Complete & Continue"}

          </button>
        )}

      </header>

      {/* LEARNING JOURNEY PROGRESS */}

      <section className="programming-lesson-progress">

        <div>

          <strong>Your Learning Journey</strong>

          <p>
            {progress.completedTopicIds.length} /{" "}
            {allTopics.length} concepts completed
          </p>

        </div>

        <div className="programming-journey-progress">

          <strong>{percentage}%</strong>

          <div className="programming-progress-track">
            <div
              style={{ width: `${percentage}%` }}
            />
          </div>

        </div>

      </section>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {/* LEARNING TABS */}

      <div className="programming-learning-tabs">

        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              className={
                `programming-learning-tab ` +
                `${activeTab === tab.id ? "active" : ""}`
              }
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
            >

              <Icon
                size={21}
                style={{
                  color:
                    tab.id === "videos"
                      ? "#ef4444"
                      : undefined,
                }}
              />

              <span>{tab.name}</span>

            </button>
          );
        })}

      </div>

      {/* REUSE EXISTING AI LEARNING SYSTEM */}

      {learningType && (
        <AILearningPanel
          key={`${language.id}-${topic.id}-${learningType}`}
          subjectId={storageSubjectId}
          moduleId={module.id}
          topicId={topic.id}
          subject={aiSubject}
          module={module.title}
          topic={topic.title}
          type={learningType}
        />
      )}

      {/* YOUTUBE VIDEO LEARNING */}

      

{activeTab === "videos" && (
  <ProgrammingVideos
    languageId={language.id}
    language={language.name}
    topicId={topic.id}
    topic={topic.title}
    youtubeQuery={topic.youtubeQuery}
  />
)}

      {/* CODING PRACTICE */}

{activeTab === "practice" && (
  <ProgrammingPractice
    languageId={language.id}
    language={language.name}
    topicId={topic.id}
    topic={topic.title}
  />
)}

      {/* INTERVIEW PREPARATION */}

{activeTab === "interview" && (
  <ProgrammingInterview
    languageId={language.id}
    language={language.name}
    topicId={topic.id}
    topic={topic.title}
  />
)}

      {/* PERSONAL AI TUTOR */}

      {activeTab === "tutor" && (
        <AITutor
          subjectId={storageSubjectId}
          moduleId={module.id}
          topicId={topic.id}
          subject={aiSubject}
          topic={topic.title}
        />
      )}

      {/* CURRENT MODULE CONCEPTS */}

      <section className="dashboard-panel">

        <div className="panel-header">

          <div>

            <h2>{module.title}</h2>

            <p>Explore concepts in this module.</p>

          </div>

          <Network size={24} />

        </div>

        <div className="learning-topic-list">

          {module.topics.map((item) => {

            const isCompleted =
              progress.completedTopicIds.includes(
                item.id
              );

            const isCurrent =
              progress.currentTopicId === item.id;

            const canOpen =
              isCompleted || isCurrent;

            if (!canOpen) {
              return (
                <div
                  key={item.id}
                  className="learning-topic-link programming-locked-topic"
                >
                  <Lock size={17} />

                  <span>{item.title}</span>

                </div>
              );
            }

            return (
              <Link
                key={item.id}
                className={
                  `learning-topic-link ` +
                  `${item.id === topic.id ? "active" : ""}`
                }
                to={
                  `/programming/${language.id}` +
                  `/topics/${item.id}`
                }
              >

                {isCompleted ? (
                  <CheckCircle2
                    size={18}
                    color="#22c55e"
                  />
                ) : (
                  <BookOpen size={18} />
                )}

                <span>{item.title}</span>

                <ArrowRight size={16} />

              </Link>
            );
          })}

        </div>

      </section>

      {/* FINAL COMPLETION ACTION */}

      <section className="programming-lesson-footer">

        <div>

          <Trophy size={30} />

          <h2>
            {completed
              ? "Concept Completed!"
              : "Ready for the next concept?"}
          </h2>

          <p>
            Review your learning materials and practice
            before moving forward.
          </p>

        </div>

        {completed ? (
          <Link
            to={roadmapUrl}
            className="primary-button"
            state={{ focusJourney: true }}
          >
            Continue Journey

            <ArrowRight size={18} />

          </Link>
        ) : (
          <button
            className="primary-button"
            disabled={saving}
            onClick={() => void completeConcept()}
          >

            {saving
              ? "Saving..."
              : "Complete Concept & Continue"}

            <ArrowRight size={18} />

          </button>
        )}

      </section>

    </div>
  );
}
