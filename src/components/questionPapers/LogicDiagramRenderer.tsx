
import type {
  LogicDiagram,
  LogicGate,
} from "../../types/academicDiagram";

// ========================================
// COMPONENT PROPS
// ========================================

interface LogicDiagramRendererProps {
  diagram: LogicDiagram;
}

const STROKE = "#334155";
const TEXT = "#172033";
const GATE_FILL = "#f1f5f9";

// ========================================
// LOGIC GATE SYMBOL
// ========================================

function LogicGateSymbol({
  gate,
}: {
  gate: LogicGate;
}) {
  const {
    x,
    y,
    width,
    height,
    type,
    inputCount,
    label,
  } = gate;

  const unary =
    type === "NOT" ||
    type === "BUFFER";

  const inverted =
    type === "NOT" ||
    type === "NAND" ||
    type === "NOR" ||
    type === "XNOR";

  const andFamily =
    type === "AND" ||
    type === "NAND";

  const xorFamily =
    type === "XOR" ||
    type === "XNOR";

  const inputs = unary
    ? 1
    : Math.max(2, Math.min(8, inputCount));

  const bodyEnd = inverted ? 80 : 90;

  const inputPositions = Array.from(
    { length: inputs },
    (_, index) =>
      inputs === 1
        ? 30
        : 10 + (index * 40) / (inputs - 1)
  );

  const shapeProps = {
    fill: GATE_FILL,
    stroke: STROKE,
    strokeWidth: 1.8,
    strokeLinejoin: "round" as const,
    vectorEffect: "non-scaling-stroke" as const,
  };

  return (
    <g>
      <g
        transform={
          `translate(${x}, ${y}) ` +
          `scale(${width / 100}, ${height / 60})`
        }
      >
        {/* INPUT PINS */}

        {inputPositions.map((pinY, index) => (
          <line
            key={index}
            x1={0}
            y1={pinY}
            x2={unary ? 20 : 37}
            y2={pinY}
            stroke={STROKE}
            strokeWidth={1.8}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* AND / NAND */}

        {andFamily && (
          <path
            d={
              `M 20 2 ` +
              `H ${bodyEnd - 28} ` +
              `A 28 28 0 0 1 ` +
              `${bodyEnd - 28} 58 ` +
              `H 20 Z`
            }
            {...shapeProps}
          />
        )}

        {/* OR / NOR / XOR / XNOR */}

        {!andFamily && !unary && (
          <path
            d={
              `M 20 2 ` +
              `Q ${bodyEnd - 20} 0 ${bodyEnd} 30 ` +
              `Q ${bodyEnd - 20} 60 20 58 ` +
              `Q 44 30 20 2 Z`
            }
            {...shapeProps}
          />
        )}

        {/* XOR / XNOR EXTRA CURVE */}

        {xorFamily && (
          <path
            d="M 12 2 Q 36 30 12 58"
            fill="none"
            stroke={STROKE}
            strokeWidth={1.8}
            vectorEffect="non-scaling-stroke"
          />
        )}

        {/* NOT / BUFFER */}

        {unary && (
          <polygon
            points={
              `20,2 20,58 ${bodyEnd},30`
            }
            {...shapeProps}
          />
        )}

        {/* INVERSION BUBBLE */}

        {inverted && (
          <circle
            cx={bodyEnd + 5}
            cy={30}
            r={5}
            fill="#ffffff"
            stroke={STROKE}
            strokeWidth={1.8}
            vectorEffect="non-scaling-stroke"
          />
        )}

        {/* OUTPUT PIN */}

        <line
          x1={inverted ? bodyEnd + 10 : bodyEnd}
          y1={30}
          x2={100}
          y2={30}
          stroke={STROKE}
          strokeWidth={1.8}
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* GATE LABEL */}

      <text
        x={x + width / 2}
        y={y + height + 17}
        textAnchor="middle"
        fontSize={12}
        fontWeight={600}
        fill={TEXT}
      >
        {label || type}
      </text>
    </g>
  );
}

// ========================================
// MAIN LOGIC DIAGRAM RENDERER
// ========================================

export default function LogicDiagramRenderer({
  diagram,
}: LogicDiagramRendererProps) {
  return (
    <figure
      className="iq-academic-logic"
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
            fontFamily: "Arial, sans-serif",
          }}
        >
          <title>{diagram.title}</title>

          <rect
            width={diagram.width}
            height={diagram.height}
            fill="#ffffff"
          />

          {/* CIRCUIT WIRES */}

          {diagram.wires.map((wire) => {
            if (wire.points.length < 2) {
              return null;
            }

            const points = wire.points
              .map(
                (point) =>
                  `${point.x},${point.y}`
              )
              .join(" ");

            const labelPoint =
              wire.points[
                Math.floor(wire.points.length / 2)
              ];

            return (
              <g key={wire.id}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={STROKE}
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                />

                {wire.label && (
                  <text
                    x={labelPoint.x}
                    y={labelPoint.y - 10}
                    textAnchor="middle"
                    fontSize={12}
                    fill={TEXT}
                  >
                    {wire.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* LOGIC GATES */}

          {diagram.gates.map((gate) => (
            <LogicGateSymbol
              key={gate.id}
              gate={gate}
            />
          ))}

          {/* ELECTRICAL JUNCTIONS */}

          {diagram.junctions.map((junction) => (
            <circle
              key={junction.id}
              cx={junction.x}
              cy={junction.y}
              r={3.5}
              fill={STROKE}
            />
          ))}

          {/* INPUT AND OUTPUT TERMINALS */}

          {diagram.terminals.map((terminal) => (
            <g key={terminal.id}>
              <circle
                cx={terminal.x}
                cy={terminal.y}
                r={4}
                fill="#ffffff"
                stroke={STROKE}
                strokeWidth={1.8}
              />

              <text
                x={
                  terminal.type === "input"
                    ? terminal.x - 12
                    : terminal.x + 12
                }
                y={terminal.y}
                textAnchor={
                  terminal.type === "input"
                    ? "end"
                    : "start"
                }
                dominantBaseline="middle"
                fontSize={14}
                fontWeight={600}
                fill={TEXT}
              >
                {terminal.label}
              </text>
            </g>
          ))}

          {/* ACADEMIC ANNOTATIONS */}

          {diagram.annotations.map(
            (annotation) => (
              <text
                key={annotation.id}
                x={annotation.x}
                y={annotation.y}
                textAnchor={
                  annotation.align ?? "middle"
                }
                fontSize={13}
                fill={TEXT}
              >
                {annotation.text}
              </text>
            )
          )}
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
