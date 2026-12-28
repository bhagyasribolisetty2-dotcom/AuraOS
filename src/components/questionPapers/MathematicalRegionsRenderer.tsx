
import { useId } from "react";

import type {
  DiagramColor,
  GraphCoordinate,
  GraphLineStyle,
  GraphShadedRegion,
  MathematicalGraphDiagram,
} from "../../types/academicDiagram";

import {
  graphPointToSVG,
  graphXToSVG,
  graphYToSVG,
  isGraphPointVisible,
} from "../../services/mathematicalGraphGeometryService";

import type {
  MathematicalGraphLayout,
} from "../../services/mathematicalGraphGeometryService";

import {
  resolveMathematicalCurvePoints,
} from "./MathematicalCurveRenderer";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface MathematicalRegionsRendererProps {
  diagram: MathematicalGraphDiagram;
  layout: MathematicalGraphLayout;

  layer?: "background" | "foreground" | "all";
}

// ========================================
// COLOR PALETTE
// ========================================

const COLORS: Record<DiagramColor, string> = {
  neutral: "#475569",
  blue: "#2563eb",
  green: "#15803d",
  yellow: "#a16207",
  purple: "#7e22ce",
  orange: "#c2410c",
  red: "#b91c1c",
};

const LIMITS = {
  maximumRegions: 30,
  maximumReferenceLines: 50,
  maximumVectors: 100,
  maximumAnnotations: 100,
  maximumPolygonPoints: 2000,
  maximumRegionSamples: 1000,
} as const;

// ========================================
// VALIDATION HELPERS
// ========================================

function resolveColor(
  color: DiagramColor = "blue"
): string {
  if (
    !Object.prototype.hasOwnProperty.call(
      COLORS,
      color
    )
  ) {
    throw new Error(
      "Unsupported mathematical region color."
    );
  }

  return COLORS[color];
}

function resolveOpacity(
  opacity = 0.18
): number {
  if (
    !Number.isFinite(opacity) ||
    opacity < 0 ||
    opacity > 1
  ) {
    throw new Error(
      "Invalid mathematical region opacity."
    );
  }

  return opacity;
}

function resolveDashArray(
  style: GraphLineStyle = "solid"
): string | undefined {
  switch (style) {
    case "solid":
      return undefined;

    case "dashed":
      return "8 5";

    case "dotted":
      return "2 4";

    default:
      throw new Error(
        "Unsupported mathematical line style."
      );
  }
}

function validatePoint(
  point: GraphCoordinate
): void {
  if (
    !point ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    throw new Error(
      "Invalid mathematical region coordinate."
    );
  }
}

