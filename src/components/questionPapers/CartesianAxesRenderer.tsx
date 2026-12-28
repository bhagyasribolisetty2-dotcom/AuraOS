
import { useId } from "react";

import type {
  GraphAxis,
  MathematicalGraphDiagram,
} from "../../types/academicDiagram";

import {
  createGraphXTicks,
  createGraphYTicks,
  graphXToSVG,
  graphYToSVG,
  getGraphOrigin,
} from "../../services/mathematicalGraphGeometryService";

import type {
  MathematicalGraphLayout,
  GraphTick,
} from "../../services/mathematicalGraphGeometryService";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface CartesianAxesRendererProps {
  diagram: MathematicalGraphDiagram;

  layout: MathematicalGraphLayout;
}

// ========================================
// GRAPH APPEARANCE
// ========================================

const AXIS_COLORS = {
  axis: "#334155",
  grid: "#e2e8f0",
  border: "#cbd5e1",
  tick: "#64748b",
  text: "#475569",
  origin: "#172033",
} as const;

// ========================================
// AXIS TITLE
// ========================================

function formatAxisTitle(
  axis: GraphAxis
): string {
  const label = axis.label.trim();

  const unit = axis.unit?.trim();

  if (!unit) {
    return label;
  }

  return label
    ? `${label} (${unit})`
    : unit;
}

// ========================================
// AXIS ZERO VISIBILITY
// ========================================

function containsZero(
  axis: GraphAxis
): boolean {
  return (
    axis.scale !== "logarithmic" &&
    axis.minimum <= 0 &&
    axis.maximum >= 0
  );
}

// ========================================
// PREVENT CROWDED TICK LABELS
// ========================================

function selectReadableTicks(
  ticks: GraphTick[],
  minimumSpacing: number,
  horizontal: boolean
): GraphTick[] {
  const sorted = [...ticks].sort(
    (a, b) => a.position - b.position
  );

  const selected: GraphTick[] = [];

  let previousTick: GraphTick | null = null;

  for (const tick of sorted) {
    const requiredSpacing =
      horizontal && previousTick
        ? Math.max(
            minimumSpacing,
            (
              previousTick.label.length +
              tick.label.length
            ) * 3.5 + 12
          )
        : minimumSpacing;

    if (
      previousTick === null ||
      tick.position - previousTick.position >=
        requiredSpacing
    ) {
      selected.push(tick);

      previousTick = tick;
    }
  }

  return selected;
}

// ========================================
// CARTESIAN AXES RENDERER
// ========================================

