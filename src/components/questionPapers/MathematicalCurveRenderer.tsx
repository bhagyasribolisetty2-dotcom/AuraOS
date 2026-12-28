
import { useId } from "react";

import type {
  DiagramColor,
  GraphCoordinate,
  GraphFunctionSeries,
  GraphDataSeries,
  GraphParametricSeries,
  GraphLineStyle,
  MathematicalGraphDiagram,
} from "../../types/academicDiagram";

import {
  GRAPH_LAYOUT,
  graphPointToSVG,
  isGraphPointVisible,
  createGraphPolylinePath,
} from "../../services/mathematicalGraphGeometryService";

import type {
  MathematicalGraphLayout,
} from "../../services/mathematicalGraphGeometryService";

import {
  sampleMathematicalFunction,
  sampleParametricCurve,
} from "../../services/mathematicalExpressionService";

// ========================================
// SUPPORTED CURVE SERIES
// ========================================

export type MathematicalCurveSeries =
  | GraphFunctionSeries
  | GraphDataSeries
  | GraphParametricSeries;

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface MathematicalCurveRendererProps {
  series: MathematicalCurveSeries;

  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// CURVE COLOR PALETTE
// ========================================

const CURVE_COLORS: Record<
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

// ========================================
// LINE STYLE
// ========================================

function getStrokeDashArray(
  lineStyle: GraphLineStyle = "solid"
): string | undefined {
  switch (lineStyle) {
    case "solid":
      return undefined;

    case "dashed":
      return "9 6";

    case "dotted":
      return "2 5";

    default:
      throw new Error(
        "Unsupported mathematical curve line style."
      );
  }
}

// ========================================
// VALIDATE CURVE APPEARANCE
// ========================================

function getCurveStrokeWidth(
  strokeWidth?: number
): number {
  const width = strokeWidth ?? 2.5;

  if (
    !Number.isFinite(width) ||
    width < 0.5 ||
    width > 10
  ) {
    throw new Error(
      "Invalid mathematical curve stroke width."
    );
  }

  return width;
}

// ========================================
// RESOLVE CURVE COLOR
// ========================================

function getCurveColor(
  color: DiagramColor = "blue"
): string {
  if (
    !Object.prototype.hasOwnProperty.call(
      CURVE_COLORS,
      color
    )
  ) {
    throw new Error(
      "Unsupported mathematical curve color."
    );
  }

  return CURVE_COLORS[color];
}

// ========================================
// VALIDATE NUMERICAL DATA
// ========================================

function validateNumericalPoints(
  points: Array<GraphCoordinate | null>
): void {
  if (
    !Array.isArray(points) ||
    points.length >
      GRAPH_LAYOUT.maximumPoints
  ) {
    throw new Error(
      "Invalid mathematical curve point count."
    );
  }

  for (const point of points) {
    if (point === null) {
      continue;
    }

    if (
      typeof point !== "object" ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      throw new Error(
        "Invalid numerical curve coordinate."
      );
    }
  }
}

// ========================================
// RESOLVE MATHEMATICAL CURVE POINTS
// ========================================

export function resolveMathematicalCurvePoints(
  series: MathematicalCurveSeries
): Array<GraphCoordinate | null> {
  let points: Array<GraphCoordinate | null>;

  switch (series.type) {
    case "function":
      points = sampleMathematicalFunction(
        series
      );
      break;

    case "parametric":
      points = sampleParametricCurve(
        series
      );
      break;

    case "data":
      points = series.points;
      break;

    default:
      throw new Error(
        "Unsupported mathematical curve type."
      );
  }

  validateNumericalPoints(points);

  return points;
}

// ========================================
// CHECK LOGARITHMIC COORDINATES
// ========================================

function isCoordinateCompatible(
  point: GraphCoordinate,
  diagram: MathematicalGraphDiagram
): boolean {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    return false;
  }

  if (
    diagram.xAxis.scale === "logarithmic" &&
    point.x <= 0
  ) {
    return false;
  }

  if (
    diagram.yAxis.scale === "logarithmic" &&
    point.y <= 0
  ) {
    return false;
  }

  return true;
}

// ========================================
// CONVERT CURVE TO SVG COORDINATES
// ========================================

export function convertCurvePointsToSVG(
  points: Array<GraphCoordinate | null>,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): Array<GraphCoordinate | null> {
  const maximumSVGCoordinate = 10000000;

  return points.map((point) => {
    if (
      point === null ||
      !isCoordinateCompatible(
        point,
        diagram
      )
    ) {
      return null;
    }

    try {
      const converted = graphPointToSVG(
        point,
        diagram,
        layout
      );

      if (
        Math.abs(converted.x) >
          maximumSVGCoordinate ||
        Math.abs(converted.y) >
          maximumSVGCoordinate
      ) {
        return null;
      }

      return converted;
    } catch {
      return null;
    }
  });
}

