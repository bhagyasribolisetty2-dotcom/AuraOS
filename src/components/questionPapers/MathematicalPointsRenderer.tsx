
import { useId } from "react";

import type {
  DiagramColor,
  GraphScatterSeries,
  GraphBarSeries,
  GraphMarkedPoint,
  MathematicalGraphDiagram,
} from "../../types/academicDiagram";

import {
  graphPointToSVG,
  isGraphPointVisible,
  graphXToSVG,
  graphYToSVG,
} from "../../services/mathematicalGraphGeometryService";

import type {
  MathematicalGraphLayout,
} from "../../services/mathematicalGraphGeometryService";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface MathematicalPointsRendererProps {
  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// COLOR PALETTE
// ========================================

const POINT_COLORS: Record<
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

const POINT_LIMITS = {
  maximumScatterPoints: 2000,
  maximumBars: 500,
  maximumMarkedPoints: 200,
  maximumTotalElements: 5000,
} as const;

// ========================================
// COLOR VALIDATION
// ========================================

function resolveColor(
  color: DiagramColor = "blue"
): string {
  if (
    !Object.prototype.hasOwnProperty.call(
      POINT_COLORS,
      color
    )
  ) {
    throw new Error(
      "Unsupported mathematical point color."
    );
  }

  return POINT_COLORS[color];
}

// ========================================
// POINT SIZE VALIDATION
// ========================================

function resolvePointSize(
  size: number | undefined,
  defaultSize = 4
): number {
  const result = size ?? defaultSize;

  if (
    !Number.isFinite(result) ||
    result < 1 ||
    result > 20
  ) {
    throw new Error(
      "Invalid mathematical point size."
    );
  }

  return result;
}

// ========================================
// COORDINATE VALIDATION
// ========================================

function validateCoordinates(
  x: number,
  y: number
): void {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    throw new Error(
      "Invalid mathematical coordinates."
    );
  }
}

// ========================================
// FORMAT NUMERICAL VALUES
// ========================================

function formatValue(
  value: number
): string {
  if (value === 0) {
    return "0";
  }

  if (
    Math.abs(value) >= 1000000 ||
    Math.abs(value) < 0.0001
  ) {
    return value.toExponential(3);
  }

  return String(
    Number(value.toPrecision(8))
  );
}

// ========================================
// POINT SYMBOL PROPERTIES
// ========================================

interface PointSymbolProps {
  x: number;

  y: number;

  size: number;

  color: string;

  shape:
    | "circle"
    | "square"
    | "diamond"
    | "cross";

  open?: boolean;
}

// ========================================
// REUSABLE POINT SYMBOL
// ========================================

function PointSymbol({
  x,
  y,
  size,
  color,
  shape,
  open = false,
}: PointSymbolProps) {
  const fill = open
    ? "#ffffff"
    : color;

  switch (shape) {
    case "circle":
      return (
        <circle
          cx={x}
          cy={y}
          r={size}
          fill={fill}
          stroke={color}
          strokeWidth={1.5}
        />
      );

    case "square":
      return (
        <rect
          x={x - size}
          y={y - size}
          width={size * 2}
          height={size * 2}
          fill={fill}
          stroke={color}
          strokeWidth={1.5}
        />
      );

    case "diamond":
      return (
        <polygon
          points={[
            `${x},${y - size}`,
            `${x + size},${y}`,
            `${x},${y + size}`,
            `${x - size},${y}`,
          ].join(" ")}
          fill={fill}
          stroke={color}
          strokeWidth={1.5}
        />
      );

    case "cross":
      return (
        <g
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        >
          <line
            x1={x - size}
            y1={y - size}
            x2={x + size}
            y2={y + size}
          />

          <line
            x1={x - size}
            y1={y + size}
            x2={x + size}
            y2={y - size}
          />
        </g>
      );

    default:
      throw new Error(
        "Unsupported point symbol."
      );
  }
}

// ========================================
// SCATTER SERIES PROPERTIES
// ========================================

