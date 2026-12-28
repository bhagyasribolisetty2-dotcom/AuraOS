
import {
  useEffect,
  useState,
} from "react";

import {
  CalendarDays,
  Flame,
  Target,
  Zap,
  Activity,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  getAdvancedDSAAnalytics,
} from "../services/dsaAdvancedAnalyticsService";

import type {
  AnalyticsPeriod,
  AdvancedDSAAnalyticsData,
} from "../services/dsaAdvancedAnalyticsService";

import { auth } from "../services/firebase";

import "../styles/dsaAdvancedAnalytics.css";

const periods: AnalyticsPeriod[] = [
  7,
  30,
  90,
];

const weekdays = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

function formatDate(date: string) {

  return new Date(
    `${date}T00:00:00Z`
  ).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

function getHeatmapColor(
  completed: number,
  dailyCompleted: boolean
) {

  if (dailyCompleted) return "#22c55e";

  if (completed >= 3) return "#16a34a";

  if (completed === 2) return "#15803d";

  if (completed === 1) return "#166534";

  return "#88888825";
}

function AdvancedWorkspace({
  userId,
}: {
  userId: string;
}) {

  const [period, setPeriod] =
    useState<AnalyticsPeriod>(30);

  const [data, setData] =
    useState<AdvancedDSAAnalyticsData | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  const [selectedDate, setSelectedDate] =
    useState<string | null>(null);

  useEffect(() => {

    let cancelled = false;

    async function loadHistory() {

      setLoading(true);
      setError("");

      try {

        const result =
          await getAdvancedDSAAnalytics(
            period
          );

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {

          setData(result);

          setSelectedDate(result.endDate);
        }

      } catch (err) {

        if (!cancelled) {

          setError(
            err instanceof Error
              ? err.message
              : "Unable to load activity history."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadHistory();

    return () => {
      cancelled = true;
    };

  }, [userId, period, reload]);

  const selectedDay =
    data?.history.find(
      (day) => day.date === selectedDate
    );

  const firstDate =
    data?.history[0]?.date;

  const startOffset = firstDate
    ? (
        new Date(
          `${firstDate}T00:00:00Z`
        ).getUTCDay() + 6
      ) % 7
    : 0;

  const heatmapCells = data
    ? [
        ...Array.from(
          { length: startOffset },
          () => null
        ),
        ...data.history,
      ]
    : [];

  const chartData =
    data?.history.map((day) => ({
      date: day.date,
      label: day.date.slice(5),
      activities: day.completedTasks,
      xp: day.xp,
    })) ?? [];

  return (
    <section className="dsa-advanced-analytics">

      {/* HEADER */}

      <div className="dsa-panel-heading">

        <div>

          <h2>Learning Consistency</h2>

          <p>
            Understand your long-term
            learning habits and achievements.
          </p>

        </div>

        <Activity
          size={30}
          color="#22c55e"
        />

      </div>

      {/* PERIOD FILTER */}

      <div className="dsa-advanced-periods">

        {periods.map((item) => (

          <button
            key={item}
            type="button"
            aria-pressed={period === item}
            className={
              period === item
                ? "primary-button"
                : "secondary-button"
            }
            onClick={() => setPeriod(item)}
          >
            {item} Days
          </button>

        ))}

        <button
          type="button"
          className="secondary-button"
          disabled={loading}
          onClick={() =>
            setReload((value) => value + 1)
          }
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>

      {loading ? (

        <div className="dsa-advanced-loading">

          <LoaderCircle
            size={35}
            className="loading-spinner"
          />

          <h3>Analyzing Your Learning History</h3>

          <p>
            Preparing the last {period} days.
          </p>

        </div>

      ) : error || !data ? (

        <div className="dsa-advanced-loading">

          <p role="alert">{error}</p>

          <button
            className="primary-button"
            onClick={() =>
              setReload((value) => value + 1)
            }
          >
            Try Again
          </button>

        </div>

      ) : (

        <>

          {/* PERFORMANCE STATISTICS */}

          <div className="dsa-advanced-stat-grid">

            <article>

              <Flame
                size={27}
                color="#f97316"
              />

              <strong>
                {data.activeDays}/{period}
              </strong>

              <span>Active Days</span>

            </article>

            <article>

              <Target
                size={27}
                color="#22c55e"
              />

              <strong>
                {data.totalActivities}
              </strong>

              <span>Activities Completed</span>

            </article>

            <article>

              <Activity
                size={27}
                color="#60a5fa"
              />

              <strong>
                {data.consistency}%
              </strong>

              <span>Consistency</span>

            </article>

            <article>

              <Zap
                size={27}
                color="#eab308"
              />

              <strong>
                {data.totalXP.toLocaleString()}
              </strong>

              <span>Recorded XP Earned</span>

            </article>

          </div>

          {/* CONTRIBUTION HEATMAP */}

          <section className="dsa-panel">

            <div className="dsa-panel-heading">

              <div>

                <h2>Learning Contribution Heatmap</h2>

                <p>
                  {formatDate(data.startDate)}
                  {" — "}
                  {formatDate(data.endDate)}
                </p>

              </div>

              <CalendarDays
                size={27}
                color="#22c55e"
              />

            </div>

            <div className="dsa-heatmap-scroll">

              <div className="dsa-heatmap-layout">

                <div className="dsa-heatmap-weekdays">

                  {weekdays.map((day) => (

                    <span key={day}>{day}</span>

                  ))}

                </div>

                <div className="dsa-heatmap-grid">

                  {heatmapCells.map(
                    (day, index) =>

                      day ? (

                        <button
                          key={day.date}
                          type="button"
                          className={
                            `dsa-heatmap-cell ${
                              selectedDate === day.date
                                ? "selected"
                                : ""
                            }`
                          }
                          style={{
                            background:
                              getHeatmapColor(
                                day.completedTasks,
                                day.completed
                              ),
                          }}
                          title={
                            `${formatDate(day.date)}: ` +
                            `${day.completedTasks} activities`
                          }
                          aria-label={
                            `${formatDate(day.date)}, ` +
                            `${day.completedTasks} completed activities`
                          }
                          aria-pressed={
                            selectedDate === day.date
                          }
                          onClick={() =>
                            setSelectedDate(day.date)
                          }
                        />

                      ) : (

                        <span
                          key={`empty-${index}`}
                          className="dsa-heatmap-empty-cell"
                        />

                      )
                  )}

                </div>

              </div>

            </div>

            {/* HEATMAP LEGEND */}

            <div className="dsa-heatmap-legend">

              <span>Less</span>

              {[
                "#88888825",
                "#166534",
                "#15803d",
                "#16a34a",
                "#22c55e",
              ].map((color) => (

                <i
                  key={color}
                  style={{ background: color }}
                />

              ))}

              <span>More</span>

            </div>

            {/* SELECTED DATE DETAILS */}

            {selectedDay && (

              <div className="dsa-heatmap-details">

                <h3>
                  {formatDate(selectedDay.date)}
                </h3>

                <div>

                  <span>
                    Activities:
                    {" "}
                    <strong>
                      {selectedDay.completedTasks}/
                      {selectedDay.totalTasks}
                    </strong>
                  </span>

                  <span>
                    XP:
                    {" "}
                    <strong>
                      +{selectedDay.xp}
                    </strong>
                  </span>

                  <span>
                    Status:
                    {" "}
                    <strong>
                      {selectedDay.completed
                        ? "Completed"
                        : selectedDay.totalTasks > 0
                          ? "Incomplete"
                          : "No Target Recorded"}
                    </strong>
                  </span>

                </div>

              </div>

            )}

          </section>

          {/* ACTIVITY PERFORMANCE */}

          <section className="dsa-panel">

            <h2>Activity Performance</h2>

            <p className="dsa-muted">
              Completed daily learning and
              practice activities.
            </p>

            <div className="dsa-analytics-chart">

              <ResponsiveContainer
                width="100%"
                height={280}
              >

                <BarChart data={chartData}>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#88888830"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    stroke="#888888"
                    fontSize={10}
                    minTickGap={20}
                  />

                  <YAxis
                    stroke="#888888"
                    allowDecimals={false}
                    domain={[0, "auto"]}
                  />

                  <Tooltip />

                  <Bar
                    dataKey="activities"
                    name="Completed Activities"
                    fill="#22c55e"
                    radius={[4, 4, 0, 0]}
                  />

                </BarChart>

              </ResponsiveContainer>

            </div>

          </section>

          {/* XP PERFORMANCE */}

          <section className="dsa-panel">

            <h2>Experience Points History</h2>

            <p className="dsa-muted">
              XP earned through recorded DSA
              activities and milestone rewards.
            </p>

            <div className="dsa-analytics-chart">

              <ResponsiveContainer
                width="100%"
                height={280}
              >

                <AreaChart data={chartData}>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#88888830"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    stroke="#888888"
                    fontSize={10}
                    minTickGap={20}
                  />

                  <YAxis
                    stroke="#888888"
                    allowDecimals={false}
                  />

                  <Tooltip />

                  <Area
                    type="monotone"
                    dataKey="xp"
                    name="XP Earned"
                    stroke="#eab308"
                    fill="#eab30825"
                    strokeWidth={2}
                  />

                </AreaChart>

              </ResponsiveContainer>

            </div>

          </section>

          {/* LEARNING INSIGHTS */}

          <section className="dsa-panel">

            <h2>Learning Insights</h2>

            <div className="dsa-advanced-insights">

              <article>

                <Flame
                  size={28}
                  color="#f97316"
                />

                <div>

                  <h3>Consistency</h3>

                  <p>
                    {data.consistency >= 80
                      ? "You are maintaining a consistent learning routine."
                      : data.consistency >= 50
                        ? "You are building a good routine. Aim to study more consistently."
                        : "Start with small daily learning activities and gradually build consistency."}
                  </p>

                </div>

              </article>

              <article>

                <Target
                  size={28}
                  color="#22c55e"
                />

                <div>

                  <h3>Activity Completion</h3>

                  <p>
                    You completed
                    {" "}{data.completedDays}
                    {" "}daily targets and
                    {" "}{data.completionRate}%
                    {" "}of recorded assigned
                    activities during this period.
                  </p>

                </div>

              </article>

              <article>

                <Zap
                  size={28}
                  color="#eab308"
                />

                <div>

                  <h3>Reward Performance</h3>

                  <p>
                    You earned
                    {" "}{data.totalXP}
                    {" "}recorded XP during the last
                    {" "}{period} days.
                  </p>

                </div>

              </article>

            </div>

          </section>

        </>

      )}

    </section>
  );
}

export default function DSAAdvancedAnalytics() {

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <AdvancedWorkspace
      key={userId}
      userId={userId}
    />
  );
}
