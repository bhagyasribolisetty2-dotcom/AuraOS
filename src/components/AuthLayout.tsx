
import type { ReactNode } from "react";
import { Layers3, Sun, Moon } from "lucide-react";
import { motion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";
import "../styles/auth.css";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  description: string;
}

export default function AuthLayout({
  children,
  title,
  description,
}: AuthLayoutProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="auth-page">
      <div className="auth-background"></div>

      <button
        className="auth-theme-button"
        onClick={toggleTheme}
        aria-label="Switch theme"
      >
        {theme === "dark" ? (
          <Sun size={22} />
        ) : (
          <Moon size={22} />
        )}
      </button>

      <motion.div
        className="auth-container"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="auth-brand">
          <div className="auth-logo">
            <Layers3 size={30} />
          </div>

          <h1>AuraOS.</h1>
        </div>

        <p className="auth-brand-caption">
          STUDENT OPERATING SYSTEM
        </p>

        <div className="auth-card">
          <div className="auth-heading">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>

          {children}
        </div>

        <p className="auth-footer">
          Learn. Organize. Achieve.
        </p>

        <p className="auth-copyright">
          © 2026 AuraOS
        </p>
      </motion.div>
    </div>
  );
}
