
import { Link } from "react-router-dom";

import {
  Code2,
  ArrowRight,
  BookOpen,
  Network,
  GraduationCap,
  Layers3,
  BarChart3,
} from "lucide-react";

import {
  programmingLanguages,
} from "../data/programmingRoadmaps";

import "../styles/programming.css";

export default function Programming() {
  return (
    <div className="programming-page">

      <header className="programming-header">

        <div className="programming-eyebrow">
          <Code2 size={17} />
          AURA SKILL DEVELOPMENT
        </div>

        <h1>Programming Learning Hub</h1>

        <p>
          Choose your programming language and begin
          your journey from beginner to advanced developer.
        </p>

      </header>

      <section className="programming-banner">

        <div>
          <span>YOUR LEARNING JOURNEY</span>

          <h2>Learn. Practice. Master.</h2>

          <p>
            Explore interactive mind maps, AI-powered lessons,
            coding exercises and YouTube tutorials.
          </p>
        </div>

        <Network size={80} strokeWidth={1} />

      </section>

      {/* PROGRAMMING ANALYTICS */}

      <section className="programming-analytics-access">

        <div className="programming-analytics-info">

          <div className="programming-analytics-icon">
            <BarChart3 size={28} />
          </div>

          <div>

            <h3>Your Programming Journey</h3>

            <p>
              Track your learning progress, coding practice,
              interview preparation and watched tutorials.
            </p>

          </div>

        </div>

        <Link
          to="/programming/analytics"
          className="primary-button"
        >
          <BarChart3 size={19} />
          Programming Analytics
          <ArrowRight size={18} />
        </Link>

      </section>

      {/* PROGRAMMING LANGUAGES */}

      <div className="programming-section-heading">
        <h2>Explore Programming Languages</h2>

        <p>
          Select a language to explore its complete roadmap.
        </p>
      </div>

      <div className="programming-language-grid">

        {programmingLanguages.map((language) => {

          const topicCount = language.modules.reduce(
            (total, module) =>
              total + module.topics.length,
            0
          );

          return (
            <article
              className="programming-language-card"
              key={language.id}
              style={{
                borderTopColor: language.color,
              }}
            >

              <div className="programming-card-top">

                <div
                  className="programming-language-logo"
                  style={{
                    color: language.color,
                    background: `${language.color}18`,
                  }}
                >
                  {language.symbol}
                </div>

                <GraduationCap size={22} />

              </div>

              <h2>{language.name}</h2>

              <p>{language.description}</p>

              <div className="programming-card-stats">

                <span>
                  <Layers3 size={16} />
                  {language.modules.length} Modules
                </span>

                <span>
                  <BookOpen size={16} />
                  {topicCount} Concepts
                </span>

              </div>

              <div className="programming-card-level">
                Beginner to Professional
              </div>

              <Link
                className="programming-roadmap-button"
                to={`/programming/${language.id}`}
              >
                Explore Roadmap
                <ArrowRight size={18} />
              </Link>

            </article>
          );
        })}

      </div>

    </div>
  );
}
