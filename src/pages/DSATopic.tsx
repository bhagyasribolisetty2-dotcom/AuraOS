
import {
  useEffect,
  useState,
} from "react";

import {
  Link,
  useParams,
  useNavigate,
} from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  NotebookPen,
  Code2,
  Image,
  Network,
  Layers3,
  BarChart3,
  Workflow,
  Terminal,
  Video,
  ListChecks,
  RefreshCw,
  Bot,
  Clock,
  CheckCircle2,
  Lock,
  LoaderCircle,
  ExternalLink,
  Trophy,
} from "lucide-react";

import {
  dsaModules,
  getDSAConcepts,
} from "../data/dsaRoadmap";

import {
  getDSAProgress,
  completeDSAConcept,
  calculateDSAProgress,
} from "../services/dsaService";

import type {
  DSAProgress,
  DSALearningTab,
} from "../types/dsa";

import type {
  LearningType,
} from "../services/aiService";

import { auth } from "../services/firebase";

import AILearningPanel from "../components/AILearningPanel";
import AITutor from "../components/AITutor";
import DSAProblems from "../components/DSAProblems";

import AchievementCelebration
  from "../components/AchievementCelebration";

import {
  getTodayAdaptiveTarget,
  syncAdaptiveLearningProgress,
} from "../services/adaptiveTargetService";

import type {
  CelebrationData,
} from "../types/achievement";


import "../styles/dsa.css";

// LEARNING TABS

const learningTabs = [
  {
    id: "learn",
    title: "Learn",
    icon: BookOpen,
  },
  {
    id: "notes",
    title: "Notes",
    icon: NotebookPen,
  },
  {
    id: "examples",
    title: "Code Examples",
    icon: Code2,
  },
  {
    id: "visual",
    title: "Visual Cards",
    icon: Image,
  },
  {
    id: "mindmap",
    title: "Mind Map",
    icon: Network,
  },
  {
    id: "cards",
    title: "Flashcards",
    icon: Layers3,
  },
  {
    id: "complexity",
    title: "Complexity",
    icon: BarChart3,
  },
  {
    id: "patterns",
    title: "Patterns",
    icon: Workflow,
  },
  {
    id: "problems",
    title: "LeetCode Practice",
    icon: Terminal,
  },
  {
    id: "videos",
    title: "YouTube",
    icon: Video,
  },
  {
    id: "quiz",
    title: "Quiz",
    icon: ListChecks,
  },
  {
    id: "revision",
    title: "Revision",
    icon: RefreshCw,
  },
  {
    id: "tutor",
    title: "AI Tutor",
    icon: Bot,
  },
] as const;

// MAP TABS TO EXISTING AI CONTENT TYPES

const aiContentTypes: Partial<
  Record<DSALearningTab, LearningType>
> = {
  learn: "overview",
  notes: "notes",
  examples: "examples",
  visual: "visual",
  mindmap: "mindmap",
  cards: "cards",
  complexity: "notes",
  patterns: "notes",
  quiz: "quiz",
  revision: "revision",
};

// FIND CONCEPT AND ITS PARENT TOPIC

function findConceptDetails(
  conceptId: string
) {
  for (const module of dsaModules) {

    for (const topic of module.topics) {

      const concept = topic.concepts.find(
        (item) => item.id === conceptId
      );

      if (concept) {
        return {
          module,
          topic,
          concept,
        };
      }
    }
  }

  return null;
}

// INDIVIDUAL LEARNING WORKSPACE

