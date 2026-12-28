
import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  Flame,
  Trophy,
  Zap,
  Target,
  BookOpen,
  Code2,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Lock,
} from "lucide-react";

import {
  syncAdaptiveLearningProgress,
  completeAdaptivePracticeTask,
} from "../services/adaptiveTargetService";

import type {
  AdaptiveTargetResult,
} from "../services/adaptiveTargetService";

import type {
  CelebrationData,
} from "../types/achievement";

import {
  getTodayDate,
} from "../services/achievementService";

import {
  streakAchievements,
  getStudentLevel,
  getLevelTitle,
  getLevelProgress,
} from "../data/achievements";

import { auth } from "../services/firebase";

import AchievementCelebration
  from "./AchievementCelebration";

import "../styles/dsa.css";
import "../styles/achievements.css";

function AdaptiveWorkspace({
  userId,
  date,
}: {
  userId: string;
  date: string;
}) {

  const [data, setData] =
    useState<AdaptiveTargetResult | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [celebration, setCelebration] =
    useState<CelebrationData | null>(null);

  const savingRef = useRef(false);

  // LOAD AND SYNCHRONIZE TODAY'S TARGET

  useEffect(() => {

    let cancelled = false;

    async function loadTarget() {

      setLoading(true);
      setError("");

      try {

        const result =
          await syncAdaptiveLearningProgress();

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) {
          return;
        }

        setData(result);

        if (result.celebration) {
          setCelebration(result.celebration);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load today's target."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadTarget();

    return () => {
      cancelled = true;
    };

  }, [userId, date, reload]);

  // COMPLETE A PRACTICE QUESTION

  async function finishProblem(
    problemId: string
  ) {

    if (!data || savingRef.current) {
      return;
    }

    const confirmed = window.confirm(
      "Have you completed this question successfully on LeetCode?"
    );

    if (!confirmed) return;

    savingRef.current = true;

    setSaving(true);
    setError("");

    try {

      const result =
        await completeAdaptivePracticeTask(
          problemId,
          data.target.date
        );

      if (
        auth.currentUser?.uid !== userId
      ) {
        return;
      }

      setData(result);

      if (result.celebration) {
        setCelebration(result.celebration);
      }

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save completion."
      );

    } finally {

      savingRef.current = false;

      setSaving(false);
    }
  }

  // LOADING STATE

  if (loading) {

    return (
      <section className="dsa-panel">

        <LoaderCircle
          size={32}
          className="loading-spinner"
        />

        <h2>Preparing Your Daily Target</h2>

        <p>Checking your learning progress...</p>

      </section>
    );
  }

  // ERROR STATE

  if (!data) {

    return (
      <section className="dsa-panel">

        <h2>Personalized Daily Target</h2>

        <p role="alert">{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReload((value) => value + 1)
          }
        >
          <RefreshCw size={17} />
          Try Again
        </button>

      </section>
    );
  }

  const { target, profile } = data;

  const completedCount =
    target.learningTasks.filter(
      (task) => task.completed
    ).length +
    target.practiceTasks.filter(
      (task) => task.completed
    ).length;

  const percentage =
    target.totalTasks > 0
      ? Math.round(
          completedCount /
          target.totalTasks *
          100
        )
      : 0;

  const level =
    getStudentLevel(profile.totalXP);

  const unlockedIds = new Set(
    profile.unlockedAchievements.map(
      (item) => item.achievementId
    )
  );

  const nextAchievement =
    streakAchievements.find(
      (item) => !unlockedIds.has(item.id)
    );

  const nextLearningTask =
    target.learningTasks.find(
      (task) => !task.completed
    );

  return (
    <section className="dsa-panel aura-daily-challenge">

      {/* HEADER */}

      <div className="dsa-panel-heading">

        <div>

          <span className="dsa-eyebrow">
            {target.date}
          </span>

          <h2>Personalized Daily Target</h2>

          <p>

            {target.type === "learning"
              ? "Build your foundation through learning."
              : target.type === "mixed"
                ? "Learn new concepts and practise completed topics."
                : "Strengthen your problem-solving skills."}

          </p>

        </div>

        <Flame
          size={36}
          color="#f97316"
          className={
            profile.currentStreak > 0
              ? "aura-streak-flame"
              : ""
          }
        />

      </div>

      {/* REWARD STATISTICS */}

      <div className="aura-daily-reward-grid">

        <article>
          <Flame size={27} color="#f97316" />
          <strong>{profile.currentStreak}</strong>
          <span>Current Streak</span>
        </article>

        <article>
          <Trophy size={27} color="#eab308" />
          <strong>{profile.longestStreak}</strong>
          <span>Longest Streak</span>
        </article>

        <article>
          <Zap size={27} color="#eab308" />
          <strong>
            {profile.totalXP.toLocaleString()}
          </strong>
          <span>Total XP</span>
        </article>

        <article>
          <Target size={27} color="#22c55e" />
          <strong>
            {profile.totalCompletedDays}
          </strong>
          <span>Completed Days</span>
        </article>

      </div>

      {/* STUDENT LEVEL */}

      <div className="aura-level-card">

        <div className="aura-level-heading">

          <Trophy size={36} color="#eab308" />

          <div>
            <span>LEVEL {level}</span>
            <h3>{getLevelTitle(level)}</h3>
          </div>

        </div>

        <div className="aura-level-progress">

          <div
            style={{
              width:
                `${getLevelProgress(profile.totalXP)}%`,
            }}
          />

        </div>

        <div className="aura-level-caption">

          <span>
            {profile.totalXP % 500}/500 XP
          </span>

          <span>
            {500 - profile.totalXP % 500}
            {" "}XP to next level
          </span>

        </div>

      </div>

      {/* DAILY PROGRESS */}

      <div className="aura-daily-target">

        <div className="aura-target-heading">

          <div>

            <h3>Today's Progress</h3>

            <p>
              {completedCount} of
              {" "}{target.totalTasks}
              {" "}activities completed
            </p>

          </div>

          <strong>{percentage}%</strong>

        </div>

        <div className="dsa-progress-track">

          <div
            style={{
              width: `${percentage}%`,
            }}
          />

        </div>

      </div>

      {/* LEARNING AND PRACTICE TASKS */}

      <div className="dsa-daily-grid">

        {target.learningTasks.map((task) => {

          const available =
            task.completed ||
            task.conceptId ===
              nextLearningTask?.conceptId;

          return (

            <article
              key={`learning-${task.conceptId}`}
              className={
                `dsa-daily-card aura-daily-problem ${
                  task.completed ? "completed" : ""
                }`
              }
              style={{
                borderTopColor: "#60a5fa",
              }}
            >

              <div className="aura-problem-top">

                <span
                  className="dsa-difficulty"
                  style={{ color: "#60a5fa" }}
                >
                  LEARNING
                </span>

                {task.completed
                  ? <CheckCircle2 color="#22c55e" />
                  : <BookOpen color="#60a5fa" />}

              </div>

              <h3>{task.title}</h3>

              <p>
                {task.estimatedMinutes} minutes
              </p>

              <span className="aura-problem-xp">
                <Zap size={15} />
                Up to 20 XP
              </span>

              {task.completed && (

                <p style={{ color: "#22c55e" }}>
                  Concept Completed
                </p>

              )}

              {available ? (

                <Link
                  to={`/dsa/topics/${task.conceptId}`}
                  className="primary-button"
                >

                  <BookOpen size={16} />

                  {task.completed
                    ? "Revise Concept"
                    : "Start Learning"}

                </Link>

              ) : (

                <button
                  disabled
                  className="secondary-button"
                >
                  <Lock size={16} />
                  Complete Previous Concept
                </button>

              )}

            </article>
          );
        })}

        {target.practiceTasks.map((task) => {

          const color =
            task.difficulty === "easy"
              ? "#22c55e"
              : task.difficulty === "medium"
                ? "#eab308"
                : "#ef4444";

          const xp =
            task.difficulty === "easy"
              ? 10
              : task.difficulty === "medium"
                ? 20
                : 30;

          return (

            <article
              key={`practice-${task.problemId}`}
              className={
                `dsa-daily-card aura-daily-problem ${
                  task.completed ? "completed" : ""
                }`
              }
              style={{ borderTopColor: color }}
            >

              <div className="aura-problem-top">

                <span
                  className="dsa-difficulty"
                  style={{ color }}
                >
                  {task.difficulty.toUpperCase()}
                </span>

                {task.completed
                  ? <CheckCircle2 color="#22c55e" />
                  : <Code2 color={color} />}

              </div>

              <h3>{task.title}</h3>

              <p>
                {task.purpose.replaceAll("-", " ")}
              </p>

              <span className="aura-problem-xp">
                <Zap size={15} />
                Up to {xp} XP
              </span>

              <a
                href={task.url}
                target="_blank"
                rel="noopener noreferrer"
                className="secondary-button"
              >

                {task.completed
                  ? "Revise on LeetCode"
                  : "Solve on LeetCode"}

                <ExternalLink size={15} />

              </a>

              <button
                disabled={task.completed || saving}
                className={
                  task.completed
                    ? "aura-completed-button"
                    : "primary-button"
                }
                onClick={() =>
                  void finishProblem(task.problemId)
                }
              >

                <CheckCircle2 size={17} />

                {task.completed
                  ? "Completed"
                  : saving
                    ? "Saving..."
                    : "Mark as Solved"}

              </button>

            </article>
          );
        })}

      </div>

      {/* EMPTY TARGET */}

      {target.totalTasks === 0 && (

        <div className="aura-daily-success">

          <BookOpen size={35} />

          <div>

            <h3>No Eligible Activities Available</h3>

            <p>
              Continue exploring your roadmap.
              No unfamiliar questions will be assigned.
            </p>

          </div>

        </div>

      )}

      {/* DAILY SUCCESS */}

      {target.completed && (

        <div className="aura-daily-success">

          <Trophy size={42} color="#eab308" />

          <div>

            <h3>Daily Target Completed!</h3>

            <p>
              Every completed activity brings
              you closer to your goals.
            </p>

          </div>

        </div>

      )}

      {/* NEXT ACHIEVEMENT */}

      {nextAchievement && (

        <div className="aura-next-achievement">

          <div className="aura-next-trophy">

            <span>{nextAchievement.icon}</span>

            <Lock size={15} />

          </div>

          <div className="aura-next-achievement-info">

            <span>NEXT ACHIEVEMENT</span>

            <h3>{nextAchievement.title}</h3>

            <p>{nextAchievement.description}</p>

            <div className="dsa-progress-track">

              <div
                style={{
                  width: `${
                    Math.min(
                      profile.currentStreak /
                      nextAchievement.requiredStreak *
                      100,
                      100
                    )
                  }%`,
                }}
              />

            </div>

            <small>
              {profile.currentStreak}/
              {nextAchievement.requiredStreak}
              {" "}consecutive days
            </small>

          </div>

          <strong>
            +{nextAchievement.xpReward} XP
          </strong>

        </div>

      )}

      {/* REFRESH PROGRESS */}

      <button
        className="secondary-button"
        disabled={saving}
        onClick={() =>
          setReload((value) => value + 1)
        }
      >
        <RefreshCw size={17} />
        Refresh Learning Progress
      </button>

      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}

      <p className="dsa-muted">
        Your daily activities are personalized
        according to completed roadmap concepts.
        Targets renew at midnight IST.
        LeetCode completion is self-reported.
      </p>

      {/* INSTANT ACHIEVEMENTS */}

      {celebration && (

        <AchievementCelebration
          celebration={celebration}
          onClose={() => setCelebration(null)}
        />

      )}

    </section>
  );
}

// AUTOMATIC DAILY RESET

export default function DSADailyChallenge() {

  const [date, setDate] =
    useState(getTodayDate());

  const userId =
    auth.currentUser?.uid ?? "";

  useEffect(() => {

    const timer = window.setInterval(
      () => setDate(getTodayDate()),
      10000
    );

    return () =>
      window.clearInterval(timer);

  }, []);

  return (
    <AdaptiveWorkspace
      key={`${userId}:${date}`}
      userId={userId}
      date={date}
    />
  );
}