export default function CartesianAxesRenderer({
  diagram,
  layout,
}: CartesianAxesRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const arrowId =
    `graph-axis-arrow-${uniqueId}`;

  const xTicks = createGraphXTicks(
    diagram,
    layout
  );

  const yTicks = createGraphYTicks(
    diagram,
    layout
  );

  const readableXTicks =
    selectReadableTicks(
      xTicks,
      42,
      true
    );

  const readableYTicks =
    selectReadableTicks(
      yTicks,
      22,
      false
    );

  // ======================================
  // CALCULATE AXIS POSITIONS
  // ======================================

  const xAxisY = containsZero(
    diagram.yAxis
  )
    ? graphYToSVG(
        0,
        diagram,
        layout
      )
    : layout.plotBottom;

  const yAxisX = containsZero(
    diagram.xAxis
  )
    ? graphXToSVG(
        0,
        diagram,
        layout
      )
    : layout.plotLeft;

  const origin = getGraphOrigin(
    diagram,
    layout
  );

  const xAxisTitle =
    formatAxisTitle(diagram.xAxis);

  const yAxisTitle =
    formatAxisTitle(diagram.yAxis);

  const showXGrid =
    diagram.xAxis.showGrid !== false;

  const showYGrid =
    diagram.yAxis.showGrid !== false;

  const showXLabels =
    diagram.xAxis.showLabels !== false;

  const showYLabels =
    diagram.yAxis.showLabels !== false;

  const showXArrow =
    diagram.xAxis.showArrow !== false;

  const showYArrow =
    diagram.yAxis.showArrow !== false;

  const showOrigin =
    diagram.showOrigin !== false &&
    origin !== null;

  return (
    <g className="iq-cartesian-axes">

      {/* =================================
          AXIS ARROW DEFINITIONS
          ================================= */}

      <defs>
        <marker
          id={arrowId}
          markerWidth={8}
          markerHeight={8}
          refX={7}
          refY={4}
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path
            d="M 0 0 L 8 4 L 0 8 Z"
            fill={AXIS_COLORS.axis}
          />
        </marker>
      </defs>

      {/* =================================
          VERTICAL GRID LINES
          ================================= */}

      {showXGrid &&
        xTicks.map((tick, index) => (
          <line
            key={`x-grid-${index}`}
            x1={tick.position}
            y1={layout.plotTop}
            x2={tick.position}
            y2={layout.plotBottom}
            stroke={AXIS_COLORS.grid}
            strokeWidth={1}
          />
        ))}

      {/* =================================
          HORIZONTAL GRID LINES
          ================================= */}

      {showYGrid &&
        yTicks.map((tick, index) => (
          <line
            key={`y-grid-${index}`}
            x1={layout.plotLeft}
            y1={tick.position}
            x2={layout.plotRight}
            y2={tick.position}
            stroke={AXIS_COLORS.grid}
            strokeWidth={1}
          />
        ))}

      {/* =================================
          PLOTTING AREA BORDER
          ================================= */}

      <rect
        x={layout.plotLeft}
        y={layout.plotTop}
        width={layout.plotWidth}
        height={layout.plotHeight}
        fill="none"
        stroke={AXIS_COLORS.border}
        strokeWidth={1}
      />

      {/* =================================
          HORIZONTAL MATHEMATICAL AXIS
          ================================= */}

      <line
        x1={layout.plotLeft}
        y1={xAxisY}
        x2={
          layout.plotRight +
          (showXArrow ? 8 : 0)
        }
        y2={xAxisY}
        stroke={AXIS_COLORS.axis}
        strokeWidth={1.7}
        markerEnd={
          showXArrow
            ? `url(#${arrowId})`
            : undefined
        }
      />

      {/* =================================
          VERTICAL MATHEMATICAL AXIS
          ================================= */}

      <line
        x1={yAxisX}
        y1={layout.plotBottom}
        x2={yAxisX}
        y2={
          layout.plotTop -
          (showYArrow ? 8 : 0)
        }
        stroke={AXIS_COLORS.axis}
        strokeWidth={1.7}
        markerEnd={
          showYArrow
            ? `url(#${arrowId})`
            : undefined
        }
      />

      {/* =================================
          HORIZONTAL TICK MARKS
          ================================= */}

      {xTicks.map((tick, index) => (
        <line
          key={`x-tick-${index}`}
          x1={tick.position}
          y1={xAxisY - 4}
          x2={tick.position}
          y2={xAxisY + 4}
          stroke={AXIS_COLORS.tick}
          strokeWidth={1}
        />
      ))}

      {/* =================================
          VERTICAL TICK MARKS
          ================================= */}

      {yTicks.map((tick, index) => (
        <line
          key={`y-tick-${index}`}
          x1={yAxisX - 4}
          y1={tick.position}
          x2={yAxisX + 4}
          y2={tick.position}
          stroke={AXIS_COLORS.tick}
          strokeWidth={1}
        />
      ))}

      {/* =================================
          HORIZONTAL NUMERICAL LABELS
          ================================= */}

      {showXLabels &&
        readableXTicks.map(
          (tick, index) => (
            <text
              key={`x-label-${index}`}
              x={tick.position}
              y={layout.plotBottom + 21}
              textAnchor="middle"
              fontSize={11}
              fill={AXIS_COLORS.text}
            >
              {tick.label}
            </text>
          )
        )}

      {/* =================================
          VERTICAL NUMERICAL LABELS
          ================================= */}

      {showYLabels &&
        readableYTicks.map(
          (tick, index) => (
            <text
              key={`y-label-${index}`}
              x={layout.plotLeft - 12}
              y={tick.position + 4}
              textAnchor="end"
              fontSize={11}
              fill={AXIS_COLORS.text}
            >
              {tick.label}
            </text>
          )
        )}

      {/* =================================
          MATHEMATICAL ORIGIN
          ================================= */}

      {showOrigin && origin && (
        <g>
          <circle
            cx={origin.x}
            cy={origin.y}
            r={2.8}
            fill={AXIS_COLORS.origin}
          />

          <text
            x={
              origin.x >
              layout.plotRight - 24
                ? origin.x - 8
                : origin.x + 8
            }
            y={
              origin.y >
              layout.plotBottom - 20
                ? origin.y - 9
                : origin.y + 16
            }
            textAnchor={
              origin.x >
              layout.plotRight - 24
                ? "end"
                : "start"
            }
            fontSize={11}
            fontWeight={600}
            fill={AXIS_COLORS.origin}
          >
            O
          </text>
        </g>
      )}

      {/* =================================
          HORIZONTAL AXIS TITLE
          ================================= */}

      {xAxisTitle && (
        <text
          x={
            layout.plotLeft +
            layout.plotWidth / 2
          }
          y={layout.plotBottom + 51}
          textAnchor="middle"
          fontSize={14}
          fontWeight={600}
          fill={AXIS_COLORS.axis}
        >
          {xAxisTitle}
        </text>
      )}

      {/* =================================
          VERTICAL AXIS TITLE
          ================================= */}

      {yAxisTitle && (
        <text
          x={layout.plotLeft - 70}
          y={
            layout.plotTop +
            layout.plotHeight / 2
          }
          transform={
            `rotate(-90 ${
              layout.plotLeft - 70
            } ${
              layout.plotTop +
              layout.plotHeight / 2
            })`
          }
          textAnchor="middle"
          fontSize={14}
          fontWeight={600}
          fill={AXIS_COLORS.axis}
        >
          {yAxisTitle}
        </text>
      )}
    </g>
  );
}