function convertPoint(
  point: GraphCoordinate,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphCoordinate {
  validatePoint(point);

  if (
    diagram.xAxis.scale === "logarithmic" &&
    point.x <= 0
  ) {
    throw new Error(
      "Logarithmic x coordinates must be positive."
    );
  }

  if (
    diagram.yAxis.scale === "logarithmic" &&
    point.y <= 0
  ) {
    throw new Error(
      "Logarithmic y coordinates must be positive."
    );
  }

  const position = graphPointToSVG(
    point,
    diagram,
    layout
  );

  if (
    !Number.isFinite(position.x) ||
    !Number.isFinite(position.y) ||
    Math.abs(position.x) > 10000000 ||
    Math.abs(position.y) > 10000000
  ) {
    throw new Error(
      "Mathematical coordinate exceeds rendering limits."
    );
  }

  return position;
}

// ========================================
// CURVE SEGMENT REPRESENTATION
// ========================================

type CurveSegment = GraphCoordinate[];

// ========================================
// PREPARE CURVES FOR AREA SHADING
// ========================================

function getCurveSegments(
  seriesId: string,
  diagram: MathematicalGraphDiagram
): CurveSegment[] {
  const series = diagram.series.find(
    (item) => item.id === seriesId
  );

  if (
    !series ||
    (
      series.type !== "function" &&
      series.type !== "data"
    )
  ) {
    throw new Error(
      "Shaded areas require a function or numerical data curve."
    );
  }

  if (
    series.type === "data" &&
    series.interpolation === "step"
  ) {
    throw new Error(
      "Step interpolation shading is not supported yet."
    );
  }

  const points =
    resolveMathematicalCurvePoints(series);

  const segments: CurveSegment[] = [];

  let current: CurveSegment = [];

  function finishSegment() {
    if (current.length >= 2) {
      segments.push(current);
    }

    current = [];
  }

  for (const point of points) {
    if (point === null) {
      finishSegment();
      continue;
    }

    validatePoint(point);

    const previous =
      current[current.length - 1];

    if (
      previous &&
      point.x <= previous.x
    ) {
      throw new Error(
        "Area curves must have strictly increasing x coordinates."
      );
    }

    current.push(point);
  }

  finishSegment();

  return segments;
}

// ========================================
// INTERPOLATE WITHIN A CURVE SEGMENT
// ========================================

function interpolateSegment(
  segment: CurveSegment,
  x: number
): number | null {
  const first = segment[0];

  const last =
    segment[segment.length - 1];

  if (
    !first ||
    !last ||
    x < first.x ||
    x > last.x
  ) {
    return null;
  }

  if (x === first.x) {
    return first.y;
  }

  if (x === last.x) {
    return last.y;
  }

  let low = 0;
  let high = segment.length - 1;

  while (high - low > 1) {
    const middle = Math.floor(
      (low + high) / 2
    );

    if (segment[middle].x <= x) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const left = segment[low];
  const right = segment[high];

  const ratio =
    (x - left.x) /
    (right.x - left.x);

  const value =
    left.y +
    ratio * (right.y - left.y);

  return Number.isFinite(value)
    ? value
    : null;
}

// ========================================
// FIND A CURVE VALUE
// ========================================

function getCurveValue(
  segments: CurveSegment[],
  x: number
): number | null {
  for (const segment of segments) {
    const value = interpolateSegment(
      segment,
      x
    );

    if (value !== null) {
      return value;
    }
  }

  return null;
}

// ========================================
// CREATE A CLOSED SVG POLYGON
// ========================================

function createPolygonPath(
  points: GraphCoordinate[],
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): string {
  if (points.length < 3) {
    return "";
  }

  return (
    points
      .map((point, index) => {
        const position = convertPoint(
          point,
          diagram,
          layout
        );

        return (
          `${index === 0 ? "M" : "L"}` +
          `${position.x} ${position.y}`
        );
      })
      .join(" ") + " Z"
  );
}

// ========================================
// GENERATE SHADED AREA POLYGONS
// ========================================

function createShadedAreaPaths(
  region: GraphShadedRegion,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): string[] {
  if (
    !Number.isFinite(region.xMinimum) ||
    !Number.isFinite(region.xMaximum) ||
    region.xMaximum <= region.xMinimum
  ) {
    throw new Error(
      "Invalid shaded area interval."
    );
  }

  if (
    diagram.xAxis.scale === "logarithmic" ||
    diagram.yAxis.scale === "logarithmic"
  ) {
    throw new Error(
      "Between-curve shading currently requires linear axes."
    );
  }

  const upperSegments = getCurveSegments(
    region.upperSeriesId,
    diagram
  );

  const lowerSegments = region.lowerSeriesId
    ? getCurveSegments(
        region.lowerSeriesId,
        diagram
      )
    : null;

  const baseline = region.baseline ?? 0;

  if (!Number.isFinite(baseline)) {
    throw new Error(
      "Invalid shaded area baseline."
    );
  }

  const minimum = Math.max(
    region.xMinimum,
    diagram.xAxis.minimum
  );

  const maximum = Math.min(
    region.xMaximum,
    diagram.xAxis.maximum
  );

  if (maximum <= minimum) {
    return [];
  }

  const sampleCount =
    LIMITS.maximumRegionSamples;

  const paths: string[] = [];

  let upperPoints: GraphCoordinate[] = [];
  let lowerPoints: GraphCoordinate[] = [];

  let previousUpper: number | null = null;
  let previousLower: number | null = null;
  let previousX: number | null = null;

  function finishRegion() {
    if (
      upperPoints.length >= 2 &&
      lowerPoints.length >= 2
    ) {
      const polygon = [
        ...upperPoints,
        ...lowerPoints.slice().reverse(),
      ];

      const path = createPolygonPath(
        polygon,
        diagram,
        layout
      );

      if (path) {
        paths.push(path);
      }
    }

    upperPoints = [];
    lowerPoints = [];
  }

  function sharesSegment(
    segments: CurveSegment[],
    left: number,
    right: number
  ): boolean {
    return segments.some(
      (segment) =>
        left >= segment[0].x &&
        right <=
          segment[segment.length - 1].x
    );
  }

  for (
    let index = 0;
    index <= sampleCount;
    index++
  ) {
    const x =
      minimum +
      (maximum - minimum) *
        (index / sampleCount);

    const upper = getCurveValue(
      upperSegments,
      x
    );

    const lower = lowerSegments
      ? getCurveValue(lowerSegments, x)
      : baseline;

    if (
      upper === null ||
      lower === null
    ) {
      finishRegion();

      previousUpper = null;
      previousLower = null;
      previousX = null;

      continue;
    }

    // Never connect across known curve gaps.

    if (
      previousX !== null &&
      (
        !sharesSegment(
          upperSegments,
          previousX,
          x
        ) ||
        (
          lowerSegments !== null &&
          !sharesSegment(
            lowerSegments,
            previousX,
            x
          )
        )
      )
    ) {
      finishRegion();

      previousUpper = null;
      previousLower = null;
      previousX = null;
    }

    // Split shaded polygons when curves cross.

    if (
      previousUpper !== null &&
      previousLower !== null &&
      previousX !== null
    ) {
      const previousDifference =
        previousUpper - previousLower;

      const currentDifference =
        upper - lower;

      if (
        previousDifference *
          currentDifference < 0
      ) {
        const ratio =
          previousDifference /
          (
            previousDifference -
            currentDifference
          );

        const intersectionX =
          previousX +
          ratio * (x - previousX);

        const intersectionY =
          previousUpper +
          ratio *
            (upper - previousUpper);

        const intersection = {
          x: intersectionX,
          y: intersectionY,
        };

        upperPoints.push(intersection);
        lowerPoints.push(intersection);

        finishRegion();

        upperPoints.push(intersection);
        lowerPoints.push(intersection);
      }
    }

    upperPoints.push({
      x,
      y: upper,
    });

    lowerPoints.push({
      x,
      y: lower,
    });

    previousUpper = upper;
    previousLower = lower;
    previousX = x;
  }

  finishRegion();

  return paths;
}

// ========================================
// VALIDATE DECORATION COUNTS
// ========================================

function validateDecorations(
  diagram: MathematicalGraphDiagram
): void {
  if (
    !Array.isArray(diagram.regions) ||
    diagram.regions.length >
      LIMITS.maximumRegions
  ) {
    throw new Error(
      "Too many mathematical regions."
    );
  }

  if (
    !Array.isArray(diagram.referenceLines) ||
    diagram.referenceLines.length >
      LIMITS.maximumReferenceLines
  ) {
    throw new Error(
      "Too many mathematical reference lines."
    );
  }

  if (
    !Array.isArray(diagram.vectors) ||
    diagram.vectors.length >
      LIMITS.maximumVectors
  ) {
    throw new Error(
      "Too many mathematical vectors."
    );
  }

  if (
    !Array.isArray(diagram.annotations) ||
    diagram.annotations.length >
      LIMITS.maximumAnnotations
  ) {
    throw new Error(
      "Too many mathematical annotations."
    );
  }
}

// ========================================
// COMPLETE REGIONS RENDERER
// ========================================

export default function MathematicalRegionsRenderer({
  diagram,
  layout,
  layer = "all",
}: MathematicalRegionsRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const clipId =
    `iq-math-region-clip-${uniqueId}`;

  validateDecorations(diagram);

  const showBackground =
    layer === "background" ||
    layer === "all";

  const showForeground =
    layer === "foreground" ||
    layer === "all";

  const plotRight =
    layout.plotLeft + layout.plotWidth;

  const plotBottom =
    layout.plotTop + layout.plotHeight;

  return (
    <g className="iq-mathematical-regions">

      <defs>
        <clipPath id={clipId}>
          <rect
            x={layout.plotLeft}
            y={layout.plotTop}
            width={layout.plotWidth}
            height={layout.plotHeight}
          />
        </clipPath>

        {Object.entries(COLORS).map(
          ([name, color]) => (
            <marker
              key={name}
              id={`${uniqueId}-arrow-${name}`}
              markerWidth={9}
              markerHeight={9}
              refX={8}
              refY={4}
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path
                d="M0 0 L8 4 L0 8 Z"
                fill={color}
              />
            </marker>
          )
        )}
      </defs>

      <g clipPath={`url(#${clipId})`}>

        {/* ===============================
            SHADED MATHEMATICAL REGIONS
            =============================== */}

        {showBackground &&
          diagram.regions.map((region) => {
            const color = resolveColor(
              region.color
            );

            const opacity = resolveOpacity(
              region.opacity
            );

            let paths: string[];

            if (
              region.type === "between-curves"
            ) {
              paths = createShadedAreaPaths(
                region,
                diagram,
                layout
              );
            } else if (
              region.type === "polygon"
            ) {
              if (
                !Array.isArray(region.points) ||
                region.points.length < 3 ||
                region.points.length >
                  LIMITS.maximumPolygonPoints
              ) {
                throw new Error(
                  "Invalid mathematical polygon."
                );
              }

              paths = [
                createPolygonPath(
                  region.points,
                  diagram,
                  layout
                ),
              ];
            } else {
              throw new Error(
                "Unsupported mathematical region."
              );
            }

            return (
              <g key={region.id}>
                <title>
                  {region.label ??
                    "Shaded mathematical region"}
                </title>

                {paths.map((path, index) => (
                  <path
                    key={index}
                    d={path}
                    fill={color}
                    fillOpacity={opacity}
                    stroke={
                      region.type === "polygon"
                        ? color
                        : "none"
                    }
                    strokeWidth={1.2}
                    fillRule="evenodd"
                  />
                ))}
              </g>
            );
          })}

        {/* ===============================
            REFERENCE LINES
            =============================== */}

        {showBackground &&
          diagram.referenceLines.map((line) => {
            if (!Number.isFinite(line.value)) {
              throw new Error(
                "Invalid reference line value."
              );
            }

            const color = resolveColor(
              line.color ?? "neutral"
            );

            const dashArray = resolveDashArray(
              line.lineStyle ?? "dashed"
            );

            if (
              line.orientation === "vertical"
            ) {
              if (
                line.value <
                  diagram.xAxis.minimum ||
                line.value >
                  diagram.xAxis.maximum
              ) {
                return null;
              }

              const x = graphXToSVG(
                line.value,
                diagram,
                layout
              );

              return (
                <g key={line.id}>
                  <line
                    x1={x}
                    y1={layout.plotTop}
                    x2={x}
                    y2={plotBottom}
                    stroke={color}
                    strokeWidth={1.5}
                    strokeDasharray={dashArray}
                  />

                  {line.label && (
                    <text
                      x={x + 5}
                      y={layout.plotTop + 14}
                      fontSize={11}
                      fill={color}
                    >
                      {line.label}
                    </text>
                  )}
                </g>
              );
            }

            if (
              line.orientation !== "horizontal"
            ) {
              throw new Error(
                "Invalid reference line orientation."
              );
            }

            if (
              line.value <
                diagram.yAxis.minimum ||
              line.value >
                diagram.yAxis.maximum
            ) {
              return null;
            }

            const y = graphYToSVG(
              line.value,
              diagram,
              layout
            );

            return (
              <g key={line.id}>
                <line
                  x1={layout.plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke={color}
                  strokeWidth={1.5}
                  strokeDasharray={dashArray}
                />

                {line.label && (
                  <text
                    x={plotRight - 6}
                    y={y - 6}
                    textAnchor="end"
                    fontSize={11}
                    fill={color}
                  >
                    {line.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* ===============================
            MATHEMATICAL VECTORS
            =============================== */}

        {showForeground &&
          diagram.vectors.map((vector) => {
            const colorName =
              vector.color ?? "blue";

            const color = resolveColor(
              colorName
            );

            const start = convertPoint(
              vector.start,
              diagram,
              layout
            );

            const end = convertPoint(
              vector.end,
              diagram,
              layout
            );

            const length = Math.hypot(
              end.x - start.x,
              end.y - start.y
            );

            return (
              <g key={vector.id}>
                <title>
                  {vector.label ?? "Vector"}
                </title>

                {length === 0 ? (
                  <circle
                    cx={start.x}
                    cy={start.y}
                    r={3}
                    fill={color}
                  />
                ) : (
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={color}
                    strokeWidth={2.2}
                    strokeDasharray={
                      resolveDashArray(
                        vector.lineStyle
                      )
                    }
                    markerEnd={
                      `url(#${uniqueId}-arrow-${colorName})`
                    }
                  />
                )}

                {vector.label && (
                  <text
                    x={(start.x + end.x) / 2}
                    y={(start.y + end.y) / 2 - 9}
                    textAnchor="middle"
                    fontSize={13}
                    fontWeight={600}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {vector.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* ===============================
            MATHEMATICAL ANNOTATIONS
            =============================== */}

        {showForeground &&
          diagram.annotations.map(
            (annotation) => {
              validatePoint(annotation);

              if (
                typeof annotation.text !== "string" ||
                annotation.text.length > 500
              ) {
                throw new Error(
                  "Invalid mathematical annotation."
                );
              }

              if (
                !isGraphPointVisible(
                  annotation,
                  diagram
                )
              ) {
                return null;
              }

              const position = convertPoint(
                annotation,
                diagram,
                layout
              );

              const colorName =
                annotation.color ?? "neutral";

              const color = resolveColor(
                colorName
              );

              const target = annotation.target
                ? convertPoint(
                    annotation.target,
                    diagram,
                    layout
                  )
                : null;

              const lines =
                annotation.text.split("\n");

              return (
                <g key={annotation.id}>
                  {target && (
                    <line
                      x1={position.x}
                      y1={
                        position.y +
                        lines.length * 14
                      }
                      x2={target.x}
                      y2={target.y}
                      stroke={color}
                      strokeWidth={1.2}
                      markerEnd={
                        `url(#${uniqueId}-arrow-${colorName})`
                      }
                    />
                  )}

                  <text
                    x={position.x}
                    y={position.y}
                    textAnchor={
                      annotation.align ?? "middle"
                    }
                    fontSize={12}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {lines.map((line, index) => (
                      <tspan
                        key={index}
                        x={position.x}
                        dy={index === 0 ? 0 : 15}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            }
          )}
      </g>
    </g>
  );
}