interface ScatterSeriesRendererProps {
  series: GraphScatterSeries;

  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// SCATTER PLOT RENDERER
// ========================================

function ScatterSeriesRenderer({
  series,
  diagram,
  layout,
}: ScatterSeriesRendererProps) {
  if (
    !Array.isArray(series.points) ||
    series.points.length >
      POINT_LIMITS.maximumScatterPoints
  ) {
    throw new Error(
      "Too many scatter plot points."
    );
  }

  const defaultColor =
    resolveColor(series.color);

  const defaultSize =
    resolvePointSize(series.pointSize);

  const shape =
    series.pointShape ?? "circle";

  return (
    <g className="iq-graph-scatter-series">
      <title>{series.label}</title>

      {series.points.map(
        (point, index) => {
          validateCoordinates(
            point.x,
            point.y
          );

          if (
            !isGraphPointVisible(
              point,
              diagram
            )
          ) {
            return null;
          }

          const position =
            graphPointToSVG(
              point,
              diagram,
              layout
            );

          const color = point.color
            ? resolveColor(point.color)
            : defaultColor;

          const size = resolvePointSize(
            point.size,
            defaultSize
          );

          return (
            <g key={index}>
              <title>
                {point.label
                  ? `${point.label}: `
                  : ""}
                {`(${formatValue(
                  point.x
                )}, ${formatValue(
                  point.y
                )})`}
              </title>

              <PointSymbol
                x={position.x}
                y={position.y}
                size={size}
                color={color}
                shape={shape}
              />

              {point.label && (
                <text
                  x={position.x + size + 5}
                  y={position.y - size - 3}
                  fontSize={11}
                  fill={color}
                >
                  {point.label}
                </text>
              )}
            </g>
          );
        }
      )}
    </g>
  );
}

// ========================================
// BAR SERIES PROPERTIES
// ========================================

interface BarSeriesRendererProps {
  series: GraphBarSeries;

  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// BAR AND HISTOGRAM RENDERER
// ========================================

function BarSeriesRenderer({
  series,
  diagram,
  layout,
}: BarSeriesRendererProps) {
  if (
    !Array.isArray(series.bars) ||
    series.bars.length >
      POINT_LIMITS.maximumBars
  ) {
    throw new Error(
      "Too many mathematical bars."
    );
  }

  const defaultColor =
    resolveColor(series.color);

  const usedIds = new Set<string>();

  return (
    <g className="iq-graph-bar-series">
      <title>{series.label}</title>

      {series.bars.map((bar) => {
        if (
          typeof bar.id !== "string" ||
          !bar.id.trim() ||
          usedIds.has(bar.id)
        ) {
          throw new Error(
            "Invalid or duplicate bar ID."
          );
        }

        usedIds.add(bar.id);

        const baseline =
          bar.baseline ?? 0;

        if (
          !Number.isFinite(bar.xStart) ||
          !Number.isFinite(bar.xEnd) ||
          !Number.isFinite(bar.value) ||
          !Number.isFinite(baseline) ||
          bar.xEnd <= bar.xStart
        ) {
          throw new Error(
            "Invalid mathematical bar."
          );
        }

        if (
          diagram.xAxis.scale ===
            "logarithmic" &&
          bar.xStart <= 0
        ) {
          throw new Error(
            "Logarithmic bar intervals must be positive."
          );
        }

        if (
          diagram.yAxis.scale ===
            "logarithmic" &&
          (
            baseline <= 0 ||
            bar.value <= 0
          )
        ) {
          throw new Error(
            "Logarithmic bars require a positive baseline and value."
          );
        }

        // Clip the bar's mathematical bounds
        // before converting to SVG.

        const visibleXStart = Math.max(
          bar.xStart,
          diagram.xAxis.minimum
        );

        const visibleXEnd = Math.min(
          bar.xEnd,
          diagram.xAxis.maximum
        );

        const visibleYMinimum = Math.max(
          Math.min(bar.value, baseline),
          diagram.yAxis.minimum
        );

        const visibleYMaximum = Math.min(
          Math.max(bar.value, baseline),
          diagram.yAxis.maximum
        );

        if (
          visibleXEnd <= visibleXStart ||
          visibleYMaximum <= visibleYMinimum
        ) {
          return null;
        }

        const x1 = graphXToSVG(
          visibleXStart,
          diagram,
          layout
        );

        const x2 = graphXToSVG(
          visibleXEnd,
          diagram,
          layout
        );

        const y1 = graphYToSVG(
          visibleYMinimum,
          diagram,
          layout
        );

        const y2 = graphYToSVG(
          visibleYMaximum,
          diagram,
          layout
        );

        const x = Math.min(x1, x2);

        const y = Math.min(y1, y2);

        const width = Math.abs(x2 - x1);

        const height = Math.abs(y2 - y1);

        const color = bar.color
          ? resolveColor(bar.color)
          : defaultColor;

        const valueVisible =
          bar.value >=
            diagram.yAxis.minimum &&
          bar.value <=
            diagram.yAxis.maximum;

        const positive =
          bar.value >= baseline;

        const labelY = positive
          ? y - 6
          : y + height + 13;

        return (
          <g key={bar.id}>
            <title>
              {bar.label
                ? `${bar.label}: `
                : ""}
              {formatValue(bar.value)}
              {` [${formatValue(
                bar.xStart
              )}, ${formatValue(
                bar.xEnd
              )}]`}
            </title>

            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              fill={color}
              fillOpacity={0.3}
              stroke={color}
              strokeWidth={1.3}
            />

            {bar.label &&
              valueVisible &&
              width >= 24 && (
                <text
                  x={x + width / 2}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={11}
                  fill={color}
                >
                  {bar.label}
                </text>
              )}
          </g>
        );
      })}
    </g>
  );
}

// ========================================
// MARKED POINT PROPERTIES
// ========================================

interface MarkedPointRendererProps {
  point: GraphMarkedPoint;

  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// IMPORTANT MATHEMATICAL POINT
// ========================================

function MarkedPointRenderer({
  point,
  diagram,
  layout,
}: MarkedPointRendererProps) {
  validateCoordinates(
    point.x,
    point.y
  );

  if (
    !isGraphPointVisible(
      point,
      diagram
    )
  ) {
    return null;
  }

  const position =
    graphPointToSVG(
      point,
      diagram,
      layout
    );

  const color =
    resolveColor(point.color ?? "red");

  const size =
    resolvePointSize(point.size, 5);

  const marker =
    point.marker ?? "filled";

  if (
    marker !== "filled" &&
    marker !== "open" &&
    marker !== "cross"
  ) {
    throw new Error(
      "Unsupported marked point type."
    );
  }

  const coordinateLabel =
    `(${formatValue(point.x)}, ` +
    `${formatValue(point.y)})`;

  const label = [
    point.label ?? "",
    point.showCoordinates
      ? coordinateLabel
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  let labelX = position.x;

  let labelY =
    position.y - size - 9;

  let textAnchor:
    | "start"
    | "middle"
    | "end" = "middle";

  switch (
    point.labelPosition ?? "above"
  ) {
    case "above":
      break;

    case "below":
      labelY =
        position.y + size + 15;
      break;

    case "left":
      labelX =
        position.x - size - 7;

      labelY = position.y + 4;

      textAnchor = "end";
      break;

    case "right":
      labelX =
        position.x + size + 7;

      labelY = position.y + 4;

      textAnchor = "start";
      break;

    default:
      throw new Error(
        "Unsupported point label position."
      );
  }

  return (
    <g className="iq-graph-marked-point">
      <title>
        {point.label
          ? `${point.label}: `
          : ""}
        {coordinateLabel}
      </title>

      <PointSymbol
        x={position.x}
        y={position.y}
        size={size}
        color={color}
        shape={
          marker === "cross"
            ? "cross"
            : "circle"
        }
        open={marker === "open"}
      />

      {label && (
        <text
          x={labelX}
          y={labelY}
          textAnchor={textAnchor}
          fontSize={12}
          fontWeight={600}
          fill={color}
          stroke="#ffffff"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {label}
        </text>
      )}
    </g>
  );
}

// ========================================
// COMPLETE POINTS RENDERER
// ========================================

export default function MathematicalPointsRenderer({
  diagram,
  layout,
}: MathematicalPointsRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const clipId =
    `iq-math-points-clip-${uniqueId}`;

  const scatterSeries =
    diagram.series.filter(
      (series): series is GraphScatterSeries =>
        series.type === "scatter"
    );

  const barSeries =
    diagram.series.filter(
      (series): series is GraphBarSeries =>
        series.type === "bar"
    );

  if (
    !Array.isArray(diagram.markedPoints) ||
    diagram.markedPoints.length >
      POINT_LIMITS.maximumMarkedPoints
  ) {
    throw new Error(
      "Too many marked mathematical points."
    );
  }

  const totalElements =
    scatterSeries.reduce(
      (total, series) =>
        total + series.points.length,
      0
    ) +
    barSeries.reduce(
      (total, series) =>
        total + series.bars.length,
      0
    ) +
    diagram.markedPoints.length;

  if (
    totalElements >
    POINT_LIMITS.maximumTotalElements
  ) {
    throw new Error(
      "Too many graph visualization elements."
    );
  }

  return (
    <g className="iq-mathematical-points">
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

      <g clipPath={`url(#${clipId})`}>

        {/* BAR CHARTS AND HISTOGRAMS */}

        {barSeries.map((series) => (
          <BarSeriesRenderer
            key={series.id}
            series={series}
            diagram={diagram}
            layout={layout}
          />
        ))}

        {/* SCATTER PLOTS */}

        {scatterSeries.map((series) => (
          <ScatterSeriesRenderer
            key={series.id}
            series={series}
            diagram={diagram}
            layout={layout}
          />
        ))}

        {/* IMPORTANT MATHEMATICAL POINTS */}

        {diagram.markedPoints.map(
          (point) => (
            <MarkedPointRenderer
              key={point.id}
              point={point}
              diagram={diagram}
              layout={layout}
            />
          )
        )}
      </g>
    </g>
  );
}
