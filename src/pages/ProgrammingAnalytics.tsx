
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  Code2,
  Terminal,
  BookOpen,
  CheckCircle2,
  Video,
  Bookmark,
  Briefcase,
  Trophy,
  Target,
  RefreshCw,
  LoaderCircle,
  BarChart3,
  Activity,
  Network,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  getProgrammingAnalytics,
} from "../services/programmingAnalyticsService";

import type {
  ProgrammingAnalyticsData,
} from "../services/programmingAnalyticsService";

import { auth } from "../services/firebase";

import "../styles/programmingAnalytics.css";

function percentage(
  completed: number,
  total: number
) {
  return total > 0
    ? Math.round((completed / total) * 100)
    : 0;
}

export default function ProgrammingAnalytics() {

  const userId = auth.currentUser?.uid ?? "";

  return (
    <AnalyticsWorkspace
      key={userId}
      userId={userId}
    />
  );
}

function AnalyticsWorkspace({
  userId,
}: {
  userId: string;
}) {

  const [data, setData] =
    useState<ProgrammingAnalyticsData | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [languageFilter, setLanguageFilter] =
    useState("all");

  // LOAD FIRESTORE ANALYTICS

  useEffect(() => {

    let cancelled = false;

    async function loadAnalytics() {

      setLoading(true);
      setError("");

      try {

        if (!userId) {
          throw new Error("Please sign in first.");
        }

        const result =
          await getProgrammingAnalytics();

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
              : "Unable to load programming analytics."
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

  }, [userId, reloadKey]);

  // LOADING STATE

  if (loading) {
    return (
      <div className="pa-loading">

        <LoaderCircle
          size={42}
          className="loading-spinner"
        />

        <h2>Preparing your analytics...</h2>

        <p>
          Retrieving programming progress
          from your account.
        </p>

      </div>
    );
  }

  // ERROR STATE

  if (error || !data) {
    return (
      <section className="dashboard-panel pa-loading">

        <BarChart3 size={45} />

        <h2>Unable to load analytics</h2>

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

        <Link to="/programming">
          Return to Programming
        </Link>

      </section>
    );
  }

  // FILTER LANGUAGE STATISTICS

  const visibleLanguages = data.languages.filter(
    (language) => {

      if (languageFilter === "started") {
        return language.started;
      }

      if (languageFilter === "completed") {
        return (
          language.totalConcepts > 0 &&
          language.completedConcepts ===
            language.totalConcepts
        );
      }

      return true;
    }
  );

  const activeLanguages = data.languages.filter(
    (language) =>
      language.started &&
      language.currentTopicId !== null
  );

  const startedConcepts = data.languages
    .filter((language) => language.started)
    .reduce(
      (total, language) =>
        total + language.totalConcepts,
      0
    );

  const learningPercentage = percentage(
    data.completedConcepts,
    startedConcepts
  );

  const practicePercentage = percentage(
    data.completedChallenges,
    data.totalChallenges
  );

  const interviewPercentage = percentage(
    data.preparedQuestions,
    data.interviewQuestions
  );

  const languageChartData =
    data.languages.map((language) => ({
      name: language.name,
      completed: language.completedConcepts,

      remaining: Math.max(
        0,
        language.totalConcepts -
          language.completedConcepts
      ),
    }));

  const activityChartData = [

    {
      name: "Concepts",
      value: data.completedConcepts,
      color: "#22c55e",
    },

    {
      name: "Coding Practice",
      value: data.completedChallenges,
      color: "#3b82f6",
    },

    {
      name: "Interview Questions",
      value: data.preparedQuestions,
      color: "#a855f7",
    },

    {
      name: "Videos Watched",
      value: data.watchedVideos,
      color: "#ef4444",
    },

  ].filter((item) => item.value > 0);

  const metrics = [

    {
      title: "Languages Started",
      value:
        `${data.startedLanguages}/${data.totalLanguages}`,
      icon: Code2,
      color: "#3b82f6",
      description: "Active language journeys",
    },

    {
      title: "Concepts Completed",
      value: data.completedConcepts,
      icon: CheckCircle2,
      color: "#22c55e",
      description:
        `${data.totalConcepts} available concepts`,
    },

    {
      title: "Coding Practice",
      value:
        `${data.completedChallenges}/${data.totalChallenges}`,
      icon: Terminal,
      color: "#f59e0b",
      description: "Saved challenges completed",
    },

    {
      title: "Interview Preparation",
      value:
        `${data.preparedQuestions}/${data.interviewQuestions}`,
      icon: Briefcase,
      color: "#a855f7",
      description: "Questions marked prepared",
    },

    {
      title: "Videos Watched",
      value: data.watchedVideos,
      icon: Video,
      color: "#ef4444",
      description: "Recorded video completions",
    },

    {
      title: "Video Bookmarks",
      value: data.bookmarkedVideos,
      icon: Bookmark,
      color: "#eab308",
      description: "Bookmarked tutorials",
    },

    {
      title: "Languages Completed",
      value: data.completedLanguages,
      icon: Trophy,
      color: "#f59e0b",
      description: "Finished roadmaps",
    },

    {
      title: "Interview Bookmarks",
      value: data.interviewBookmarks,
      icon: BookOpen,
      color: "#06b6d4",
      description: "Saved interview questions",
    },
  ];

  return (
    <div className="programming-analytics-page">

      {/* BACK NAVIGATION */}

      <Link
        to="/programming"
        className="subject-back"
      >
        <ArrowLeft size={18} />
        Programming Hub
      </Link>

      {/* PAGE HEADER */}

      <header className="pa-header">

        <div>

          <p className="pa-eyebrow">
            AURAOS · LEARNING INTELLIGENCE
          </p>

          <h1>Programming Analytics</h1>

          <p>
            Track your learning journey,
            coding practice and preparation.
          </p>

        </div>

        <button
          className="secondary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          <RefreshCw size={17} />
          Refresh Analytics
        </button>

      </header>

      {/* MAIN STATISTICS */}

      <section className="pa-metrics">

        {metrics.map((metric) => {

          const Icon = metric.icon;

          return (
            <article
              key={metric.title}
              className="pa-metric-card"
            >

              <div
                className="pa-metric-icon"
                style={{
                  background: `${metric.color}18`,
                  color: metric.color,
                }}
              >
                <Icon size={24} />
              </div>

              <p>{metric.title}</p>

              <strong>{metric.value}</strong>

              <span>{metric.description}</span>

            </article>
          );
        })}

      </section>

      {/* PROGRESS SUMMARY */}

      <section className="pa-progress-grid">

        {[
          {
            title: "Learning Progress",
            icon: Network,
            value: learningPercentage,
            color: "#22c55e",
            description:
              "Concepts in started languages",
            available: startedConcepts > 0,
          },
          {
            title: "Practice Progress",
            icon: Terminal,
            value: practicePercentage,
            color: "#3b82f6",
            description:
              "Completed saved challenges",
            available: data.totalChallenges > 0,
          },
          {
            title: "Interview Preparation",
            icon: Target,
            value: interviewPercentage,
            color: "#a855f7",
            description:
              "Questions marked as prepared",
            available: data.interviewQuestions > 0,
          },
        ].map((item) => {

          const Icon = item.icon;

          return (
            <article
              key={item.title}
              className="pa-progress-card"
            >

              <Icon
                size={25}
                color={item.color}
              />

              <h3>{item.title}</h3>

              <strong>
                {item.available
                  ? `${item.value}%`
                  : "—"}
              </strong>

              <div className="pa-progress-track">

                <div
                  style={{
                    width: `${item.value}%`,
                    background: item.color,
                  }}
                />

              </div>

              <p>
                {item.available
                  ? item.description
                  : "Not started yet"}
              </p>

            </article>
          );
        })}

      </section>

      {/* ANALYTICS CHARTS */}

      <section className="pa-chart-grid">

        <article className="pa-panel">

          <div className="pa-panel-heading">

            <div>

              <h2>Language Progress</h2>

              <p>
                Completed and remaining concepts.
              </p>

            </div>

            <BarChart3 size={23} />

          </div>

          <div className="pa-chart">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <BarChart
                data={languageChartData}
                margin={{
                  top: 15,
                  right: 10,
                  bottom: 10,
                  left: -15,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#88888825"
                />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={60}
                />

                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={{
                    background: "#161616",
                    border: "1px solid #444",
                    borderRadius: "10px",
                    color: "#ffffff",
                  }}
                  itemStyle={{
                    color: "#ffffff",
                  }}
                />

                <Bar
                  dataKey="completed"
                  name="Completed"
                  stackId="concepts"
                  fill="#22c55e"
                />

                <Bar
                  dataKey="remaining"
                  name="Remaining"
                  stackId="concepts"
                  fill="#88888845"
                  radius={[5, 5, 0, 0]}
                />

              </BarChart>

            </ResponsiveContainer>

          </div>

          <div className="pa-chart-legend">

            <span>
              <i style={{
                background: "#22c55e"
              }} />
              Completed
            </span>

            <span>
              <i style={{
                background: "#88888865"
              }} />
              Remaining
            </span>

          </div>

        </article>

        <article className="pa-panel">

          <div className="pa-panel-heading">

            <div>

              <h2>Recorded Learning Activities</h2>

              <p>Activity counts by category.</p>

            </div>

            <Activity size={23} />

          </div>

          {activityChartData.length > 0 ? (

            <>

              <div className="pa-chart">

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >

                  <PieChart>

                    <Pie
                      data={activityChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="55%"
                      outerRadius="80%"
                      paddingAngle={3}
                      stroke="none"
                    >

                      {activityChartData.map(
                        (item) => (
                          <Cell
                            key={item.name}
                            fill={item.color}
                          />
                        )
                      )}

                    </Pie>

                    <Tooltip
                      contentStyle={{
                        background: "#161616",
                        color: "#ffffff",
                        border: "1px solid #444",
                        borderRadius: "10px",
                      }}
                      itemStyle={{
                        color: "#ffffff",
                      }}
                    />

                  </PieChart>

                </ResponsiveContainer>

              </div>

              <div className="pa-chart-legend">

                {activityChartData.map((item) => (
                  <span key={item.name}>

                    <i style={{
                      background: item.color
                    }} />

                    {item.name}: {item.value}

                  </span>
                ))}

              </div>

            </>

          ) : (

            <div className="pa-empty">

              <Activity size={42} />

              <h3>No recorded activities yet</h3>

              <p>
                Start learning to see
                your activity breakdown.
              </p>

            </div>

          )}

        </article>

      </section>

      {/* INDIVIDUAL LANGUAGE PROGRESS */}

      <section className="pa-panel">

        <div className="pa-panel-heading">

          <div>

            <h2>Individual Language Progress</h2>

            <p>
              Explore your progress across
              all nine programming languages.
            </p>

          </div>

          <select
            className="pa-filter"
            value={languageFilter}
            onChange={(event) =>
              setLanguageFilter(event.target.value)
            }
            aria-label="Filter languages"
          >

            <option value="all">
              All Languages
            </option>

            <option value="started">
              Started
            </option>

            <option value="completed">
              Completed
            </option>

          </select>

        </div>

        <div className="pa-language-grid">

          {visibleLanguages.map((language) => (

            <article
              key={language.id}
              className="pa-language-card"
            >

              <div className="pa-language-heading">

                <div
                  className="pa-language-symbol"
                  style={{
                    color: language.color,
                    background: `${language.color}18`,
                  }}
                >
                  {language.symbol}
                </div>

                <div>

                  <h3>{language.name}</h3>

                  <span>
                    {!language.started
                      ? "Not Started"
                      : language.percentage === 100
                        ? "Journey Completed"
                        : "Learning in Progress"}
                  </span>

                </div>

                <strong>{language.percentage}%</strong>

              </div>

              <div className="pa-progress-track">

                <div
                  style={{
                    width: `${language.percentage}%`,
                    background: language.color,
                  }}
                />

              </div>

              <div className="pa-language-stats">

                <span>
                  <BookOpen size={16} />
                  {language.completedConcepts}/
                  {language.totalConcepts} concepts
                </span>

                <span>
                  <Terminal size={16} />
                  {language.completedChallenges} practice
                </span>

                <span>
                  <Briefcase size={16} />
                  {language.preparedQuestions} prepared
                </span>

                <span>
                  <Video size={16} />
                  {language.watchedVideos} videos
                </span>

              </div>

              {language.started &&
                language.currentTopicTitle && (

                <div className="pa-current-topic">

                  <span>CURRENT CONCEPT</span>

                  <strong>
                    {language.currentTopicTitle}
                  </strong>

                </div>

              )}

              <Link
                to={`/programming/${language.id}`}
                className="secondary-button"
              >
                {language.started
                  ? "View Learning Journey"
                  : "Explore Roadmap"}

                <ArrowRight size={17} />

              </Link>

            </article>
          ))}

        </div>

        {visibleLanguages.length === 0 && (
          <div className="pa-empty">

            <Code2 size={35} />

            <p>
              No languages match this filter.
            </p>

          </div>
        )}

      </section>

      {/* CONTINUE LEARNING */}

      <section className="pa-panel">

        <div className="pa-panel-heading">

          <div>

            <h2>Continue Your Learning</h2>

            <p>
              Resume your current programming concepts.
            </p>

          </div>

          <Target size={25} />

        </div>

        {activeLanguages.length > 0 ? (

          <div className="pa-continue-list">

            {activeLanguages.map((language) => (

              <article
                className="pa-continue-card"
                key={language.id}
              >

                <div
                  className="pa-language-symbol"
                  style={{
                    color: language.color,
                    background: `${language.color}18`,
                  }}
                >
                  {language.symbol}
                </div>

                <div className="pa-continue-info">

                  <span>
                    {language.name} ·
                    {" "}{language.currentModuleTitle}
                  </span>

                  <h3>
                    {language.currentTopicTitle}
                  </h3>

                </div>

                <Link
                  to={
                    `/programming/${language.id}` +
                    `/topics/${language.currentTopicId}`
                  }
                  className="primary-button"
                >

                  Continue Learning
                  <ArrowRight size={17} />

                </Link>

              </article>

            ))}

          </div>

        ) : (

          <div className="pa-empty">

            <Trophy size={40} />

            <h3>No active learning journeys</h3>

            <p>
              Explore a new programming language
              to begin your next journey.
            </p>

            <Link
              to="/programming"
              className="primary-button"
            >
              Explore Programming
            </Link>

          </div>

        )}

      </section>

      {/* DATA INFORMATION */}

      <footer className="pa-footer">

        <p>
          Analytics reflect recorded learning
          activities and self-reported completion.
          They do not represent verified programming
          proficiency or interview scores.
        </p>

        <span>
          Last loaded:{" "}
          {new Date(data.loadedAt).toLocaleString()}
        </span>

      </footer>

    </div>
  );
}
