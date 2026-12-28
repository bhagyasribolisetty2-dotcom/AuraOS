
import {
  Component,
  useId,
} from "react";

import type {
  ReactNode,
} from "react";

import type {
  DiagramColor,
  MathematicalGraphDiagram,
  MathematicalGraphSeries,
} from "../../types/academicDiagram";

import {
  GRAPH_LAYOUT,
  createMathematicalGraphLayout,
} from "../../services/mathematicalGraphGeometryService";

import CartesianAxesRenderer from "./CartesianAxesRenderer";

import MathematicalCurveRenderer from "./MathematicalCurveRenderer";

import type {
  MathematicalCurveSeries,
} from "./MathematicalCurveRenderer";

import MathematicalPointsRenderer from "./MathematicalPointsRenderer";

import MathematicalRegionsRenderer from "./MathematicalRegionsRenderer";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface MathematicalGraphDiagramRendererProps {
  diagram: MathematicalGraphDiagram;
}

// ========================================
// GRAPH COLOR PALETTE
// ========================================

const GRAPH_COLORS: Record<
  DiagramColor,
  string
> = {
  neutral: "#475569",
  blue: "#2563eb",
  green: "#15803d",
  yellow: "#a16207",
  purple: "#7e22ce",
  orange: "#c2410c",
  red: "#b91c1c",
};

const DEFAULT_SERIES_COLORS: DiagramColor[] = [
  "blue",
  "green",
  "purple",
  "orange",
  "red",
  "neutral",
  "yellow",
];

// ========================================
// VALIDATE IDENTIFIERS
// ========================================

function validateUniqueIds(
  items: Array<{ id: string }>,
  collectionName: string
): void {
  if (!Array.isArray(items)) {
    throw new Error(
      `Invalid ${collectionName} collection.`
    );
  }

  const usedIds = new Set<string>();

  for (const item of items) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      item.id.length > 200 ||
      usedIds.has(item.id)
    ) {
      throw new Error(
        `Invalid or duplicate ID in ${collectionName}.`
      );
    }

    usedIds.add(item.id);
  }
}

// ========================================
// VALIDATE GRAPH STRUCTURE
// ========================================

function validateGraphDiagram(
  diagram: MathematicalGraphDiagram
): void {
  if (
    !diagram ||
    diagram.version !== 1 ||
    diagram.type !== "mathematical-graph"
  ) {
    throw new Error(
      "Unsupported mathematical graph format."
    );
  }

  if (
    typeof diagram.title !== "string" ||
    !diagram.title.trim() ||
    diagram.title.length > 300
  ) {
    throw new Error(
      "Invalid mathematical graph title."
    );
  }

  if (
    !diagram.xAxis ||
    !diagram.yAxis
  ) {
    throw new Error(
      "Mathematical graph axes are missing."
    );
  }

  for (const axis of [
    diagram.xAxis,
    diagram.yAxis,
  ]) {
    if (
      typeof axis.label !== "string" ||
      axis.label.length > 200
    ) {
      throw new Error(
        "Invalid mathematical axis label."
      );
    }

    if (
      axis.unit !== undefined &&
      (
        typeof axis.unit !== "string" ||
        axis.unit.length > 100
      )
    ) {
      throw new Error(
        "Invalid mathematical axis unit."
      );
    }
  }

  if (
    !Array.isArray(diagram.series) ||
    diagram.series.length >
      GRAPH_LAYOUT.maximumSeries
  ) {
    throw new Error(
      "Invalid mathematical graph series count."
    );
  }

  validateUniqueIds(
    diagram.series,
    "graph series"
  );

  validateUniqueIds(
    diagram.markedPoints,
    "marked points"
  );

  validateUniqueIds(
    diagram.referenceLines,
    "reference lines"
  );

  validateUniqueIds(
    diagram.regions,
    "mathematical regions"
  );

  validateUniqueIds(
    diagram.annotations,
    "annotations"
  );

  validateUniqueIds(
    diagram.vectors,
    "vectors"
  );

  for (const series of diagram.series) {
    if (
      ![
        "function",
        "data",
        "parametric",
        "scatter",
        "bar",
      ].includes(series.type)
    ) {
      throw new Error(
        "Unsupported mathematical graph series."
      );
    }

    if (
      typeof series.label !== "string" ||
      series.label.length > 300
    ) {
      throw new Error(
        "Invalid mathematical series label."
      );
    }

    if (
      series.color !== undefined &&
      !Object.prototype.hasOwnProperty.call(
        GRAPH_COLORS,
        series.color
      )
    ) {
      throw new Error(
        "Unsupported mathematical series color."
      );
    }
  }

  const seriesIds = new Set(
    diagram.series.map(
      (series) => series.id
    )
  );

  for (const region of diagram.regions) {
    if (
      region.type === "between-curves"
    ) {
      if (
        !seriesIds.has(
          region.upperSeriesId
        )
      ) {
        throw new Error(
          "A shaded region references a missing upper curve."
        );
      }

      if (
        region.lowerSeriesId !== undefined &&
        !seriesIds.has(
          region.lowerSeriesId
        )
      ) {
        throw new Error(
          "A shaded region references a missing lower curve."
        );
      }
    }
  }
}