// ========================================
// VISIBLE NUMERICAL SAMPLE MARKERS
// ========================================

function getVisibleSampleMarkers(
  points: Array<GraphCoordinate | null>,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): Array<{
  original: GraphCoordinate;
  position: GraphCoordinate;
}> {
  const maximumMarkers = 250;

  const visiblePoints = points.filter(
    (point): point is GraphCoordinate =>
      point !== null &&
      isCoordinateCompatible(
        point,
        diagram
      ) &&
      isGraphPointVisible(
        point,
        diagram
      )
  );

  const interval = Math.max(
    1,
    Math.ceil(
      visiblePoints.length /
        maximumMarkers
    )
  );

  return visiblePoints
    .filter(
      (_, index) =>
        index % interval === 0 ||
        index === visiblePoints.length - 1
    )
    .map((point) => ({
      original: point,

      position: graphPointToSVG(
        point,
        diagram,
        layout
      ),
    }));
}

// ========================================
// FORMAT NUMERICAL COORDINATES
// ========================================

function formatCoordinate(
  value: number
): string {
  if (value === 0) {
    return "0";
  }

  const absoluteValue = Math.abs(value);

  if (
    absoluteValue >= 1000000 ||
    absoluteValue < 0.0001
  ) {
    return value.toExponential(3);
  }

  return String(
    Number(value.toPrecision(8))
  );
}

// ========================================
// CURVE DESCRIPTION
// ========================================

function getCurveDescription(
  series: MathematicalCurveSeries
): string {
  switch (series.type) {
    case "function":
      return (
        `${series.label}: ` +
        `y = ${series.expression}`
      );

    case "parametric":
      return (
        `${series.label}: ` +
        `x = ${series.xExpression}, ` +
        `y = ${series.yExpression}`
      );

    case "data":
      return (
        `${series.label}: ` +
        `${series.points.length} data entries`
      );
  }
}

// ========================================
// UNIVERSAL MATHEMATICAL CURVE RENDERER
// ========================================

export default function MathematicalCurveRenderer({
  series,
  diagram,
  layout,
}: MathematicalCurveRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const clipId =
    `iq-math-curve-clip-${uniqueId}`;

  // ======================================
  // VALIDATE APPEARANCE
  // ======================================

  const color = getCurveColor(
    series.color
  );

  const strokeWidth =
    getCurveStrokeWidth(
      series.strokeWidth
    );

  const dashArray =
    getStrokeDashArray(
      series.lineStyle
    );

  // ======================================
  // RESOLVE MATHEMATICAL COORDINATES
  // ======================================

  const mathematicalPoints =
    resolveMathematicalCurvePoints(
      series
    );

  // ======================================
  // CONVERT TO SVG COORDINATES
  // ======================================

  const svgPoints =
    convertCurvePointsToSVG(
      mathematicalPoints,
      diagram,
      layout
    );

  // ======================================
  // DETERMINE INTERPOLATION
  // ======================================

  const interpolation =
    series.type === "data"
      ? series.interpolation ?? "linear"
      : "linear";

  if (
    interpolation !== "linear" &&
    interpolation !== "step"
  ) {
    throw new Error(
      "Unsupported curve interpolation."
    );
  }

  // ======================================
  // CREATE SVG CURVE PATH
  // ======================================

  const curvePath =
    createGraphPolylinePath(
      svgPoints,
      interpolation
    );

  // ======================================
  // OPTIONAL NUMERICAL SAMPLE MARKERS
  // ======================================

  const sampleMarkers =
    series.type === "data" &&
    series.showPoints
      ? getVisibleSampleMarkers(
          mathematicalPoints,
          diagram,
          layout
        )
      : [];

  return (
    <g className="iq-mathematical-curve">

      <title>
        {getCurveDescription(series)}
      </title>

      {/* =================================
          PLOTTING BOUNDARY CLIP
          ================================= */}

      <defs>
        <clipPath id={clipId}>
          <rect
            x={layout.plotLeft}
            y={layout.plotTop}
            width={layout.plotWidth}
            height={layout.plotHeight}
          />
        </clipPath>
      </defs>

      {/* =================================
          MATHEMATICAL CURVE
          ================================= */}

      <g clipPath={`url(#${clipId})`}>

        {curvePath && (
          <path
            d={curvePath}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}

        {/* ===============================
            NUMERICAL SAMPLE POINTS
            =============================== */}

        {sampleMarkers.map(
          (marker, index) => (
            <circle
              key={`sample-${index}`}
              cx={marker.position.x}
              cy={marker.position.y}
              r={3.5}
              fill="#ffffff"
              stroke={color}
              strokeWidth={1.8}
            >
              <title>
                {`(${formatCoordinate(
                  marker.original.x
                )}, ${formatCoordinate(
                  marker.original.y
                )})`}
              </title>
            </circle>
          )
        )}
      </g>
    </g>
  );
}
