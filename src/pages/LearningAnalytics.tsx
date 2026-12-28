
import { useEffect, useState } from "react";

import { Link } from "react-router-dom";

import {
  BookOpen,
  Target,
  Layers3,
  Trophy,
  TrendingUp,
  ChartNoAxesCombined,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  Sparkles,
  FileText,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  getLearningAnalytics,
} from "../services/learningAnalyticsService";

import type {
  LearningAnalyticsData,
} from "../services/learningAnalyticsService";

import "../styles/analytics.css";

const COLORS = [
  "#8b5cf6",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#6366f1",
  "#f97316",
];

export default function LearningAnalytics() {
  const [data, setData] =
    useState<LearningAnalyticsData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAnalytics() {
      setLoading(true);
      setError("");

      try {
        const result = await getLearningAnalytics();

        if (!cancelled) {
          setData(result);
        }
      } catch (err) {
        console.error("Analytics loading failed:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load learning analytics."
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
  }, [refreshKey]);

  function refreshAnalytics() {
    setRefreshKey((previous) => previous + 1);
  }

  if (loading) {
    return (
      <div className="analytics-loading">
        <LoaderCircle
          size={42}
          className="loading-spinner"
        />

        <h2>Preparing your analytics</h2>

        <p>Analyzing your learning progress...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="analytics-loading">
        <AlertCircle size={38} />

        <h2>Unable to load analytics</h2>

        <p>{error}</p>

        <button
          className="primary-button"
          onClick={refreshAnalytics}
        >
          <RefreshCw size={17} />
          Try Again
        </button>
      </div>
    );
  }

  const metrics = [
    {
      title: "Total Subjects",
      value: data.totalSubjects,
      description: `${data.totalModules} modules`,
      icon: BookOpen,
      color: "#3b82f6",
    },
    {
      title: "Syllabus Completion",
      value: `${data.syllabusProgress}%`,
      description:
        `${data.completedTopics}/${data.totalTopics} topics`,
      icon: Target,
      color: "#10b981",
    },
    {
      title: "Flashcards Mastered",
      value: data.masteredFlashcards,
      description:
        `${data.flashcardProgress}% mastery`,
      icon: Layers3,
      color: "#8b5cf6",
    },
    {
      title: "Average Quiz Score",
      value: data.totalQuizAttempts
        ? `${data.averageQuizScore}%`
        : "—",
      description:
        `${data.totalQuizAttempts} completed attempts`,
      icon: Trophy,
      color: "#f59e0b",
    },
  ];

  const completionData = [
    {
      name: "Completed",
      value: data.completedTopics,
    },
    {
      name: "Remaining",
      value:
        data.totalTopics - data.completedTopics,
    },
  ];

  return (
    <div className="analytics-page">

      {/* PAGE HEADER */}

      <header className="analytics-page-header">

        <div>
          <div className="analytics-eyebrow">
            <ChartNoAxesCombined size={17} />
            AURA INSIGHTS
          </div>

          <h1>Learning Analytics</h1>

          <p>
            Understand your progress, performance
            and learning habits.
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={refreshAnalytics}
        >
          <RefreshCw size={17} />
          Refresh Analytics
        </button>

      </header>

      {/* KEY METRICS */}

      <div className="analytics-metrics">

        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              className="analytics-metric-card"
              key={metric.title}
            >

              <div
                className="analytics-metric-icon"
                style={{
                  color: metric.color,
                  background: `${metric.color}18`,
                }}
              >
                <Icon size={23} />
              </div>

              <p>{metric.title}</p>

              <strong>{metric.value}</strong>

              <span>{metric.description}</span>

            </article>
          );
        })}

      </div>

      {/* SUBJECT PROGRESS AND COMPLETION */}

      <div className="analytics-grid">

        <section className="analytics-panel">

          <div className="analytics-panel-heading">
            <BookOpen size={21} />

            <div>
              <h2>Subject Progress</h2>
              <p>Completion across your subjects</p>
            </div>
          </div>

          {data.subjectProgress.length === 0 ? (
            <div className="analytics-empty">
              No subjects added yet.
            </div>
          ) : (
            <div className="analytics-subject-list">

              {data.subjectProgress.map(
                (subject, index) => (
                  <Link
                    to={`/subjects/${subject.id}`}
                    className="analytics-subject"
                    key={subject.id}
                  >

                    <div className="analytics-subject-info">

                      <strong>{subject.name}</strong>

                      <span>{subject.progress}%</span>

                    </div>

                    <div className="analytics-progress-track">

                      <div
                        style={{
                          width: `${subject.progress}%`,
                          background:
                            COLORS[index % COLORS.length],
                        }}
                      />

                    </div>

                    <small>
                      {subject.completedTopics} of{" "}
                      {subject.totalTopics} topics completed
                    </small>

                  </Link>
                )
              )}

            </div>
          )}

        </section>

        <section className="analytics-panel">

          <div className="analytics-panel-heading">
            <Target size={21} />

            <div>
              <h2>Overall Completion</h2>
              <p>Your syllabus completion status</p>
            </div>
          </div>

          {data.totalTopics > 0 ? (
            <>
              <div className="analytics-donut">

                <ResponsiveContainer
                  width="100%"
                  height={240}
                >
                  <PieChart>
                    <Pie
                      data={completionData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={72}
                      outerRadius={96}
                      paddingAngle={3}
                      stroke="none"
                      startAngle={90}
                      endAngle={-270}
                    >
                      <Cell fill="#10b981" />

                      <Cell
                        fill="var(--surface-hover)"
                      />
                    </Pie>

                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>

                <div className="analytics-donut-center">
                  <strong>
                    {data.syllabusProgress}%
                  </strong>

                  <span>Completed</span>
                </div>

              </div>

              <div className="analytics-completion-legend">

                <span>
                  <i style={{ background: "#10b981" }} />
                  Completed: {data.completedTopics}
                </span>

                <span>
                  <i
                    style={{
                      background: "var(--text-secondary)",
                    }}
                  />
                  Remaining:{" "}
                  {data.totalTopics - data.completedTopics}
                </span>

              </div>
            </>
          ) : (
            <div className="analytics-empty">
              Add subjects and syllabus topics to
              view completion analytics.
            </div>
          )}

        </section>

      </div>

      {/* QUIZ PERFORMANCE CHART */}

      <section className="analytics-panel">

        <div className="analytics-panel-heading">
          <TrendingUp size={22} />

          <div>
            <h2>Quiz Performance Trend</h2>

            <p>
              Results from up to 30 recent attempts
            </p>
          </div>
        </div>

        <div className="analytics-quiz-summary">

          <div>
            <span>Highest Score</span>

            <strong>
              {data.totalQuizAttempts
                ? `${data.highestQuizScore}%`
                : "—"}
            </strong>
          </div>

          <div>
            <span>Average Score</span>

            <strong>
              {data.totalQuizAttempts
                ? `${data.averageQuizScore}%`
                : "—"}
            </strong>
          </div>

          <div>
            <span>Total Attempts</span>
            <strong>{data.totalQuizAttempts}</strong>
          </div>

        </div>

        {data.quizHistory.length > 0 ? (
          <div className="analytics-chart">

            <ResponsiveContainer
              width="100%"
              height={300}
            >
              <AreaChart data={data.quizHistory}>

                <defs>
                  <linearGradient
                    id="quizGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#8b5cf6"
                      stopOpacity={0.4}
                    />

                    <stop
                      offset="100%"
                      stopColor="#8b5cf6"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="4 4"
                  stroke="var(--border)"
                  vertical={false}
                />

                <XAxis
                  dataKey="attempt"
                  stroke="var(--text-secondary)"
                />

                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  stroke="var(--text-secondary)"
                />

                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--text-primary)",
                  }}
                  formatter={(value) => [
                    `${value}%`,
                    "Quiz Score",
                  ]}
                />

                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  fill="url(#quizGradient)"
                  dot={{ r: 4 }}
                />

              </AreaChart>
            </ResponsiveContainer>

          </div>
        ) : (
          <div className="analytics-empty">
            Complete your first quiz to view your
            performance history.
          </div>
        )}

      </section>

      {/* FLASHCARDS AND LEARNING MATERIALS */}

      <div className="analytics-grid">

        <section className="analytics-panel">

          <div className="analytics-panel-heading">
            <Layers3 size={22} />

            <div>
              <h2>Flashcard Mastery</h2>

              <p>Your active tracked flashcard sets</p>
            </div>
          </div>

          <div className="analytics-mastery">

            <strong>
              {data.flashcardProgress}%
            </strong>

            <span>
              {data.masteredFlashcards} of{" "}
              {data.totalFlashcards} flashcards mastered
            </span>

            <div className="analytics-progress-track">
              <div
                style={{
                  width: `${data.flashcardProgress}%`,
                  background: "#8b5cf6",
                }}
              />
            </div>

            <div className="analytics-quiz-summary">

              <div>
                <span>Mastered</span>
                <strong>{data.masteredFlashcards}</strong>
              </div>

              <div>
                <span>Remaining</span>
                <strong>
                  {data.totalFlashcards -
                    data.masteredFlashcards}
                </strong>
              </div>

            </div>

          </div>

        </section>

        <section className="analytics-panel">

          <div className="analytics-panel-heading">
            <FileText size={22} />

            <div>
              <h2>AI Study Materials</h2>

              <p>
                {data.totalGeneratedMaterials} saved resources
              </p>
            </div>
          </div>

          <ResponsiveContainer
            width="100%"
            height={280}
          >
            <BarChart
              data={data.materialBreakdown}
              layout="vertical"
            >

              <XAxis
                type="number"
                allowDecimals={false}
                stroke="var(--text-secondary)"
              />

              <YAxis
                type="category"
                dataKey="name"
                width={95}
                tick={{ fontSize: 11 }}
                stroke="var(--text-secondary)"
              />

              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                }}
              />

              <Bar
                dataKey="count"
                name="Saved materials"
                radius={[0, 6, 6, 0]}
              >
                {data.materialBreakdown.map(
                  (item, index) => (
                    <Cell
                      key={item.name}
                      fill={
                        COLORS[index % COLORS.length]
                      }
                    />
                  )
                )}
              </Bar>

            </BarChart>
          </ResponsiveContainer>

        </section>

      </div>

      {/* WEAK TOPICS */}

      <section className="analytics-panel">

        <div className="analytics-panel-heading">
          <Target size={22} />

          <div>
            <h2>Topics Requiring Revision</h2>

            <p>
              Topics with an average quiz score below 70%
            </p>
          </div>
        </div>

        {data.weakTopics.length > 0 ? (
          <div className="analytics-weak-topics">

            {data.weakTopics.slice(0, 10).map((item) => (

              <Link
                key={JSON.stringify([
                  item.subjectId,
                  item.moduleId,
                  item.topicId,
                ])}
                className="analytics-weak-topic"
                to={
                  `/subjects/${item.subjectId}` +
                  `/modules/${item.moduleId}` +
                  `/topics/${item.topicId}`
                }
              >

                <div className="analytics-weak-icon">
                  <AlertCircle size={21} />
                </div>

                <div className="analytics-weak-details">

                  <strong>{item.topic}</strong>

                  <span>
                    {item.subject} · {item.attempts} attempts
                  </span>

                </div>

                <strong className="analytics-weak-score">
                  {item.averageScore}%
                </strong>

                <ArrowRight size={18} />

              </Link>
            ))}

          </div>
        ) : (
          <div className="analytics-empty">
            <CheckCircle2 size={30} />

            {data.totalQuizAttempts > 0
              ? "No attempted topics currently fall below the 70% threshold."
              : "Complete quizzes to identify topics requiring revision."}
          </div>
        )}

      </section>

      {/* RECENT LEARNING ACTIVITY */}

      <section className="analytics-panel">

        <div className="analytics-panel-heading">
          <Trophy size={22} />

          <div>
            <h2>Recent Quiz Activity</h2>
            <p>Your latest completed assessments</p>
          </div>
        </div>

        {data.quizHistory.length > 0 ? (
          <div className="analytics-activity-list">

            {[...data.quizHistory]
              .reverse()
              .slice(0, 8)
              .map((item) => (

                <div
                  className="analytics-activity"
                  key={item.attempt}
                >

                  <div>
                    <strong>{item.topic}</strong>

                    <span>
                      {item.subject} · {item.date}
                    </span>
                  </div>

                  <strong
                    style={{
                      color:
                        item.score >= 70
                          ? "#10b981"
                          : "#f59e0b",
                    }}
                  >
                    {item.score}%
                  </strong>

                </div>

              ))}

          </div>
        ) : (
          <div className="analytics-empty">
            No completed quizzes yet.
          </div>
        )}

      </section>

      {/* PERSONALIZED RECOMMENDATIONS */}

      <section className="analytics-recommendations">

        <Sparkles size={25} />

        <div>

          <h2>Aura Study Recommendations</h2>

          <ul>

            {data.totalSubjects === 0 && (
              <li>
                Add your subjects and upload your syllabus.
              </li>
            )}

            {data.totalTopics > 0 &&
              data.syllabusProgress < 100 && (
                <li>
                  Continue studying incomplete syllabus topics.
                </li>
              )}

            {data.weakTopics.length > 0 && (
              <li>
                Prioritize revision of{" "}
                {data.weakTopics[0].topic}.
              </li>
            )}

            {data.totalFlashcards >
              data.masteredFlashcards && (
                <li>
                  Review your remaining flashcards.
                </li>
              )}

            {data.totalQuizAttempts === 0 && (
              <li>
                Complete practice quizzes to establish
                your performance baseline.
              </li>
            )}

            <li>
              Revise completed topics regularly to
              strengthen long-term retention.
            </li>

          </ul>

        </div>

      </section>

    </div>
  );
}
