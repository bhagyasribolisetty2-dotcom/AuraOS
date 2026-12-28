
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider } from "./context/AuthContext";
import ProgrammingAnalytics from "./pages/ProgrammingAnalytics";
import Programming from "./pages/Programming";
import DSA from "./pages/DSA";
import DSAAnalytics from "./pages/DSAAnalytics";
import Achievements from "./pages/Achievements";
import DSARoadmap from "./pages/DSARoadmap";
import DSATopic from "./pages/DSATopic";
import ProgrammingRoadmap from "./pages/ProgrammingRoadmap";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import ProgrammingTopic from "./pages/ProgrammingTopic";
import Dashboard from "./pages/Dashboard";
import Subjects from "./pages/Subjects";
import QuestionPapers from "./pages/QuestionPapers";
import QuestionPaperDetails from "./pages/QuestionPaperDetails";
import SubjectDetails from "./pages/SubjectDetails";
import TopicLearning from "./pages/TopicLearning";
import LearningAnalytics from "./pages/LearningAnalytics";

import Settings from "./pages/Settings";
import Placeholder from "./pages/Placeholder";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Profile from "./pages/Profile";

import "./App.css";

const modules = [
  {
    path: "today",
    title: "Today's Planner",
    description: "Manage your daily schedule and activities.",
  },
  {
    path: "papers",
    title: "Question Papers",
    description: "Manage and practice previous examination papers.",
  },
  {
    path: "attendance",
    title: "Attendance Tracker",
    description: "Monitor your subject-wise attendance.",
  },
  {
    path: "grades",
    title: "SGPA & CGPA",
    description: "Calculate and track your academic performance.",
  },
  
  {
    path: "dsa",
    title: "DSA & LeetCode",
    description: "Improve your daily problem-solving skills.",
  },
  {
    path: "tasks",
    title: "To-Do List",
    description: "Create, organize and complete your daily tasks.",
  },
  {
    path: "planner",
    title: "Study Planner",
    description: "Build personalized and recurring study timetables.",
  },
  {
    path: "notes",
    title: "Personal Notes",
    description: "Capture and organize your knowledge.",
  },
  {
    path: "diary",
    title: "Personal Diary",
    description: "Reflect on your experiences and personal growth.",
  },
  {
    path: "ai",
    title: "Aura AI",
    description: "Your intelligent personal learning assistant.",
  },
];

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>

            {/* PUBLIC AUTHENTICATION PAGES */}

            <Route
              path="/login"
              element={<Login />}
            />

            <Route
              path="/register"
              element={<Register />}
            />

            <Route
              path="/forgot-password"
              element={<ForgotPassword />}
            />

            {/* PROTECTED APPLICATION */}

            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Layout />}>

                {/* DASHBOARD */}

                <Route
                  index
                  element={<Dashboard />}
                />

                {/* SUBJECT MANAGEMENT */}

                <Route
                  path="subjects"
                  element={<Subjects />}
                />
                <Route
  path="papers"
  element={<QuestionPapers />}
/>
<Route
  path="papers/:paperId"
  element={<QuestionPaperDetails />}
/>

                <Route
                  path="subjects/:subjectId"
                  element={<SubjectDetails />}
                />

                <Route
                  path="subjects/:subjectId/modules/:moduleId/topics/:topicId"
                  element={<TopicLearning />}
                />

                {/* LEARNING ANALYTICS */}

                <Route
                  path="analytics"
                  element={<LearningAnalytics />}
                />
                <Route
  path="programming"
  element={<Programming />}
/>
<Route
  path="programming/analytics"
  element={<ProgrammingAnalytics />}
/>

<Route
  path="programming/:languageId"
  element={<ProgrammingRoadmap />}
/>
<Route
  path="programming/:languageId/topics/:topicId"
  element={<ProgrammingTopic />}
/>
{/* DSA LEARNING SYSTEM */}

<Route
  path="dsa"
  element={<DSA />}
/>
<Route
  path="dsa/analytics"
  element={<DSAAnalytics />}
/>
<Route
  path="achievements"
  element={<Achievements />}
/>
<Route
  path="dsa/roadmap"
  element={<DSARoadmap />}
/>
<Route
  path="dsa/topics/:conceptId"
  element={<DSATopic />}
/>

                {/* ACCOUNT PAGES */}

                <Route
                  path="settings"
                  element={<Settings />}
                />

                <Route
                  path="profile"
                  element={<Profile />}
                />

                {/* REMAINING MODULES */}

                {modules.map((module) => (
                  <Route
                    key={module.path}
                    path={module.path}
                    element={
                      <Placeholder
                        title={module.title}
                        description={module.description}
                      />
                    }
                  />
                ))}

              </Route>
            </Route>

            {/* UNKNOWN ROUTES */}

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />

          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
