
import { Link } from "react-router-dom";

import {
  Network,
  ArrowRight,
  BookOpen,
  Layers3,
  Code2,
  CalendarCheck,
  
  BarChart3,
  Target,
  Trophy,
  Brain,
  ListChecks,
  
} from "lucide-react";

import {
  dsaModules,
  getDSATopics,
  getDSAConcepts,
  getDSALevelName,
} from "../data/dsaRoadmap";

import "../styles/dsa.css";
import DSADailyChallenge from "../components/DSADailyChallenge";

const learningFeatures = [
  {
    title: "Interactive Roadmap",
    description:
      "Explore the complete DSA learning journey.",
    icon: Network,
  },
  {
    title: "AI Learning",
    description:
      "Understand algorithms through AI explanations.",
    icon: Brain,
  },
  {
    title: "LeetCode Practice",
    description:
      "Solve problems related to your current topic.",
    icon: Code2,
  },
  {
  title: "Adaptive Daily Challenges",
  description:
    "Complete personalized learning and practice targets based on your roadmap progress.",
  icon: CalendarCheck,
},
  {
    title: "Revision System",
    description:
      "Revisit important and difficult concepts.",
    icon: ListChecks,
  },
  {
    title: "DSA Analytics",
    description:
      "Track your learning and problem-solving progress.",
    icon: BarChart3,
  },
];



export default function DSA() {

  const totalTopics = getDSATopics().length;

  const totalConcepts = getDSAConcepts().length;

  return (
    <div className="dsa-page">

      {/* PAGE HEADER */}

      <header className="dsa-header">

        <div className="dsa-eyebrow">
          <Network size={17} />
          AURA ALGORITHMIC DEVELOPMENT
        </div>

        <h1>DSA Learning Hub</h1>

        <p>
          Master Data Structures and Algorithms through
          structured learning and consistent problem solving.
        </p>

      </header>

      {/* MAIN BANNER */}

      <section className="dsa-banner">

        <div>

          <span className="dsa-eyebrow">
            YOUR PROBLEM-SOLVING JOURNEY
          </span>

          <h2>
            Think. Solve. Improve.
          </h2>

          <p>
            Learn essential algorithms, explore interactive
            mind maps and prepare for technical interviews.
          </p>

          
<div className="dsa-banner-actions">

  <Link
    to="/dsa/roadmap"
    className="primary-button"
  >
    <Network size={19} />
    Explore DSA Roadmap
    <ArrowRight size={18} />
  </Link>

  <Link
    to="/programming"
    className="secondary-button"
  >
    <Code2 size={18} />
    Programming Learning Hub
  </Link>
  <Link
  to="/dsa/analytics"
  className="secondary-button"
>
  <BarChart3 size={18} />
  DSA Analytics
</Link>

</div>


        </div>

        <Network
          size={105}
          strokeWidth={1}
          className="dsa-banner-icon"
        />

      </section>

      {/* CURRICULUM STATISTICS */}

      <section className="dsa-stat-grid">

        {[
          {
            title: "Learning Levels",
            value: dsaModules.length,
            icon: Layers3,
          },
          {
            title: "DSA Topics",
            value: totalTopics,
            icon: Network,
          },
          {
            title: "Learning Concepts",
            value: totalConcepts,
            icon: BookOpen,
          },
          {
  title: "Daily Activity Goal",
  value: "Up to 3",
  icon: Target,
},
        ].map((item) => {

          const Icon = item.icon;

          return (
            <article
              className="dsa-stat-card"
              key={item.title}
            >

              <Icon size={25} />

              <strong>{item.value}</strong>

              <span>{item.title}</span>

            </article>
          );
        })}

      </section>

      {/* DAILY DSA CHALLENGE */}

<DSADailyChallenge />

      {/* DSA CURRICULUM */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Complete DSA Curriculum</h2>

            <p>
              Explore every learning level from
              foundations to advanced algorithms.
            </p>

          </div>

          <Network size={28} />

        </div>

        <div className="dsa-module-list">

          {dsaModules.map((module, index) => {

            const conceptCount =
              module.topics.reduce(
                (total, topic) =>
                  total + topic.concepts.length,
                0
              );

            return (
              <article
                key={module.id}
                className="dsa-module-card"
                style={{
                  borderLeftColor: module.color,
                }}
              >

                <div className="dsa-module-header">

                  <div
                    className="dsa-module-number"
                    style={{
                      color: module.color,
                      background:
                        `${module.color}18`,
                    }}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </div>

                  <div className="dsa-module-info">

                    <span
                      style={{
                        color: module.color,
                      }}
                    >
                      {getDSALevelName(
                        module.level
                      ).toUpperCase()}
                    </span>

                    <h2>{module.title}</h2>

                    <p>{module.description}</p>

                  </div>

                </div>

                <div className="dsa-module-stats">

                  <span>
                    <Layers3 size={16} />
                    {module.topics.length} Topics
                  </span>

                  <span>
                    <BookOpen size={16} />
                    {conceptCount} Concepts
                  </span>

                </div>

                <div className="dsa-topic-tags">

                  {module.topics.map((topic) => (
                    <span key={topic.id}>
                      {topic.title}
                    </span>
                  ))}

                </div>

                <details className="dsa-module-details">

                  <summary>
                    Explore Module Concepts
                  </summary>

                  <div className="dsa-concept-list">

                    {module.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="dsa-topic-preview"
                      >

                        <h3>{topic.title}</h3>

                        <p>{topic.description}</p>

                        {topic.concepts.map(
                          (concept) => (
                            <div
                              key={concept.id}
                              className="dsa-concept-preview"
                            >

                              <BookOpen size={15} />

                              <span>
                                {concept.title}
                              </span>

                              <small>
                                {concept.estimatedMinutes} min
                              </small>

                            </div>
                          )
                        )}

                      </div>
                    ))}

                  </div>

                </details>

              </article>
            );
          })}

        </div>

      </section>

      {/* LEARNING FEATURES */}

      <section className="dsa-panel">

        <div className="dsa-panel-heading">

          <div>

            <h2>Your Learning Toolkit</h2>

            <p>
              Planned tools for the complete DSA experience.
            </p>

          </div>

          <Brain size={27} />

        </div>

        <div className="dsa-feature-grid">

          {learningFeatures.map((feature) => {

            const Icon = feature.icon;

            return (
              <article
                key={feature.title}
                className="dsa-feature-card"
              >

                <Icon size={26} />

                <h3>{feature.title}</h3>

                <p>{feature.description}</p>

              </article>
            );
          })}

        </div>

      </section>

      {/* FINAL BANNER */}

      <section className="dsa-finish-banner">

        <Trophy
          size={42}
          color="#eab308"
        />

        <div>

          <h2>Build Your Problem-Solving Skills</h2>

          <p>
            Learn consistently, practise deliberately
            and review your mistakes.
          </p>

        </div>

        <a
          href="https://leetcode.com/problemset/"
          target="_blank"
          rel="noopener noreferrer"
          className="primary-button"
        >
          Explore LeetCode
          <ArrowRight size={18} />
        </a>

      </section>

    </div>
  );
}
