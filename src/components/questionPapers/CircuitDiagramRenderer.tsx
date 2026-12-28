
import type {
  CircuitDiagram,
  CircuitComponent,
  CircuitWire,
  CircuitPinReference,
  DiagramPoint,
} from "../../types/academicDiagram";

import CircuitComponentSymbol from "./CircuitComponentSymbol";

import {
  getCircuitPinPosition,
} from "../../services/circuitSymbolService";

// ========================================
// RENDERER PROPS
// ========================================

interface CircuitDiagramRendererProps {
  diagram: CircuitDiagram;
  showPins?: boolean;
}

const STROKE = "#334155";
const TEXT = "#172033";

// ========================================
// VALIDATE COORDINATES
// ========================================

function validatePoint(
  point: DiagramPoint
): DiagramPoint {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    throw new Error(
      "Invalid circuit wire coordinates."
    );
  }

  return point;
}

// ========================================
// RESOLVE COMPONENT PIN REFERENCES
// ========================================

function resolvePin(
  reference: CircuitPinReference,
  components: Map<string, CircuitComponent>
): DiagramPoint {
  const component = components.get(
    reference.componentId
  );

  if (!component) {
    throw new Error(
      `Circuit component not found: ` +
      reference.componentId
    );
  }

  return getCircuitPinPosition(
    component,
    reference.pinId
  );
}

// ========================================
// RESOLVE WIRE GEOMETRY
// ========================================

function resolveWirePoints(
  wire: CircuitWire,
  components: Map<string, CircuitComponent>
): DiagramPoint[] {
  const points: DiagramPoint[] = [];

  // Automatically calculate the starting pin.

  if (wire.from) {
    points.push(
      resolvePin(wire.from, components)
    );
  }

  // Add intermediate routing coordinates.

  for (const point of wire.points) {
    points.push(validatePoint(point));
  }

  // Automatically calculate the ending pin.

  if (wire.to) {
    points.push(
      resolvePin(wire.to, components)
    );
  }

  // Remove consecutive duplicate coordinates.

  const uniquePoints = points.filter(
    (point, index) => {
      if (index === 0) return true;

      const previous = points[index - 1];

      return (
        point.x !== previous.x ||
        point.y !== previous.y
      );
    }
  );

  if (uniquePoints.length < 2) {
    throw new Error(
      `Wire "${wire.id}" requires ` +
      `at least two distinct points.`
    );
  }

  return uniquePoints;
}

// ========================================
// CALCULATE WIRE LABEL POSITION
// ========================================

function getWireLabelPosition(
  points: DiagramPoint[]
): DiagramPoint {
  let longestLength = -1;

  let position = {
    x: points[0].x,
    y: points[0].y,
  };

  for (
    let index = 1;
    index < points.length;
    index++
  ) {
    const start = points[index - 1];
    const end = points[index];

    const length = Math.hypot(
      end.x - start.x,
      end.y - start.y
    );

    if (length > longestLength) {
      longestLength = length;

      position = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      };
    }
  }

  return position;
}

// ========================================
// MAIN CIRCUIT DIAGRAM RENDERER
// ========================================

export default function CircuitDiagramRenderer({
  diagram,
  showPins = false,
}: CircuitDiagramRendererProps) {
  try {
    // Basic canvas validation.

    if (
      !Number.isFinite(diagram.width) ||
      !Number.isFinite(diagram.height) ||
      diagram.width < 100 ||
      diagram.height < 100 ||
      diagram.width > 2400 ||
      diagram.height > 2400
    ) {
      throw new Error(
        "Invalid circuit diagram dimensions."
      );
    }

    // Prevent excessively large diagrams.

    if (
      diagram.components.length > 100 ||
      diagram.wires.length > 250 ||
      diagram.junctions.length > 250 ||
      diagram.terminals.length > 100 ||
      diagram.annotations.length > 100 ||
      diagram.wires.some(
        (wire) => wire.points.length > 100
      )
    ) {
      throw new Error(
        "Circuit diagram exceeds rendering limits."
      );
    }

    // Build the component lookup table.

    const components = new Map<
      string,
      CircuitComponent
    >();

    for (const component of diagram.components) {
      if (components.has(component.id)) {
        throw new Error(
          `Duplicate component ID: ${component.id}`
        );
      }

      components.set(
        component.id,
        component
      );
    }

    // Resolve all electrical wire endpoints.

    const resolvedWires = diagram.wires.map(
      (wire) => ({
        wire,
        points: resolveWirePoints(
          wire,
          components
        ),
      })
    );

    return (
      <figure
        className="iq-academic-circuit"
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
              `0 0 ${diagram.width} ` +
              `${diagram.height}`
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

            {/* WHITE DRAWING CANVAS */}

            <rect
              width={diagram.width}
              height={diagram.height}
              fill="#ffffff"
            />

            {/* ELECTRICAL WIRES */}

            {resolvedWires.map(
              ({ wire, points }) => (
                <polyline
                  key={wire.id}
                  points={points
                    .map(
                      (point) =>
                        `${point.x},${point.y}`
                    )
                    .join(" ")}
                  fill="none"
                  stroke={STROKE}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )
            )}

            {/* ELECTRONIC COMPONENTS */}

            {diagram.components.map(
              (component) => (
                <CircuitComponentSymbol
                  key={component.id}
                  component={component}
                  showPins={showPins}
                />
              )
            )}

            {/* ELECTRICAL JUNCTION DOTS */}

            {diagram.junctions.map(
              (junction) => (
                <circle
                  key={junction.id}
                  cx={junction.x}
                  cy={junction.y}
                  r={3.5}
                  fill={STROKE}
                />
              )
            )}

            {/* EXTERNAL TERMINALS */}

            {diagram.terminals.map(
              (terminal) => (
                <g key={terminal.id}>
                  <circle
                    cx={terminal.x}
                    cy={terminal.y}
                    r={
                      terminal.type ===
                      "test-point"
                        ? 5
                        : 4
                    }
                    fill="#ffffff"
                    stroke={STROKE}
                    strokeWidth={1.8}
                  />

                  <text
                    x={terminal.x}
                    y={terminal.y - 12}
                    textAnchor="middle"
                    fontSize={13}
                    fontWeight={600}
                    fill={TEXT}
                  >
                    {terminal.label}
                  </text>
                </g>
              )
            )}

            {/* WIRE LABELS */}

            {resolvedWires.map(
              ({ wire, points }) => {
                if (!wire.label) {
                  return null;
                }

                const position =
                  getWireLabelPosition(
                    points
                  );

                return (
                  <text
                    key={`label-${wire.id}`}
                    x={position.x}
                    y={position.y - 10}
                    textAnchor="middle"
                    fontSize={12}
                    fill={TEXT}
                  >
                    {wire.label}
                  </text>
                );
              }
            )}

            {/* TECHNICAL ANNOTATIONS */}

            {diagram.annotations.map(
              (annotation) => (
                <text
                  key={annotation.id}
                  x={annotation.x}
                  y={annotation.y}
                  textAnchor={
                    annotation.align ??
                    "middle"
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
  } catch (error) {
    return (
      <div
        role="alert"
        style={{
          padding: 16,
          margin: "16px 0",
          border: "1px solid #fca5a5",
          borderRadius: 10,
          background: "#fef2f2",
          color: "#991b1b",
        }}
      >
        <strong>
          Unable to render circuit diagram.
        </strong>

        <p>
          {error instanceof Error
            ? error.message
            : "Invalid circuit diagram data."}
        </p>
      </div>
    );
  }
}
