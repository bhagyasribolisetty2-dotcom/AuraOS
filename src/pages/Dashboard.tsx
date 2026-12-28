
import {
  BookOpen,
  ListChecks,
  Code2,
  Flame,
  CalendarDays,
  ArrowUpRight,
  Clock,
  GraduationCap,
  NotebookPen,
  Bot,
  Plus,
} from "lucide-react";

import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const stats = [
  {
    title: "Study Progress",
    value: "0%",
    description: "Overall syllabus completion",
    icon: BookOpen,
    path: "/subjects",
  },
  {
    title: "Tasks Completed",
    value: "0/0",
    description: "Today's productivity",
    icon: ListChecks,
    path: "/tasks",
  },
  {
    title: "DSA Problems",
    value: "0",
    description: "Total problems solved",
    icon: Code2,
    path: "/dsa",
  },
  {
    title: "Study Streak",
    value: "0 days",
    description: "Keep showing up",
    icon: Flame,
    path: "/analytics",
  },
];

const weeklyData = [
  { day: "Mon", hours: 0 },
  { day: "Tue", hours: 0 },
  { day: "Wed", hours: 0 },
  { day: "Thu", hours: 0 },
  { day: "Fri", hours: 0 },
  { day: "Sat", hours: 0 },
  { day: "Sun", hours: 0 },
];

const quickActions = [
  {
    title: "Add Subject",
    description: "Organize your academics",
    icon: GraduationCap,
    path: "/subjects",
  },
  {
    title: "Create Task",
    description: "Plan your next move",
    icon: ListChecks,
    path: "/tasks",
  },
  {
    title: "Write Notes",
    description: "Capture your knowledge",
    icon: NotebookPen,
    path: "/notes",
  },
  {
    title: "Ask Aura AI",
    description: "Learn something new",
    icon: Bot,
    path: "/ai",
  },
];

export default function Dashboard() {
  const today = new Date();

  const date = today.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const hour = today.getHours();

  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 17
      ? "Good afternoon"
      : "Good evening";

  return (
    <motion.div
      className="dashboard"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <section className="dashboard-welcome">
        <div>
          <p className="eyebrow">YOUR PERSONAL OPERATING SYSTEM</p>

          <h1>{greeting}.</h1>

          <p className="welcome-description">
            Every small step brings you closer to your goals.
            Make today count.
          </p>
        </div>

        <div className="date-display">
          <CalendarDays size={19} />
          <span>{date}</span>
        </div>
      </section>

      <section className="stats-grid">
        {stats.map((stat, index) => {
          const Icon = stat.icon;

          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
            >
              <Link to={stat.path} className="stat-card">
                <div className="stat-card-top">
                  <div className="stat-icon">
                    <Icon size={21} strokeWidth={1.7} />
                  </div>

                  <ArrowUpRight size={17} />
                </div>

                <p className="stat-title">{stat.title}</p>
                <h2>{stat.value}</h2>
                <p className="stat-description">
                  {stat.description}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </section>

      <div className="dashboard-grid">
        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <h2>Weekly Activity</h2>
              <p>Track your study hours</p>
            </div>

            <Clock size={20} />
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={weeklyData}>
                <CartesianGrid
                  stroke="var(--border)"
                  vertical={false}
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="day"
                  stroke="var(--text-secondary)"
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                />

                <YAxis
                  stroke="var(--text-secondary)"
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                  domain={[0, 8]}
                />

                <Tooltip
                  cursor={{ fill: "var(--surface-hover)" }}
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    color: "var(--text-primary)",
                  }}
                />

                <Bar
                  dataKey="hours"
                  fill="var(--accent)"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="chart-caption">
            Your activity will appear here as you study.
          </p>
        </section>

        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <h2>Today's Schedule</h2>
              <p>Stay organized and focused</p>
            </div>

            <CalendarDays size={20} />
          </div>

          <div className="empty-state">
            <div className="empty-icon">
              <CalendarDays size={32} strokeWidth={1.3} />
            </div>

            <h3>No activities scheduled</h3>
            <p>Create your study timetable to get started.</p>

            <Link to="/planner" className="primary-button">
              <Plus size={17} />
              Create Schedule
            </Link>
          </div>
        </section>
      </div>

      <section className="quick-actions-section">
        <div className="section-heading">
          <h2>Quick Actions</h2>
          <p>Everything you need, one click away.</p>
        </div>

        <div className="quick-actions-grid">
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                to={action.path}
                className="quick-action-card"
                key={action.title}
              >
                <div className="stat-icon">
                  <Icon size={21} strokeWidth={1.7} />
                </div>

                <div>
                  <h3>{action.title}</h3>
                  <p>{action.description}</p>
                </div>

                <ArrowUpRight size={17} />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="dashboard-panel daily-focus">
        <div>
          <p className="eyebrow">DAILY FOCUS</p>
          <h2>Discipline builds the future.</h2>
          <p>
            You don't need to be perfect.
            You need to be consistent.
          </p>
        </div>

        <Link to="/today" className="primary-button">
          View Today's Plan
          <ArrowUpRight size={17} />
        </Link>
      </section>
    </motion.div>
  );
}
