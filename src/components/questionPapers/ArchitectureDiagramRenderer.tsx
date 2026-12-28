
import { useId } from "react";

import type {
  ArchitectureDiagram,
  DiagramBlock,
  DiagramColor,
} from "../../types/academicDiagram";

// ========================================
// COMPONENT PROPS
// ========================================

interface ArchitectureDiagramRendererProps {
  diagram: ArchitectureDiagram;
}

// ========================================
// DIAGRAM COLOR PALETTE
// ========================================

const DIAGRAM_COLORS: Record<DiagramColor, string> = {
  neutral: "#e2e8f0",
  blue: "#bae6fd",
  green: "#dcfce7",
  yellow: "#fef3c7",
  purple: "#e9d5ff",
  orange: "#fed7aa",
  red: "#fecdd3",
};

const BORDER_COLOR = "#475569";
const TEXT_COLOR = "#172033";

function getColor(color?: DiagramColor): string {
  return DIAGRAM_COLORS[color ?? "neutral"]
    ?? DIAGRAM_COLORS.neutral;
}

// ========================================
// MULTILINE TEXT
// ========================================

interface DiagramTextProps {
  text: string;
  x: number;
  y: number;
  fontSize?: number;
  bold?: boolean;
  align?: "start" | "middle" | "end";
}