// ========================================
// ASSIGN DEFAULT SERIES COLORS
// ========================================

function prepareGraphDiagram(
  diagram: MathematicalGraphDiagram
): MathematicalGraphDiagram {
  validateGraphDiagram(diagram);

  return {
    ...diagram,

    series: diagram.series.map(
      (series, index) => ({
        ...series,

        color:
          series.color ??
          DEFAULT_SERIES_COLORS[
            index %
              DEFAULT_SERIES_COLORS.length
          ],
      })
    ),
  };
}

// ========================================
// IDENTIFY MATHEMATICAL CURVES
// ========================================

function isCurveSeries(
  series: MathematicalGraphSeries
): series is MathematicalCurveSeries {
  return (
    series.type === "function" ||
    series.type === "data" ||
    series.type === "parametric"
  );
}

// ========================================
// LEGEND LINE STYLE
// ========================================

function getLegendDashArray(
  series: MathematicalGraphSeries
): string | undefined {
  if (!isCurveSeries(series)) {
    return undefined;
  }

  switch (series.lineStyle) {
    case "dashed":
      return "9 6";

    case "dotted":
      return "2 5";

    default:
      return undefined;
  }
}

// ========================================
// LEGEND SYMBOL
// ========================================

function GraphLegendSymbol({
  series,
}: {
  series: MathematicalGraphSeries;
}) {
  const color =
    GRAPH_COLORS[
      series.color ?? "blue"
    ];

  return (
    <svg
      width="32"
      height="18"
      viewBox="0 0 32 18"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        display: "block",
      }}
    >
      {series.type === "bar" ? (
        <rect
          x={5}
          y={3}
          width={22}
          height={12}
          fill={color}
          fillOpacity={0.3}
          stroke={color}
          strokeWidth={1.5}
        />
      ) : series.type === "scatter" ? (
        series.pointShape === "square" ? (
          <rect
            x={11}
            y={4}
            width={10}
            height={10}
            fill={color}
          />
        ) : series.pointShape === "diamond" ? (
          <polygon
            points="16,3 22,9 16,15 10,9"
            fill={color}
          />
        ) : series.pointShape === "cross" ? (
          <path
            d="M11 4 L21 14 M21 4 L11 14"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ) : (
          <circle
            cx={16}
            cy={9}
            r={5}
            fill={color}
          />
        )
      ) : (
        <>
          <line
            x1={2}
            y1={9}
            x2={30}
            y2={9}
            stroke={color}
            strokeWidth={2.5}
            strokeDasharray={
              getLegendDashArray(series)
            }
            strokeLinecap="round"
          />

          {series.type === "data" &&
            series.showPoints && (
              <circle
                cx={16}
                cy={9}
                r={3}
                fill="#ffffff"
                stroke={color}
                strokeWidth={1.5}
              />
            )}
        </>
      )}
    </svg>
  );
}

// ========================================
// GRAPH LEGEND
// ========================================

function MathematicalGraphLegend({
  diagram,
}: {
  diagram: MathematicalGraphDiagram;
}) {
  if (
    diagram.showLegend === false ||
    diagram.series.length === 0
  ) {
    return null;
  }

  return (
    <div
      className="iq-mathematical-graph-legend"
      aria-label="Graph legend"
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "10px 24px",
        padding: "14px 12px",
        borderTop: "1px solid #e2e8f0",
        color: "#334155",
        background: "#ffffff",
      }}
    >
      {diagram.series.map(
        (series) => (
          <div
            key={series.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              fontSize: 13,
              lineHeight: 1.5,
              maxWidth: "100%",
            }}
          >
            <GraphLegendSymbol
              series={series}
            />

            <span
              style={{
                overflowWrap: "anywhere",
              }}
            >
              {series.label ||
                series.id}
            </span>
          </div>
        )
      )}
    </div>
  );
}

// ========================================
// ERROR BOUNDARY
// ========================================

interface GraphErrorBoundaryProps {
  children: ReactNode;

  diagram: MathematicalGraphDiagram;
}

interface GraphErrorBoundaryState {
  error: string | null;
}

class GraphErrorBoundary extends Component<
  GraphErrorBoundaryProps,
  GraphErrorBoundaryState