function DSALearningWorkspace({
  conceptId,
  userId,
}: {
  conceptId: string;
  userId: string;
}) {

  const navigate = useNavigate();

  const details =
    findConceptDetails(conceptId);

  const [activeTab, setActiveTab] =
    useState<DSALearningTab>("learn");

  const [progress, setProgress] =
    useState<DSAProgress | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [completing, setCompleting] =
    useState(false);
    const [celebration, setCelebration] =
  useState<CelebrationData | null>(null);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  // LOAD FIREBASE PROGRESS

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
          throw new Error(
            "Please sign in first."
          );
        }

        const result =
          await getDSAProgress();

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) return;

        setProgress(result);

      } catch (err) {

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load DSA progress."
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

  }, [userId, reloadKey]);

  // INVALID CONCEPT

  if (!details) {
    return (
      <section className="dsa-map-loading">

        <h2>Concept not found</h2>

        <Link
          to="/dsa/roadmap"
          className="primary-button"
        >
          <ArrowLeft size={18} />
          Return to Roadmap
        </Link>

      </section>
    );
  }

  const {
    module,
    topic,
    concept,
  } = details;

  const allConcepts =
    getDSAConcepts();

  const conceptIndex =
    allConcepts.findIndex(
      (item) => item.id === concept.id
    );

  // LOADING STATE

  if (loading) {
    return (
      <div className="dsa-map-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Preparing your learning workspace...</h2>

      </div>
    );
  }

  // ERROR STATE

  if (!progress) {
    return (
      <section className="dsa-map-loading">

        <h2>Unable to load learning progress</h2>

        <p>{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          <RefreshCw size={18} />
          Try Again
        </button>

        <Link to="/dsa/roadmap">
          Return to Roadmap
        </Link>

      </section>
    );
  }

  const isCompleted =
    progress.completedConceptIds.includes(
      concept.id
    );

  const isCurrent =
    progress.currentConceptId === concept.id;

  const isAccessible =
    progress.started &&
    (isCompleted || isCurrent);

  // PREVENT ACCESS TO LOCKED CONCEPTS

  if (!isAccessible) {
    return (
      <section className="dsa-map-loading">

        <Lock size={48} />

        <h2>Concept Locked</h2>

        <p>
          Start your DSA journey and complete
          the previous concepts to unlock this lesson.
        </p>

        <Link
          to="/dsa/roadmap"
          className="primary-button"
        >
          <ArrowLeft size={18} />
          Return to Roadmap
        </Link>

      </section>
    );
  }

  const percentage =
    calculateDSAProgress(progress);

  
// COMPLETE CONCEPT AND AWARD ACHIEVEMENTS

function returnToRoadmap(
  result: DSAProgress
) {

  navigate("/dsa/roadmap", {
    state: {
      focusJourney: true,
      completedConceptId: conceptId,
      nextConceptId:
        result.currentConceptId,
    },
  });
}

async function finishConcept() {

  if (completing || celebration) return;

  setCompleting(true);
  setError("");

  let savedProgress: DSAProgress | null = null;

  try {

    // CREATE TODAY'S TARGET BEFORE
    // COMPLETING THE CONCEPT

    const dailyTarget =
      await getTodayAdaptiveTarget();

    if (
      auth.currentUser?.uid !== userId
    ) return;

    // SAVE ROADMAP CONCEPT COMPLETION

    const result =
      await completeDSAConcept(conceptId);

    savedProgress = result;

    if (
      auth.currentUser?.uid !== userId
    ) return;

    // SYNCHRONIZE DAILY TARGET AND REWARDS

    const rewardResult =
      await syncAdaptiveLearningProgress();

    if (
      auth.currentUser?.uid !== userId
    ) return;

    if (
      rewardResult.target.date !==
      dailyTarget.target.date
    ) {
      throw new Error(
        "The daily target date changed. Please check your DSA Hub."
      );
    }

    // UPDATE LOCAL LEARNING PROGRESS

    setProgress(result);

    // DISPLAY INSTANT ACHIEVEMENT

    if (rewardResult.celebration) {

      setCelebration(
        rewardResult.celebration
      );

      // Remain on this page until
      // the student closes the celebration.

      return;
    }

    // NO NEW REWARD: CONTINUE NORMALLY

    returnToRoadmap(result);

  } catch (err) {

    if (
      auth.currentUser?.uid !== userId
    ) return;

    const message =
      err instanceof Error
        ? err.message
        : "Unable to complete concept.";

    if (savedProgress) {

      setProgress(savedProgress);

      setError(
        "Your concept was saved successfully, " +
        "but rewards could not be synchronized. " +
        "Please open the DSA Hub and refresh your learning progress. " +
        message
      );

    } else {

      setError(message);
    }

  } finally {

    setCompleting(false);
  }
}

// CLOSE CELEBRATION AND CONTINUE

function handleCelebrationClose() {

  setCelebration(null);

  if (progress) {
    returnToRoadmap(progress);
  }
}


  // AI CONTENT CONTEXT

  const subjectName =
    "Data Structures and Algorithms";

  const learningType =
    aiContentTypes[activeTab];

  // SEPARATE AI STORAGE FOR SPECIAL TABS

  const aiTopicId =
    activeTab === "complexity"
      ? `${concept.id}-complexity`
      : activeTab === "patterns"
        ? `${concept.id}-patterns`
        : concept.id;

  const aiTopicTitle =
    activeTab === "complexity"
      ? `${concept.title}: Time and Space Complexity Analysis, Big O, best, average and worst cases where applicable`
      : activeTab === "patterns"
        ? `${concept.title}: Problem-Solving Patterns, recognition techniques, implementation strategies and common mistakes`
        : concept.title;

  return (
    <div className="dsa-page">

      {/* BACK NAVIGATION */}

      <Link
        to="/dsa/roadmap"
        className="subject-back"
      >
        <ArrowLeft size={18} />
        Back to DSA Roadmap
      </Link>

      {/* CONCEPT HEADER */}

      <header className="dsa-learning-header">

        <div className="dsa-eyebrow">

          <Network size={17} />

          {module.title.toUpperCase()}

        </div>

        <div className="dsa-learning-breadcrumb">

          <span>DSA</span>

          <span>/</span>

          <span>{module.title}</span>

          <span>/</span>

          <span>{topic.title}</span>

        </div>

        <h1>{concept.title}</h1>

        <p>{concept.description}</p>

        <div className="dsa-learning-meta">

          <span>
            <BookOpen size={16} />

            Concept {conceptIndex + 1}
            {" "}of {allConcepts.length}
          </span>

          <span>
            <Clock size={16} />

            {concept.estimatedMinutes}
            {" "}minutes
          </span>

          <span>
            {concept.difficulty.toUpperCase()}
          </span>

          {isCompleted ? (

            <span className="dsa-completed-status">
              <CheckCircle2 size={17} />
              Completed
            </span>

          ) : (

            <span className="dsa-current-status">
              Current Concept
            </span>

          )}

        </div>

      </header>

      {/* OVERALL PROGRESS */}

      <section className="dsa-learning-progress-card">

        <div>

          <h3>DSA Mastery Progress</h3>

          <p>
            {progress.completedConceptIds.length}
            {" "}of {allConcepts.length}
            {" "}concepts completed
          </p>

        </div>

        <div className="dsa-journey-progress">

          <strong>{percentage}%</strong>

          <div className="dsa-progress-track">

            <div
              style={{
                width: `${percentage}%`,
              }}
            />

          </div>

        </div>

      </section>

      {/* LEARNING TABS */}

      <nav
        className="dsa-learning-tabs"
        aria-label="DSA learning sections"
      >

        {learningTabs.map((tab) => {

          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"

              aria-pressed={
                activeTab === tab.id
              }

              className={
                `dsa-learning-tab ${
                  activeTab === tab.id
                    ? "active"
                    : ""
                }`
              }

              onClick={() =>
                setActiveTab(tab.id)
              }
            >

              <Icon size={21} />

              <span>{tab.title}</span>

            </button>
          );
        })}

      </nav>

      {/* TAB CONTENT */}

      <section
        className="dsa-learning-content"
        key={activeTab}
      >

        {/* AI GENERATED LEARNING */}

        {learningType && (

          <AILearningPanel
            subjectId="dsa"
            moduleId={module.id}
            topicId={aiTopicId}
            subject={subjectName}
            module={
              `${module.title} - ${topic.title}`
            }
            topic={aiTopicTitle}
            type={learningType}
          />

        )}

        {/* LEETCODE PRACTICE */}

{activeTab === "problems" && (

  <DSAProblems
    topicId={topic.id}
    topicTitle={topic.title}
  />

)}
        {/* YOUTUBE LEARNING */}

        {activeTab === "videos" && (

          <div className="dsa-external-panel">

            <div className="dsa-external-icon youtube">

              <Video size={42} />

            </div>

            <span className="dsa-eyebrow">
              VIDEO LEARNING
            </span>

            <h2>Learn with Video Tutorials</h2>

            <p>
              Watch explanations and practical
              demonstrations of {concept.title}.
            </p>

            <div className="dsa-video-language-grid">

              {[
                "English",
                "Telugu",
                "Hindi",
              ].map((language) => (

                <a
                  key={language}

                  href={
                    "https://www.youtube.com/results?search_query=" +
                    encodeURIComponent(
                      `${concept.youtubeQuery} ${language}`
                    )
                  }

                  target="_blank"
                  rel="noopener noreferrer"

                  className="dsa-video-language-card"
                >

                  <Video size={24} />

                  <h3>{language}</h3>

                  <span>
                    Search Tutorials
                  </span>

                  <ExternalLink size={15} />

                </a>

              ))}

            </div>

          </div>

        )}

        {/* PERSONAL AI TUTOR */}

        {activeTab === "tutor" && (

          <AITutor
            subjectId="dsa"
            moduleId={module.id}
            topicId={concept.id}
            subject={subjectName}
            topic={concept.title}
          />

        )}

      </section>

      {/* ERROR MESSAGE */}

      {error && (

        <div
          className="auth-error"
          role="alert"
        >
          {error}
        </div>

      )}

      {/* COMPLETE CONCEPT */}

      <section className="dsa-completion-card">

        <div className="dsa-completion-info">

          {isCompleted ? (

            <Trophy
              size={38}
              color="#22c55e"
            />

          ) : (

            <CheckCircle2 size={38} />

          )}

          <div>

            <h2>
              {isCompleted
                ? "Concept Completed"
                : "Ready to Continue?"}
            </h2>

            <p>
              {isCompleted
                ? "You can revisit this lesson whenever you need revision."
                : "Complete this concept when you understand the material and are ready for the next lesson."}
            </p>

          </div>

        </div>

        {isCompleted ? (

          <Link
            to="/dsa/roadmap"
            state={{
              focusJourney: true,
            }}
            className="primary-button"
          >
            Return to Roadmap

            <ArrowRight size={18} />
          </Link>

        ) : (

          <button
            type="button"
            className="primary-button"
            disabled={completing}
            onClick={() =>
              void finishConcept()
            }
          >

            {completing ? (

              <LoaderCircle
                size={19}
                className="loading-spinner"
              />

            ) : (

              <CheckCircle2 size={19} />

            )}

            {completing
              ? "Saving Progress..."
              : "Complete Concept & Continue"}

            <ArrowRight size={18} />

          </button>

        )}

      </section>
      {/* INSTANT ACHIEVEMENT CELEBRATION */}

{celebration && (
  <AchievementCelebration
    celebration={celebration}
    onClose={handleCelebrationClose}
  />
)}

    </div>
  );
}

// MAIN PAGE

export default function DSATopic() {

  const { conceptId } = useParams();

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <DSALearningWorkspace
      key={`${userId}:${conceptId}`}
      userId={userId}
      conceptId={conceptId ?? ""}
    />
  );
}
