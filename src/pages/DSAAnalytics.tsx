
import {
  useEffect,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  BarChart3,
  BookOpen,
  Code2,
  Target,
  Flame,
  Trophy,
  Clock,
  Bookmark,
  RefreshCw,
  LoaderCircle,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Brain,
} from "lucide-react";

import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  getDSAAnalytics,
} from "../services/dsaAnalyticsService";

import type {
  DSAAnalyticsData,
} from "../services/dsaAnalyticsService";

import type {
  DSAProblem,
} from "../types/dsa";

import { auth } from "../services/firebase";
import DSAAdvancedAnalytics
  from "../components/DSAAdvancedAnalytics";
import "../styles/dsa.css";
import "../styles/achievements.css";
import "../styles/dsaAnalytics.css";

const difficultyColors = {
  easy: "#22c55e",
  medium: "#eab308",
  hard: "#ef4444",
};

type TopicFilter =
  | "all"
  | "completed"
  | "in-progress"
  | "not-started";

// REUSABLE PROBLEM LIST

function ProblemList({
  problems,
  emptyMessage,
}: {
  problems: DSAProblem[];
  emptyMessage: string;
}) {

  if (problems.length === 0) {

    return (
      <p className="dsa-muted">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="dsa-analytics-problems">

      {problems.map((problem) => (

        <article key={problem.id}>

          <Code2 size={20} />

          <div>

            <h3>{problem.title}</h3>

            <span
              style={{
                color:
                  difficultyColors[problem.difficulty],
              }}
            >
              {problem.difficulty.toUpperCase()}
            </span>

          </div>

          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-button"
          >
            Open
            <ExternalLink size={15} />
          </a>

        </article>

      ))}

    </div>
  );
}

// ANALYTICS WORKSPACE

function AnalyticsWorkspace({
  userId,
}: {
  userId: string;
}) {

  const [data, setData] =
    useState<DSAAnalyticsData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [topicFilter, setTopicFilter] =
    useState<TopicFilter>("all");

  useEffect(() => {

    let cancelled = false;

    async function loadAnalytics() {

      setLoading(true);
      setError("");

      try {

        const result =
          await getDSAAnalytics();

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
              : "Unable to load DSA analytics."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      cancelled = true;
    };

  }, [userId, reload]);

  if (loading) {

    return (
      <section className="dsa-map-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Preparing Your DSA Analytics</h2>

        <p>Calculating your learning progress...</p>

      </section>
    );
  }

  if (error || !data) {

    return (
      <section className="dsa-map-loading">

        <BarChart3 size={40} />

        <h2>Unable to Load Analytics</h2>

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

  const visibleTopics =
    data.topicStats.filter((topic) => {

      if (topicFilter === "completed") {
        return (
          topic.total > 0 &&
          topic.completed === topic.total
        );
      }

      if (topicFilter === "in-progress") {
        return (
          topic.completed > 0 &&
          topic.completed < topic.total
        );
      }

      if (topicFilter === "not-started") {
        return topic.completed === 0;
      }

      return true;
    });

  const pieData =
    data.difficultyStats.map((item) => ({
      name:
        item.difficulty.charAt(0).toUpperCase() +
        item.difficulty.slice(1),
      value: item.solved,
      color: difficultyColors[item.difficulty],
    }));

  const weeklyChartData =
    data.weeklyActivity.map((item) => ({
      date: item.date,
      day: `${item.day} ${item.date.slice(-2)}`,
      completed: item.completedTasks,
      remaining: Math.max(
        0,
        item.totalTasks - item.completedTasks
      ),
    }));

  const statistics = [

    {
      title: "Concepts Completed",
      value:
        `${data.completedConcepts}/${data.totalConcepts}`,
      icon: BookOpen,
      color: "#60a5fa",
    },

    {
      title: "Roadmap Progress",
      value: `${data.learningPercentage}%`,
      icon: Target,
      color: "#22c55e",
    },

    {
      title: "Problems Solved",
      value: data.solvedProblems.length,
      icon: Code2,
      color: "#a855f7",
    },

    {
      title: "Current Streak",
      value: `${data.profile.currentStreak} Days`,
      icon: Flame,
      color: "#f97316",
    },

    {
      title: "Topics Completed",
      value:
        `${data.completedTopics.length}/${data.totalTopics}`,
      icon: CheckCircle2,
      color: "#22c55e",
    },

    {
      title: "Estimated Completed Study",
      value:
        `${(data.totalEstimatedMinutes / 60).toFixed(1)}h`,
      icon: Clock,
      color: "#60a5fa",
    },

    {
      title: "Total XP",
      value: data.profile.totalXP,
      icon: Trophy,
      color: "#eab308",
    },

    {
      title: "Revision Required",
      value: data.revisionProblems.length,
      icon: RefreshCw,
      color: "#f97316",
    },
  ];

  return (
    <div className="dsa-page dsa-analytics-page">

      {/* HEADER */}

      <header className="dsa-header">

        <div className="dsa-eyebrow">

          <BarChart3 size={18} />

          AURAOS PERFORMANCE INTELLIGENCE

        </div>

        <h1>DSA Analytics</h1>

        <p>
          Understand your progress, improve your
          skills and strengthen your consistency.
        </p>

        <div className="dsa-banner-actions">

          <Link
            to="/dsa/roadmap"
            className="primary-button"
          >
            Continue Learning
            <ArrowRight size={18} />
          </Link>

          <Link
            to="/achievements"
            className="secondary-button"
          >
            <Trophy size={18} />
            Achievement Room
          </Link>

          <button
            className="secondary-button"
            onClick={() =>
              setReload((value) => value + 1)
            }
          >
            <RefreshCw size={17} />
            Refresh
          </button>

        </div>

      </header>

      {/* STATISTICS */}

      <section className="dsa-analytics-stat-grid">

        {statistics.map((item) => {

          const Icon = item.icon;

          return (

            <article
              key={item.title}
              className="dsa-stat-card"
            >

              <Icon
                size={27}
                color={item.color}
              />

              <strong>{item.value}</strong>

              <span>{item.title}</span>

            </article>
          );
        })}

      </section>

      {/* OVERALL ROADMAP PROGRESS */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Overall Learning Progress</h2>

            <p>
              {data.completedConcepts} of
              {" "}{data.totalConcepts}
              {" "}concepts completed.
            </p>

          </div>

          <strong className="dsa-analytics-big-number">
            {data.learningPercentage}%
          </strong>

        </div>

        <div className="dsa-progress-track">

          <div
            style={{
              width:
                `${data.learningPercentage}%`,
            }}
          />

        </div>

      </section>

      {/* PERFORMANCE CHARTS */}

      <div className="dsa-analytics-chart-grid">

        <section className="dsa-panel">

          <h2>Problem-Solving Distribution</h2>

          {data.solvedProblems.length === 0 ? (

            <div className="dsa-analytics-empty">

              <Code2 size={45} />

              <h3>No Solved Questions Yet</h3>

              <p>
                Complete eligible LeetCode questions
                to see your performance here.
              </p>

              <Link
                to="/dsa"
                className="primary-button"
              >
                View Daily Target
              </Link>

            </div>

          ) : (

            <div className="dsa-analytics-chart">

              <ResponsiveContainer
                width="100%"
                height={260}
              >

                <PieChart>

                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                  >

                    {pieData.map((item) => (

                      <Cell
                        key={item.name}
                        fill={item.color}
                      />

                    ))}

                  </Pie>

                  <Tooltip />

                </PieChart>

              </ResponsiveContainer>

            </div>

          )}

          <div className="dsa-difficulty-summary">

            {data.difficultyStats.map((item) => (

              <div key={item.difficulty}>

                <span
                  style={{
                    color:
                      difficultyColors[item.difficulty],
                  }}
                >
                  {item.difficulty.toUpperCase()}
                </span>

                <strong>{item.solved}</strong>

                <small>
                  of {item.total} questions
                </small>

              </div>

            ))}

          </div>

        </section>

        {/* WEEKLY ACTIVITY CHART */}

        <section className="dsa-panel">

          <h2>Weekly Learning Activity</h2>

          <p className="dsa-muted">
            Daily target activities over the last 7 days.
          </p>

          <div className="dsa-analytics-chart">

            <ResponsiveContainer
              width="100%"
              height={290}
            >

              <BarChart
                data={weeklyChartData}
                margin={{
                  top: 15,
                  right: 10,
                  left: -20,
                  bottom: 10,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#88888830"
                  vertical={false}
                />

                <XAxis
                  dataKey="day"
                  stroke="#888888"
                  fontSize={10}
                />

                <YAxis
                  stroke="#888888"
                  allowDecimals={false}
                  domain={[0, 3]}
                  fontSize={11}
                />

                <Tooltip />

                <Bar
                  dataKey="completed"
                  name="Completed"
                  stackId="activities"
                  fill="#22c55e"
                />

                <Bar
                  dataKey="remaining"
                  name="Remaining"
                  stackId="activities"
                  fill="#88888850"
                  radius={[5, 5, 0, 0]}
                />

              </BarChart>

            </ResponsiveContainer>

          </div>

          <p className="dsa-muted">
            {data.weeklyActivity.filter(
              (item) => item.completed
            ).length}
            {" "}of 7 daily targets completed.
          </p>

        </section>

      </div>
      {/* ADVANCED LEARNING ANALYTICS */}

<DSAAdvancedAnalytics />

      {/* LEARNING LEVEL PERFORMANCE */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Learning Level Progress</h2>

            <p>
              Track your progress across all DSA levels.
            </p>

          </div>

          <Target size={28} />

        </div>

        <div className="dsa-analytics-levels">

          {data.levelStats.map((level) => (

            <article key={level.id}>

              <div className="dsa-analytics-progress-heading">

                <h3>{level.title}</h3>

                <strong>
                  {level.percentage}%
                </strong>

              </div>

              <p className="dsa-muted">
                {level.completed}/{level.total}
                {" "}concepts completed
              </p>

              <div className="dsa-progress-track">

                <div
                  style={{
                    width:
                      `${level.percentage}%`,
                    background:
                      level.percentage === 100
                        ? "#22c55e"
                        : "#60a5fa",
                  }}
                />

              </div>

            </article>

          ))}

        </div>

      </section>

      {/* TOPIC-WISE ANALYTICS */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Topic-Wise Progress</h2>

            <p>
              Review your completion and practice
              statistics for each DSA topic.
            </p>

          </div>

          <Brain size={28} />

        </div>

        <div className="aura-achievement-filters">

          {([
            ["all", "All Topics"],
            ["completed", "Completed"],
            ["in-progress", "In Progress"],
            ["not-started", "Not Started"],
          ] as const).map(([value, title]) => (

            <button
              key={value}
              aria-pressed={topicFilter === value}
              className={
                topicFilter === value
                  ? "primary-button"
                  : "secondary-button"
              }
              onClick={() => setTopicFilter(value)}
            >
              {title}
            </button>

          ))}

        </div>

        <div className="dsa-analytics-topic-grid">

          {visibleTopics.map((topic) => (

            <article key={topic.id}>

              <div className="dsa-analytics-progress-heading">

                <h3>{topic.title}</h3>

                <strong
                  style={{
                    color:
                      topic.percentage === 100
                        ? "#22c55e"
                        : "#60a5fa",
                  }}
                >
                  {topic.percentage}%
                </strong>

              </div>

              <div className="dsa-progress-track">

                <div
                  style={{
                    width: `${topic.percentage}%`,
                    background:
                      topic.percentage === 100
                        ? "#22c55e"
                        : "#60a5fa",
                  }}
                />

              </div>

              <div className="dsa-analytics-topic-meta">

                <span>
                  <BookOpen size={15} />
                  {topic.completed}/{topic.total}
                  {" "}concepts
                </span>

                <span>
                  <Code2 size={15} />
                  {topic.solvedProblems}/
                  {topic.totalProblems}
                  {" "}problems
                </span>

              </div>

            </article>

          ))}

        </div>

        {visibleTopics.length === 0 && (

          <p className="dsa-muted">
            No topics match this filter yet.
          </p>

        )}

      </section>

      {/* PERSONALIZED RECOMMENDATIONS */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Personalized Recommendations</h2>

            <p>
              Suggested next steps based on
              your actual learning progress.
            </p>

          </div>

          <Brain size={28} color="#a855f7" />

        </div>

        <div className="dsa-analytics-recommendations">

          {data.nextConcept && (

            <article>

              <BookOpen
                size={28}
                color="#60a5fa"
              />

              <div>

                <span>NEXT LEARNING CONCEPT</span>

                <h3>{data.nextConcept.title}</h3>

                <p>
                  Continue your structured roadmap.
                </p>

              </div>

              <Link
                to={
                  data.started
                    ? `/dsa/topics/${data.nextConcept.id}`
                    : "/dsa/roadmap"
                }
                className="primary-button"
              >
                {data.started
                  ? "Continue"
                  : "Start Journey"}

                <ArrowRight size={16} />
              </Link>

            </article>

          )}

          {data.revisionProblems.length > 0 && (

            <article>

              <RefreshCw
                size={28}
                color="#f97316"
              />

              <div>

                <span>REVISION PRIORITY</span>

                <h3>
                  {data.revisionProblems.length}
                  {" "}Questions Need Revision
                </h3>

                <p>
                  Revisit the questions you marked
                  for further practice.
                </p>

              </div>

            </article>

          )}

          <article>

            <Flame size={28} color="#f97316" />

            <div>

              <span>CONSISTENCY GOAL</span>

              <h3>
                Maintain Your Learning Streak
              </h3>

              <p>
                Complete your personalized daily
                learning and practice activities.
              </p>

            </div>

            <Link
              to="/dsa"
              className="secondary-button"
            >
              Daily Target
              <ArrowRight size={16} />
            </Link>

          </article>

        </div>

      </section>

      {/* BOOKMARKED QUESTIONS */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Bookmarked Questions</h2>

            <p>
              {data.bookmarkedProblems.length}
              {" "}saved questions for future practice.
            </p>

          </div>

          <Bookmark
            size={27}
            color="#60a5fa"
          />

        </div>

        <ProblemList
          problems={data.bookmarkedProblems}
          emptyMessage="No bookmarked questions yet."
        />

      </section>

      {/* REVISION QUESTIONS */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Revision Required</h2>

            <p>
              Review questions you previously
              marked for revision.
            </p>

          </div>

          <RefreshCw
            size={27}
            color="#f97316"
          />

        </div>

        <ProblemList
          problems={data.revisionProblems}
          emptyMessage="No questions currently marked for revision."
        />

      </section>

      <p className="dsa-muted">
        Analytics are based on your saved roadmap
        progress and self-reported problem completion.
        Estimated study hours are not actual time spent.
      </p>

    </div>
  );
}

export default function DSAAnalytics() {

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <AnalyticsWorkspace
      key={userId}
      userId={userId}
    />
  );
}