> {
  state: GraphErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(
    error: unknown
  ): GraphErrorBoundaryState {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to render mathematical graph.",
    };
  }

  componentDidUpdate(
    previousProps: GraphErrorBoundaryProps
  ) {
    if (
      previousProps.diagram !==
        this.props.diagram &&
      this.state.error !== null
    ) {
      this.setState({
        error: null,
      });
    }
  }

  render() {
    if (this.state.error !== null) {
      return (
        <div
          className="iq-mathematical-graph-error"
          role="alert"
          style={{
            padding: 16,
            margin: "16px 0",
            border: "1px solid #f59e0b",
            borderRadius: 10,
            background: "#fffbeb",
            color: "#92400e",
          }}
        >
          <strong>
            Mathematical graph unavailable
          </strong>

          <p
            style={{
              margin: "8px 0",
              fontSize: 13,
              overflowWrap: "anywhere",
            }}
          >
            {this.state.error}
          </p>

          <p
            style={{
              margin: 0,
              fontSize: 13,
            }}
          >
            The remaining exam answer can
            still be displayed.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

// ========================================
// COMPLETE GRAPH CONTENT
// ========================================

function MathematicalGraphContent({
  diagram,
}: MathematicalGraphDiagramRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const titleId =
    `iq-math-graph-title-${uniqueId}`;

  const descriptionId =
    `iq-math-graph-description-${uniqueId}`;

  // Validate and assign default colors
  // without modifying the original data.

  const preparedDiagram =
    prepareGraphDiagram(diagram);

  // Calculate the shared coordinate system.

  const layout =
    createMathematicalGraphLayout(
      preparedDiagram
    );

  const curveSeries =
    preparedDiagram.series.filter(
      isCurveSeries
    );

  return (
    <figure
      className="iq-mathematical-graph"
      style={{
        margin: "18px 0",
        maxWidth: "100%",
        minWidth: 0,
        border: "1px solid #cbd5e1",
        borderRadius: 12,
        background: "#ffffff",
        color: "#172033",
        overflow: "hidden",
      }}
    >
      {/* ===============================
          GRAPH SCROLL CONTAINER
          =============================== */}

      <div
        className="iq-mathematical-graph-scroll"
        tabIndex={0}
        aria-label="Scrollable mathematical graph"
        style={{
          maxWidth: "100%",
          overflowX: "auto",
          padding: 12,
          background: "#ffffff",
        }}
      >
        <svg
          className="iq-mathematical-graph-svg"
          xmlns="http://www.w3.org/2000/svg"
          viewBox={
            `0 0 ${layout.width} ${layout.height}`
          }
          role="img"
          aria-labelledby={
            `${titleId} ${descriptionId}`
          }
          style={{
            display: "block",
            width: "100%",
            minWidth: layout.width,
            height: "auto",
            fontFamily:
              "Arial, Helvetica, sans-serif",
            background: "#ffffff",
          }}
        >
          <title id={titleId}>
            {preparedDiagram.title}
          </title>

          <desc id={descriptionId}>
            {`Mathematical graph with ${
              preparedDiagram.series.length
            } data series. Horizontal axis: ${
              preparedDiagram.xAxis.label
            }. Vertical axis: ${
              preparedDiagram.yAxis.label
            }.`}
          </desc>

          {/* WHITE ACADEMIC CANVAS */}

          <rect
            x={0}
            y={0}
            width={layout.width}
            height={layout.height}
            fill="#ffffff"
          />

          {/* ===========================
              LAYER 1: AXES AND GRID
              =========================== */}

          <CartesianAxesRenderer
            diagram={preparedDiagram}
            layout={layout}
          />

          {/* ===========================
              LAYER 2: BACKGROUND REGIONS
              =========================== */}

          <MathematicalRegionsRenderer
            diagram={preparedDiagram}
            layout={layout}
            layer="background"
          />

          {/* ===========================
              LAYER 3: FUNCTION CURVES
              =========================== */}

          {curveSeries.map((series) => (
            <MathematicalCurveRenderer
              key={series.id}
              series={series}
              diagram={preparedDiagram}
              layout={layout}
            />
          ))}

          {/* ===========================
              LAYER 4: STATISTICAL DATA
              AND IMPORTANT POINTS
              =========================== */}

          <MathematicalPointsRenderer
            diagram={preparedDiagram}
            layout={layout}
          />

          {/* ===========================
              LAYER 5: FOREGROUND
              VECTORS AND ANNOTATIONS
              =========================== */}

          <MathematicalRegionsRenderer
            diagram={preparedDiagram}
            layout={layout}
            layer="foreground"
          />
        </svg>
      </div>

      {/* ===============================
          GRAPH LEGEND
          =============================== */}

      <MathematicalGraphLegend
        diagram={preparedDiagram}
      />

      {/* ===============================
          GRAPH CAPTION
          =============================== */}

      <figcaption
        style={{
          padding: "12px 16px",
          textAlign: "center",
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.5,
          color: "#334155",
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
          overflowWrap: "anywhere",
        }}
      >
        {preparedDiagram.title}
      </figcaption>
    </figure>
  );
}

// ========================================
// UNIVERSAL MATHEMATICAL GRAPH RENDERER
// ========================================

export default function MathematicalGraphDiagramRenderer({
  diagram,
}: MathematicalGraphDiagramRendererProps) {
  return (
    <GraphErrorBoundary
      diagram={diagram}
    >
      <MathematicalGraphContent
        diagram={diagram}
      />
    </GraphErrorBoundary>
  );
}
