
import {
  Sun,
  Moon,
  Palette,
  RotateCcw,
  Check,
  Settings as SettingsIcon,
} from "lucide-react";

import { motion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";

const accentColors = [
  { name: "Monochrome", value: "" },
  { name: "Lavender", value: "#a78bfa" },
  { name: "Emerald", value: "#10b981" },
  { name: "Ocean", value: "#3b82f6" },
  { name: "Rose", value: "#f472b6" },
  { name: "Gold", value: "#eab308" },
  { name: "Crimson", value: "#ef4444" },
  { name: "Orange", value: "#f97316" },
];

export default function Settings() {
  const {
    theme,
    toggleTheme,
    accent,
    setAccent,
    resetTheme,
  } = useTheme();

  return (
    <motion.div
      className="settings-page"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="page-heading">
        <p className="eyebrow">PERSONALIZATION</p>
        <h1>Settings</h1>
        <p>Make AuraOS feel like your own workspace.</p>
      </div>

      <section className="dashboard-panel settings-section">
        <div className="panel-header">
          <div>
            <h2>Appearance</h2>
            <p>Choose your preferred workspace theme.</p>
          </div>

          <Palette size={22} />
        </div>

        <div className="theme-options">
          <button
            className={`theme-option ${
              theme === "dark" ? "selected" : ""
            }`}
            onClick={() => {
              if (theme !== "dark") toggleTheme();
            }}
            aria-pressed={theme === "dark"}
          >
            <div className="theme-preview dark-preview">
              <div className="preview-sidebar"></div>

              <div className="preview-main">
                <div className="preview-line"></div>

                <div className="preview-cards">
                  <div></div>
                  <div></div>
                </div>

                <div className="preview-large"></div>
              </div>
            </div>

            <div className="theme-option-label">
              <Moon size={19} />
              <span>Dark Mode</span>

              {theme === "dark" && <Check size={18} />}
            </div>
          </button>

          <button
            className={`theme-option ${
              theme === "light" ? "selected" : ""
            }`}
            onClick={() => {
              if (theme !== "light") toggleTheme();
            }}
            aria-pressed={theme === "light"}
          >
            <div className="theme-preview light-preview">
              <div className="preview-sidebar"></div>

              <div className="preview-main">
                <div className="preview-line"></div>

                <div className="preview-cards">
                  <div></div>
                  <div></div>
                </div>

                <div className="preview-large"></div>
              </div>
            </div>

            <div className="theme-option-label">
              <Sun size={19} />
              <span>Day Mode</span>

              {theme === "light" && <Check size={18} />}
            </div>
          </button>
        </div>
      </section>

      <section className="dashboard-panel settings-section">
        <div className="panel-header">
          <div>
            <h2>Accent Color</h2>
            <p>Personalize the highlights of your workspace.</p>
          </div>

          <Palette size={22} />
        </div>

        <div className="accent-options">
          {accentColors.map((color) => (
            <button
              key={color.name}
              className={`accent-option ${
                accent === color.value ? "selected" : ""
              }`}
              onClick={() => setAccent(color.value)}
              aria-pressed={accent === color.value}
            >
              <span
                className="color-swatch"
                style={{
                  background:
                    color.value ||
                    "linear-gradient(135deg, #fff 50%, #111 50%)",
                }}
              />

              <span>{color.name}</span>

              {accent === color.value && <Check size={16} />}
            </button>
          ))}
        </div>

        <div className="custom-color">
          <div>
            <h3>Custom Color</h3>
            <p>Choose any color you like.</p>
          </div>

          <input
            type="color"
            aria-label="Custom accent color"
            value={accent || "#a78bfa"}
            onChange={(event) => setAccent(event.target.value)}
          />
        </div>
      </section>

      <section className="dashboard-panel settings-section">
        <div className="panel-header">
          <div>
            <h2>Reset Appearance</h2>
            <p>Restore the original black-and-white theme.</p>
          </div>

          <SettingsIcon size={22} />
        </div>

        <button
          className="secondary-button"
          onClick={resetTheme}
        >
          <RotateCcw size={18} />
          Reset to Default
        </button>
      </section>

      <section className="dashboard-panel">
        <h2>About AuraOS</h2>
        <p className="about-description">
          AuraOS is your personal student operating system,
          designed to bring academics, productivity, learning
          and personal growth into one workspace.
        </p>

        <p className="version-text">Version 2.0.0</p>
      </section>
    </motion.div>
  );
}
