
import {
  useEffect,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  Trophy,
  Crown,
  Flame,
  Zap,
  Target,
  Lock,
  CheckCircle2,
  CalendarDays,
  ArrowRight,
  RefreshCw,
  LoaderCircle,
  History,
  Award,
} from "lucide-react";

import {
  getAchievementDashboard,
} from "../services/achievementHistoryService";

import type {
  AchievementDashboardData,
} from "../services/achievementHistoryService";

import {
  streakAchievements,
  getAchievement,
  getStudentLevel,
  getLevelTitle,
  getLevelProgress,
} from "../data/achievements";

import {
  getTodayDate,
} from "../services/achievementService";

import { auth } from "../services/firebase";

import "../styles/dsa.css";
import "../styles/achievements.css";

type AchievementFilter =
  | "all"
  | "unlocked"
  | "locked";

const rarityColors = {
  bronze: "#cd7f32",
  silver: "#94a3b8",
  gold: "#eab308",
  platinum: "#60a5fa",
  legendary: "#a855f7",
};

function formatDate(date: string): string {

  return new Date(date).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }
  );
}

function AchievementWorkspace({
  userId,
}: {
  userId: string;
}) {

  const [data, setData] =
    useState<AchievementDashboardData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [filter, setFilter] =
    useState<AchievementFilter>("all");

  const [reload, setReload] =
    useState(0);

  const [date, setDate] =
    useState(getTodayDate());

  // REFRESH DATE AT MIDNIGHT

  useEffect(() => {

    const timer = window.setInterval(
      () => setDate(getTodayDate()),
      10000
    );

    return () =>
      window.clearInterval(timer);

  }, []);

  // LOAD FIREBASE ACHIEVEMENTS

  useEffect(() => {

    let cancelled = false;

    async function loadAchievements() {

      setLoading(true);
      setError("");

      try {

        const result =
          await getAchievementDashboard();

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {
          setData(result);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load achievements."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAchievements();

    return () => {
      cancelled = true;
    };

  }, [userId, reload, date]);

  if (loading) {

    return (
      <section className="dsa-map-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Loading Your Achievements...</h2>

        <p>Preparing your trophy collection.</p>

      </section>
    );
  }

  if (error || !data) {

    return (
      <section className="dsa-map-loading">

        <Trophy size={40} />

        <h2>Unable to Load Achievements</h2>

        <p role="alert">{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReload((value) => value + 1)
          }
        >
          <RefreshCw size={18} />
          Try Again
        </button>

      </section>
    );
  }

  const { profile, weeklyActivity } = data;

  const level =
    getStudentLevel(profile.totalXP);

  const unlockedMap = new Map(
    profile.unlockedAchievements.map(
      (item) => [
        item.achievementId,
        item,
      ]
    )
  );

  const unlockedCount =
    streakAchievements.filter(
      (item) => unlockedMap.has(item.id)
    ).length;

  const nextAchievement =
    streakAchievements.find(
      (item) => !unlockedMap.has(item.id)
    );

  const visibleAchievements =
    streakAchievements.filter((item) => {

      const unlocked =
        unlockedMap.has(item.id);

      if (filter === "unlocked") {
        return unlocked;
      }

      if (filter === "locked") {
        return !unlocked;
      }

      return true;
    });

  const completedWeekDays =
    weeklyActivity.filter(
      (item) => item.completed
    ).length;

  const history =
    [...profile.unlockedAchievements]
      .sort(
        (first, second) =>
          second.unlockedAt.localeCompare(
            first.unlockedAt
          )
      );

  return (
    <div className="dsa-page aura-achievement-page">

      {/* PAGE HEADER */}

      <header className="dsa-header">

        <div className="dsa-eyebrow">

          <Trophy size={18} />

          AURAOS REWARDS & RECOGNITION

        </div>

        <h1>Achievement Room</h1>

        <p>
          Celebrate your dedication,
          consistency and learning milestones.
        </p>

      </header>

      {/* ACHIEVEMENT BANNER */}

      <section className="aura-achievement-banner">

        <div>

          <span className="aura-gold-label">
            YOUR JOURNEY TO EXCELLENCE
          </span>

          <h2>
            Every Small Victory Matters.
          </h2>

          <p>
            Every concept you understand and
            every challenge you complete takes
            you one step closer to your goals.
          </p>

          <Link
            to="/dsa"
            className="primary-button"
          >
            Continue Your Journey
            <ArrowRight size={18} />
          </Link>

        </div>

        <Trophy
          size={110}
          strokeWidth={1}
          className="aura-banner-trophy"
        />

      </section>

      {/* STUDENT LEVEL */}

      <section className="dsa-panel">

        <div className="aura-level-heading">

          <div className="aura-level-crown">

            <Crown size={42} color="#eab308" />

          </div>

          <div>

            <span>STUDENT LEVEL {level}</span>

            <h3>{getLevelTitle(level)}</h3>

            <p className="dsa-muted">
              {profile.totalXP.toLocaleString()}
              {" "}total experience points
            </p>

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
            {" "}XP to Level {level + 1}
          </span>

        </div>

      </section>

      {/* REWARD STATISTICS */}

      <section className="aura-daily-reward-grid">

        <article>

          <Flame
            size={30}
            color="#f97316"
            className={
              profile.currentStreak > 0
                ? "aura-streak-flame"
                : ""
            }
          />

          <strong>
            {profile.currentStreak}
          </strong>

          <span>Current Streak</span>

        </article>

        <article>

          <Zap size={30} color="#eab308" />

          <strong>
            {profile.longestStreak}
          </strong>

          <span>Longest Streak</span>

        </article>

        <article>

          <Trophy size={30} color="#eab308" />

          <strong>
            {unlockedCount}/
            {streakAchievements.length}
          </strong>

          <span>Trophies Unlocked</span>

        </article>

        <article>

          <Target size={30} color="#22c55e" />

          <strong>
            {profile.totalCompletedDays}
          </strong>

          <span>Completed Targets</span>

        </article>

      </section>

      {/* WEEKLY ACTIVITY */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Weekly Activity</h2>

            <p>
              {completedWeekDays} of 7 days
              completed in the last week.
            </p>

          </div>

          <CalendarDays
            size={28}
            color="#eab308"
          />

        </div>

        <div className="aura-weekly-calendar">

          {weeklyActivity.map((day) => (

            <article
              key={day.date}
              className={
                `aura-calendar-day ${
                  day.completed
                    ? "day-completed"
                    : day.completedTasks > 0
                      ? "day-partial"
                      : ""
                } ${
                  day.date === date
                    ? "day-today"
                    : ""
                }`
              }
              title={
                `${day.date}: ${
                  day.completed
                    ? "Target completed"
                    : `${day.completedTasks}/${day.totalTasks} activities`
                }`
              }
            >

              <span>{day.day}</span>

              <strong>
                {day.date.slice(-2)}
              </strong>

              <div className="aura-calendar-icon">

                {day.completed ? (

                  <Flame
                    size={27}
                    color="#f97316"
                    fill="#f97316"
                  />

                ) : (

                  <Target
                    size={24}
                    color={
                      day.completedTasks > 0
                        ? "#eab308"
                        : "#888888"
                    }
                  />

                )}

              </div>

              <small>
                {day.completed
                  ? "Done"
                  : day.totalTasks > 0
                    ? `${day.completedTasks}/${day.totalTasks}`
                    : "—"}
              </small>

            </article>

          ))}

        </div>

        <div className="dsa-progress-track">

          <div
            style={{
              width:
                `${completedWeekDays / 7 * 100}%`,
            }}
          />

        </div>

        <p className="dsa-muted">

          {completedWeekDays === 7
            ? "Excellent! You completed every daily target in the last seven days."
            : "Keep learning consistently, one day at a time."}

        </p>

      </section>

      {/* NEXT ACHIEVEMENT */}

      {nextAchievement && (

        <section className="dsa-panel">

          <div className="dsa-panel-heading">

            <div>

              <h2>Your Next Milestone</h2>

              <p>
                Keep building your learning streak.
              </p>

            </div>

            <Award size={28} color="#eab308" />

          </div>

          <div className="aura-next-achievement">

            <div className="aura-next-trophy">

              <span>
                {nextAchievement.icon}
              </span>

              <Lock size={15} />

            </div>

            <div className="aura-next-achievement-info">

              <span>NEXT ACHIEVEMENT</span>

              <h3>
                {nextAchievement.title}
              </h3>

              <p>
                {nextAchievement.description}
              </p>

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
                {Math.max(
                  0,
                  nextAchievement.requiredStreak -
                  profile.currentStreak
                )}
                {" "}more consecutive days
              </small>

            </div>

            <strong>
              +{nextAchievement.xpReward} XP
            </strong>

          </div>

        </section>

      )}

      {/* TROPHY COLLECTION */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Your Trophy Collection</h2>

            <p>
              Unlock achievements by staying
              consistent with your daily targets.
            </p>

          </div>

          <Trophy size={28} color="#eab308" />

        </div>

        {/* FILTER BUTTONS */}

        <div className="aura-achievement-filters">

          {(["all", "unlocked", "locked"] as const)
            .map((item) => (

              <button
                key={item}
                type="button"
                aria-pressed={filter === item}
                className={
                  filter === item
                    ? "primary-button"
                    : "secondary-button"
                }
                onClick={() => setFilter(item)}
              >

                {item === "all"
                  ? `All (${streakAchievements.length})`
                  : item === "unlocked"
                    ? `Unlocked (${unlockedCount})`
                    : `Locked (${streakAchievements.length - unlockedCount})`}

              </button>

            ))}

        </div>

        <div className="aura-trophy-grid">

          {visibleAchievements.map(
            (achievement) => {

              const earned =
                unlockedMap.get(achievement.id);

              const unlocked = !!earned;

              const color =
                rarityColors[achievement.rarity];

              return (

                <article
                  key={achievement.id}
                  className={
                    `aura-trophy-card ${
                      unlocked
                        ? "trophy-unlocked"
                        : "trophy-locked"
                    }`
                  }
                  style={{
                    borderColor:
                      unlocked
                        ? `${color}90`
                        : undefined,
                  }}
                >

                  <span
                    className="aura-trophy-rarity"
                    style={{ color }}
                  >
                    {achievement.rarity.toUpperCase()}
                  </span>

                  <div
                    className="aura-trophy-display"
                    style={{
                      background: `${color}12`,
                    }}
                  >

                    <span>
                      {achievement.icon}
                    </span>

                    {!unlocked && (

                      <div className="aura-trophy-lock">
                        <Lock size={18} />
                      </div>

                    )}

                  </div>

                  <h3>{achievement.title}</h3>

                  <p>{achievement.description}</p>

                  <span className="aura-trophy-xp">

                    <Zap size={15} />

                    +{achievement.xpReward}
                    {" "}XP

                  </span>

                  {earned ? (

                    <div className="aura-unlocked-label">

                      <CheckCircle2 size={17} />

                      Unlocked

                      <small>
                        {formatDate(earned.unlockedAt)}
                      </small>

                    </div>

                  ) : (

                    <div className="aura-trophy-progress">

                      <div className="dsa-progress-track">

                        <div
                          style={{
                            width: `${
                              Math.min(
                                profile.currentStreak /
                                achievement.requiredStreak *
                                100,
                                100
                              )
                            }%`,
                          }}
                        />

                      </div>

                      <small>
                        {Math.min(
                          profile.currentStreak,
                          achievement.requiredStreak
                        )}
                        /{achievement.requiredStreak}
                        {" "}days
                      </small>

                    </div>

                  )}

                </article>
              );
            }
          )}

        </div>

        {visibleAchievements.length === 0 && (

          <p className="dsa-muted">

            {filter === "unlocked"
              ? "Your first trophy is waiting. Complete a daily target to unlock it!"
              : "You have unlocked all available trophies!"}

          </p>

        )}

      </section>

      {/* ACHIEVEMENT HISTORY */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Achievement History</h2>

            <p>
              Remember every milestone you earned.
            </p>

          </div>

          <History size={28} />

        </div>

        {history.length === 0 ? (

          <div className="aura-achievement-empty">

            <Trophy size={45} color="#888888" />

            <h3>Your Journey Starts Here</h3>

            <p>
              Complete your first personalized
              daily target to earn an achievement.
            </p>

            <Link
              to="/dsa"
              className="primary-button"
            >
              View Daily Target
              <ArrowRight size={17} />
            </Link>

          </div>

        ) : (

          <div className="aura-achievement-history">

            {history.map((item) => {

              const achievement =
                getAchievement(item.achievementId);

              if (!achievement) return null;

              return (

                <article
                  key={item.achievementId}
                  className="aura-history-item"
                >

                  <div className="aura-history-icon">
                    {achievement.icon}
                  </div>

                  <div>

                    <h3>
                      {achievement.title}
                    </h3>

                    <p>
                      {formatDate(item.unlockedAt)}
                    </p>

                  </div>

                  <strong>
                    +{achievement.xpReward} XP
                  </strong>

                </article>
              );
            })}

          </div>

        )}

      </section>

      {/* REFRESH */}

      <button
        className="secondary-button"
        onClick={() =>
          setReload((value) => value + 1)
        }
      >
        <RefreshCw size={17} />
        Refresh Achievements
      </button>

      <p className="dsa-muted">
        Achievements are saved to your account.
        Unlocked trophies remain yours even if
        your current streak ends.
      </p>

    </div>
  );
}

export default function Achievements() {

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <AchievementWorkspace
      key={userId}
      userId={userId}
    />
  );
}
