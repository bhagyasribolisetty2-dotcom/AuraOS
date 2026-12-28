
import {
  Brain,
  BookOpen,
  Cpu,
  Database,
  Network,
  Lightbulb,
  Settings,
  Target,
  Layers3,
  Code,
  Calculator,
  Workflow,
  ArrowRight,
  Image,
  CheckCircle2,
} from "lucide-react";

import { parseAIJson } from "../services/aiContentParser";

import "../styles/aiInteractive.css";

interface VisualSection {
  title: string;
  icon: string;
  color: string;
  points: string[];
}

interface VisualCard {
  title: string;
  subtitle: string;
  layout: string;
  definition: string;
  sections: VisualSection[];
  diagram: {
    title: string;
    steps: string[];
  };
  example: string;
  takeaway: string;
}

const icons = {
  brain: Brain,
  book: BookOpen,
  cpu: Cpu,
  database: Database,
  network: Network,
  lightbulb: Lightbulb,
  gear: Settings,
  target: Target,
  layers: Layers3,
  code: Code,
  calculator: Calculator,
  workflow: Workflow,
};

const colors: Record<
  string,
  { background: string; foreground: string }
> = {
  blue: {
    background: "#e4f1ff",
    foreground: "#155a9c",
  },
  green: {
    background: "#e2f5e7",
    foreground: "#20743c",
  },
  purple: {
    background: "#f0e5fc",
    foreground: "#713caf",
  },
  orange: {
    background: "#fff0dc",
    foreground: "#b46614",
  },
  pink: {
    background: "#fce5ef",
    foreground: "#ad356c",
  },
  cyan: {
    background: "#dcf6f7",
    foreground: "#167d87",
  },
};

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isStringArray(
  value: unknown
): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => typeof item === "string"
    )
  );
}

function parseVisualCards(
  content: string
): VisualCard[] {
  const data = parseAIJson(content);

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("No visual cards were generated.");
  }

  return data.slice(0, 6).map((card) => {
    if (
      !isRecord(card) ||
      typeof card.title !== "string" ||
      typeof card.definition !== "string" ||
      !Array.isArray(card.sections) ||
      card.sections.length === 0
    ) {
      throw new Error("Invalid visual card format.");
    }

    const sections = card.sections
      .slice(0, 6)
      .map((section) => {
        if (
          !isRecord(section) ||
          typeof section.title !== "string" ||
          !isStringArray(section.points)
        ) {
          throw new Error("Invalid visual section.");
        }

        return {
          title: section.title,
          icon:
            typeof section.icon === "string"
              ? section.icon
              : "book",
          color:
            typeof section.color === "string"
              ? section.color
              : "blue",
          points: section.points.slice(0, 8),
        };
      });

    const diagram = isRecord(card.diagram)
      ? card.diagram
      : {};

    return {
      title: card.title,
      subtitle:
        typeof card.subtitle === "string"
          ? card.subtitle
          : "",
      layout:
        typeof card.layout === "string"
          ? card.layout
          : "explanation",
      definition: card.definition,
      sections,
      diagram: {
        title:
          typeof diagram.title === "string"
            ? diagram.title
            : "",
        steps: isStringArray(diagram.steps)
          ? diagram.steps.slice(0, 8)
          : [],
      },
      example:
        typeof card.example === "string"
          ? card.example
          : "",
      takeaway:
        typeof card.takeaway === "string"
          ? card.takeaway
          : "",
    };
  });
}

function VisualCardItem({
  card,
  index,
}: {
  card: VisualCard;
  index: number;
}) {
  return (
    <article className="visual-study-card">

      <header className="visual-card-header">
        <div className="visual-card-number">
          VISUAL STUDY CARD {index + 1}
        </div>

        <h2>{card.title}</h2>

        {card.subtitle && <p>{card.subtitle}</p>}
      </header>

      <div className="visual-card-definition">
        {card.definition}
      </div>

      <div
        className={`visual-card-grid ${
          card.layout === "process"
            ? "process-layout"
            : ""
        }`}
      >
        {card.sections.map((section, i) => {
          const color =
            Object.hasOwn(colors, section.color)
              ? colors[section.color]
              : colors.blue;

          const Icon =
            Object.hasOwn(icons, section.icon)
              ? icons[
                  section.icon as keyof typeof icons
                ]
              : BookOpen;

          return (
            <section
              key={i}
              className="visual-card-section"
              style={{
                background: color.background,
                color: color.foreground,
                borderColor: `${color.foreground}35`,
              }}
            >
              <div className="visual-section-icon">
                <Icon size={38} />
              </div>

              <h3>{section.title}</h3>

              <ul>
                {section.points.map((point, j) => (
                  <li key={j}>{point}</li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {card.diagram.steps.length > 1 && (
        <div className="visual-diagram">
          <h3>
            {card.diagram.title || "Concept Flow"}
          </h3>

          <div className="visual-diagram-flow">
            {card.diagram.steps.map((step, i) => (
              <div
                key={i}
                className="visual-diagram-item"
              >
                <div
                  className="visual-diagram-node"
                  style={{
                    background:
                      Object.values(colors)[
                        i % Object.keys(colors).length
                      ].background,
                  }}
                >
                  <span>{i + 1}</span>
                  {step}
                </div>

                {i < card.diagram.steps.length - 1 && (
                  <ArrowRight
                    size={22}
                    className="visual-diagram-arrow"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {card.example && (
        <div className="visual-card-example">
          <Lightbulb size={26} />

          <div>
            <h3>Practical Example</h3>
            <p>{card.example}</p>
          </div>
        </div>
      )}

      {card.takeaway && (
        <footer className="visual-card-takeaway">
          <CheckCircle2 size={25} />

          <div>
            <strong>KEY TAKEAWAY</strong>
            <p>{card.takeaway}</p>
          </div>
        </footer>
      )}

    </article>
  );
}

export default function AIVisualCards({
  content,
}: {
  content: string;
}) {
  try {
    const cards = parseVisualCards(content);

    return (
      <div className="visual-cards-container">

        <div className="visual-cards-heading">
          <Image size={25} />

          <div>
            <h2>Visual Learning Cards</h2>
            <p>
              Understand complex topics visually.
            </p>
          </div>
        </div>

        {cards.map((card, index) => (
          <VisualCardItem
            key={index}
            card={card}
            index={index}
          />
        ))}

      </div>
    );
  } catch (error) {
    return (
      <div className="auth-error" role="alert">
        {error instanceof Error
          ? error.message
          : "Unable to display visual cards."}
      </div>
    );
  }
}