function DiagramText({
  text,
  x,
  y,
  fontSize = 14,
  bold = false,
  align = "middle",
}: DiagramTextProps) {
  const lines = text.split("\n");
  const lineHeight = fontSize * 1.25;

  return (
    <text
      x={x}
      y={y}
      textAnchor={align}
      dominantBaseline="middle"
      fontSize={fontSize}
      fontWeight={bold ? 600 : 400}
      fill={TEXT_COLOR}
      fontFamily="Arial, sans-serif"
    >
      {lines.map((line, index) => (
        <tspan
          key={index}
          x={x}
          y={
            y +
            (index - (lines.length - 1) / 2) *
              lineHeight
          }
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

// ========================================
// TECHNICAL BLOCK SHAPES
// ========================================

function TechnicalBlock({
  block,
}: {
  block: DiagramBlock;
}) {
  const {
    x,
    y,
    width,
    height,
    shape,
    label,
    color,
  } = block;

  const fill = getColor(color);

  const shapeProps = {
    fill,
    stroke: BORDER_COLOR,
    strokeWidth: 1.5,
    strokeLinejoin: "round" as const,
  };

  let labelY = y + height / 2;

  if (shape === "alu") {
    labelY = y + height * 0.65;
  }

  if (shape === "adder") {
    labelY = y + height * 0.25;
  }

  return (
    <g>
      {shape === "alu" ? (
        <polygon
          points={[
            `${x},${y}`,
            `${x + width * 0.3},${y}`,
            `${x + width * 0.38},${y + height * 0.35}`,
            `${x + width * 0.62},${y + height * 0.35}`,
            `${x + width * 0.7},${y}`,
            `${x + width},${y}`,
            `${x + width * 0.85},${y + height}`,
            `${x + width * 0.15},${y + height}`,
          ].join(" ")}
          {...shapeProps}
        />
      ) : shape === "adder" ? (
        <polygon
          points={[
            `${x + width * 0.15},${y}`,
            `${x + width * 0.85},${y}`,
            `${x + width},${y + height}`,
            `${x + width * 0.65},${y + height}`,
            `${x + width * 0.58},${y + height * 0.55}`,
            `${x + width * 0.42},${y + height * 0.55}`,
            `${x + width * 0.35},${y + height}`,
            `${x},${y + height}`,
          ].join(" ")}
          {...shapeProps}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={shape === "rounded" ? 8 : 0}
          {...shapeProps}
        />
      )}

      <DiagramText
        text={label}
        x={x + width / 2}
        y={labelY}
        fontSize={14}
        bold
      />
    </g>
  );
}

// ========================================
// ARCHITECTURE DIAGRAM RENDERER
// ========================================

export default function ArchitectureDiagramRenderer({
  diagram,
}: ArchitectureDiagramRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const arrowId = `academic-arrow-${uniqueId}`;

  return (
    <figure
      className="iq-academic-architecture"
      style={{
        margin: "16px 0",
        maxWidth: "100%",
      }}
    >
      <div
        style={{
          overflowX: "auto",
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          padding: 16,
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={
            `0 0 ${diagram.width} ${diagram.height}`
          }
          role="img"
          aria-label={diagram.title}
          style={{
            display: "block",
            width: "100%",
            minWidth: diagram.width,
            height: "auto",
            background: "#ffffff",
          }}
        >
          <title>{diagram.title}</title>

          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 0 L 10 5 L 0 10 Z"
                fill={BORDER_COLOR}
              />
            </marker>
          </defs>

          <rect
            x={0}
            y={0}
            width={diagram.width}
            height={diagram.height}
            fill="#ffffff"
          />

          {/* FUNCTIONAL UNIT BOUNDARIES */}

          {diagram.groups.map((group) => (
            <g key={group.id}>
              <rect
                x={group.x}
                y={group.y}
                width={group.width}
                height={group.height}
                fill="#f8fafc"
                stroke={BORDER_COLOR}
                strokeWidth={1.5}
                strokeDasharray="7 5"
              />

              <DiagramText
                text={group.label}
                x={group.x + 12}
                y={group.y + 16}
                fontSize={15}
                bold
                align="start"
              />
            </g>
          ))}

          {/* INTERNAL CONNECTIONS AND BUSES */}

          {diagram.connections.map((connection) => {
            if (connection.points.length < 2) {
              return null;
            }

            const points = connection.points
              .map((point) => `${point.x},${point.y}`)
              .join(" ");

            const startArrow =
              connection.direction === "backward" ||
              connection.direction === "both";

            const endArrow =
              connection.direction === "forward" ||
              connection.direction === "both";

            const labelPoint =
              connection.points[
                Math.floor(
                  (connection.points.length - 1) / 2
                )
              ];

            const nextPoint =
              connection.points[
                Math.floor(
                  (connection.points.length - 1) / 2
                ) + 1
              ];

            return (
              <g key={connection.id}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={BORDER_COLOR}
                  strokeWidth={
                    connection.style === "bus" ? 5 : 1.8
                  }
                  strokeDasharray={
                    connection.style === "dashed"
                      ? "6 4"
                      : undefined
                  }
                  strokeLinejoin="round"
                  markerStart={
                    startArrow
                      ? `url(#${arrowId})`
                      : undefined
                  }
                  markerEnd={
                    endArrow
                      ? `url(#${arrowId})`
                      : undefined
                  }
                />

                {connection.label && (
                  <DiagramText
                    text={connection.label}
                    x={(labelPoint.x + nextPoint.x) / 2}
                    y={
                      (labelPoint.y + nextPoint.y) / 2 - 12
                    }
                    fontSize={12}
                  />
                )}
              </g>
            );
          })}

          {/* TECHNICAL COMPONENTS */}

          {diagram.blocks.map((block) => (
            <TechnicalBlock
              key={block.id}
              block={block}
            />
          ))}

          {/* REGISTER BANKS AND QUEUES */}

          {diagram.registerBanks.map((bank) => (
            <g key={bank.id}>
              <DiagramText
                text={bank.label}
                x={bank.x + bank.width / 2}
                y={bank.y - 14}
                fontSize={13}
                bold
              />

              {bank.rows.map((row, rowIndex) => {
                if (row.cells.length === 0) {
                  return null;
                }

                const cellWidth =
                  bank.width / row.cells.length;

                const rowY =
                  bank.y +
                  rowIndex * bank.rowHeight;

                return (
                  <g key={rowIndex}>
                    {row.cells.map((cell, cellIndex) => {
                      const cellX =
                        bank.x + cellIndex * cellWidth;

                      return (
                        <g key={cellIndex}>
                          <rect
                            x={cellX}
                            y={rowY}
                            width={cellWidth}
                            height={bank.rowHeight}
                            fill={getColor(cell.color)}
                            stroke={BORDER_COLOR}
                            strokeWidth={1}
                          />

                          <DiagramText
                            text={cell.label}
                            x={cellX + cellWidth / 2}
                            y={rowY + bank.rowHeight / 2}
                            fontSize={13}
                          />
                        </g>
                      );
                    })}

                    {row.label && (
                      <DiagramText
                        text={row.label}
                        x={bank.x + bank.width + 12}
                        y={rowY + bank.rowHeight / 2}
                        fontSize={12}
                        align="start"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          ))}

          {/* TECHNICAL ANNOTATIONS */}

          {diagram.annotations.map((annotation) => (
            <DiagramText
              key={annotation.id}
              text={annotation.text}
              x={annotation.x}
              y={annotation.y}
              fontSize={13}
              align={annotation.align ?? "middle"}
            />
          ))}
        </svg>
      </div>

      <figcaption
        style={{
          textAlign: "center",
          fontWeight: 600,
          marginTop: 10,
          fontSize: 14,
        }}
      >
        {diagram.title}
      </figcaption>
    </figure>
  );
}
