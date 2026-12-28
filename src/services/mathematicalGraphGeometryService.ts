
import type {
  GraphAxis,
  GraphAxisScale,
  GraphCoordinate,
  MathematicalGraphDiagram,
} from "../types/academicDiagram";

// ========================================
// GRAPH GEOMETRY CONFIGURATION
// ========================================

export const GRAPH_LAYOUT = {
  minimumWidth: 400,
  maximumWidth: 5000,

  minimumHeight: 300,
  maximumHeight: 5000,

  leftPadding: 90,
  rightPadding: 45,
  topPadding: 65,
  bottomPadding: 85,

  maximumTicks: 200,
  maximumSeries: 24,
  maximumSamples: 5000,
  maximumPoints: 10000,
} as const;

// ========================================
// GRAPH LAYOUT
// ========================================

export interface MathematicalGraphLayout {
  width: number;
  height: number;

  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;

  plotWidth: number;
  plotHeight: number;
}

// ========================================
// AXIS TICK
// ========================================

export interface GraphTick {
  value: number;
  position: number;
  label: string;
}

// ========================================
// FINITE NUMBER VALIDATION
// ========================================

function requireFinite(
  value: number,
  name: string
): void {
  if (!Number.isFinite(value)) {
    throw new Error(
      `${name} must be a finite number.`
    );
  }
}

// ========================================
// AXIS VALIDATION
// ========================================

export function validateGraphAxis(
  axis: GraphAxis
): void {
  requireFinite(
    axis.minimum,
    "Axis minimum"
  );

  requireFinite(
    axis.maximum,
    "Axis maximum"
  );

  if (axis.maximum <= axis.minimum) {
    throw new Error(
      "Axis maximum must exceed its minimum."
    );
  }

  if (
    axis.scale !== undefined &&
    axis.scale !== "linear" &&
    axis.scale !== "logarithmic"
  ) {
    throw new Error(
      "Unsupported graph axis scale."
    );
  }

  if (
    axis.scale === "logarithmic" &&
    axis.minimum <= 0
  ) {
    throw new Error(
      "Logarithmic axes require positive values."
    );
  }

  if (axis.tickInterval !== undefined) {
    requireFinite(
      axis.tickInterval,
      "Tick interval"
    );

    if (axis.tickInterval <= 0) {
      throw new Error(
        "Tick interval must be positive."
      );
    }
  }

  const minimum = transformAxisValue(
    axis.minimum,
    axis.scale
  );

  const maximum = transformAxisValue(
    axis.maximum,
    axis.scale
  );

  const range = maximum - minimum;

  if (
    !Number.isFinite(range) ||
    range <= 0
  ) {
    throw new Error(
      "Invalid graph axis range."
    );
  }
}

// ========================================
// AXIS SCALE TRANSFORMATION
// ========================================

export function transformAxisValue(
  value: number,
  scale: GraphAxisScale = "linear"
): number {
  requireFinite(value, "Axis value");

  if (scale === "logarithmic") {
    if (value <= 0) {
      throw new Error(
        "Logarithmic coordinates must be positive."
      );
    }

    return Math.log10(value);
  }

  if (scale !== "linear") {
    throw new Error(
      "Unsupported axis transformation."
    );
  }

  return value;
}

// ========================================
// INVERSE AXIS TRANSFORMATION
// ========================================

export function inverseAxisValue(
  value: number,
  scale: GraphAxisScale = "linear"
): number {
  requireFinite(value, "Scaled axis value");

  if (scale === "logarithmic") {
    const result = Math.pow(10, value);

    if (
      !Number.isFinite(result) ||
      result <= 0
    ) {
      throw new Error(
        "Logarithmic coordinate is out of range."
      );
    }

    return result;
  }

  if (scale !== "linear") {
    throw new Error(
      "Unsupported inverse transformation."
    );
  }

  return value;
}

// ========================================
// CREATE GRAPH LAYOUT
// ========================================

export function createMathematicalGraphLayout(
  diagram: MathematicalGraphDiagram
): MathematicalGraphLayout {
  requireFinite(
    diagram.width,
    "Graph width"
  );

  requireFinite(
    diagram.height,
    "Graph height"
  );

  if (
    diagram.width < GRAPH_LAYOUT.minimumWidth ||
    diagram.width > GRAPH_LAYOUT.maximumWidth
  ) {
    throw new Error(
      "Graph width is outside supported limits."
    );
  }

  if (
    diagram.height < GRAPH_LAYOUT.minimumHeight ||
    diagram.height > GRAPH_LAYOUT.maximumHeight
  ) {
    throw new Error(
      "Graph height is outside supported limits."
    );
  }

  validateGraphAxis(diagram.xAxis);
  validateGraphAxis(diagram.yAxis);

  if (
    diagram.series.length >
    GRAPH_LAYOUT.maximumSeries
  ) {
    throw new Error(
      "Too many graph series."
    );
  }

  let plotLeft =
    GRAPH_LAYOUT.leftPadding;

  let plotRight =
    diagram.width -
    GRAPH_LAYOUT.rightPadding;

  let plotTop =
    GRAPH_LAYOUT.topPadding;

  let plotBottom =
    diagram.height -
    GRAPH_LAYOUT.bottomPadding;

  // ======================================
  // PRESERVE GEOMETRIC PROPORTIONS
  // ======================================

  if (diagram.equalAspectRatio) {
    if (
      diagram.xAxis.scale === "logarithmic" ||
      diagram.yAxis.scale === "logarithmic"
    ) {
      throw new Error(
        "Equal aspect ratio requires linear axes."
      );
    }

    const xRange =
      diagram.xAxis.maximum -
      diagram.xAxis.minimum;

    const yRange =
      diagram.yAxis.maximum -
      diagram.yAxis.minimum;

    const availableWidth =
      plotRight - plotLeft;

    const availableHeight =
      plotBottom - plotTop;

    const pixelsPerUnit = Math.min(
      availableWidth / xRange,
      availableHeight / yRange
    );

    const adjustedWidth =
      xRange * pixelsPerUnit;

    const adjustedHeight =
      yRange * pixelsPerUnit;

    if (
      !Number.isFinite(adjustedWidth) ||
      !Number.isFinite(adjustedHeight) ||
      adjustedWidth <= 0 ||
      adjustedHeight <= 0
    ) {
      throw new Error(
        "Unable to preserve graph aspect ratio."
      );
    }

    const horizontalOffset =
      (availableWidth - adjustedWidth) / 2;

    const verticalOffset =
      (availableHeight - adjustedHeight) / 2;

    plotLeft += horizontalOffset;
    plotRight -= horizontalOffset;

    plotTop += verticalOffset;
    plotBottom -= verticalOffset;
  }

  const plotWidth =
    plotRight - plotLeft;

  const plotHeight =
    plotBottom - plotTop;

  if (
    plotWidth <= 0 ||
    plotHeight <= 0
  ) {
    throw new Error(
      "Invalid graph plotting dimensions."
    );
  }

  return {
    width: diagram.width,
    height: diagram.height,

    plotLeft,
    plotRight,
    plotTop,
    plotBottom,

    plotWidth,
    plotHeight,
  };
}

// ========================================
// NORMALIZED AXIS POSITION
// ========================================

export function getNormalizedAxisPosition(
  value: number,
  axis: GraphAxis
): number {
  const minimum =
    transformAxisValue(
      axis.minimum,
      axis.scale
    );

  const maximum =
    transformAxisValue(
      axis.maximum,
      axis.scale
    );

  const transformedValue =
    transformAxisValue(
      value,
      axis.scale
    );

  const range = maximum - minimum;

  if (
    !Number.isFinite(range) ||
    range <= 0
  ) {
    throw new Error(
      "Invalid normalized axis range."
    );
  }

  const position =
    (transformedValue - minimum) / range;

  requireFinite(
    position,
    "Normalized position"
  );

  return position;
}

// ========================================
// MATHEMATICAL X TO SVG X
// ========================================

export function graphXToSVG(
  x: number,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): number {
  const position =
    getNormalizedAxisPosition(
      x,
      diagram.xAxis
    );

  const result =
    layout.plotLeft +
    position * layout.plotWidth;

  requireFinite(result, "SVG X");

  return result;
}

// ========================================
// MATHEMATICAL Y TO SVG Y
// ========================================

export function graphYToSVG(
  y: number,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): number {
  const position =
    getNormalizedAxisPosition(
      y,
      diagram.yAxis
    );

  const result =
    layout.plotBottom -
    position * layout.plotHeight;

  requireFinite(result, "SVG Y");

  return result;
}

// ========================================
// MATHEMATICAL POINT TO SVG POINT
// ========================================

export function graphPointToSVG(
  point: GraphCoordinate,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphCoordinate {
  return {
    x: graphXToSVG(
      point.x,
      diagram,
      layout
    ),

    y: graphYToSVG(
      point.y,
      diagram,
      layout
    ),
  };
}

// ========================================
// SVG POINT TO MATHEMATICAL POINT
// ========================================

export function svgPointToGraph(
  point: GraphCoordinate,
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphCoordinate {
  requireFinite(point.x, "SVG X");
  requireFinite(point.y, "SVG Y");

  const normalizedX =
    (point.x - layout.plotLeft) /
    layout.plotWidth;

  const normalizedY =
    (layout.plotBottom - point.y) /
    layout.plotHeight;

  const xMinimum =
    transformAxisValue(
      diagram.xAxis.minimum,
      diagram.xAxis.scale
    );

  const xMaximum =
    transformAxisValue(
      diagram.xAxis.maximum,
      diagram.xAxis.scale
    );

  const yMinimum =
    transformAxisValue(
      diagram.yAxis.minimum,
      diagram.yAxis.scale
    );

  const yMaximum =
    transformAxisValue(
      diagram.yAxis.maximum,
      diagram.yAxis.scale
    );

  return {
    x: inverseAxisValue(
      xMinimum +
        normalizedX *
          (xMaximum - xMinimum),

      diagram.xAxis.scale
    ),

    y: inverseAxisValue(
      yMinimum +
        normalizedY *
          (yMaximum - yMinimum),

      diagram.yAxis.scale
    ),
  };
}

// ========================================
// CHECK VISIBLE MATHEMATICAL POINT
// ========================================

export function isGraphPointVisible(
  point: GraphCoordinate,
  diagram: MathematicalGraphDiagram
): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&

    point.x >= diagram.xAxis.minimum &&
    point.x <= diagram.xAxis.maximum &&

    point.y >= diagram.yAxis.minimum &&
    point.y <= diagram.yAxis.maximum
  );
}

// ========================================
// AUTOMATIC TICK INTERVAL
// ========================================

export function calculateNiceTickInterval(
  range: number,
  targetTicks = 8
): number {
  requireFinite(range, "Axis range");

  requireFinite(
    targetTicks,
    "Target tick count"
  );

  if (
    range <= 0 ||
    targetTicks < 1 ||
    targetTicks > GRAPH_LAYOUT.maximumTicks
  ) {
    throw new Error(
      "Invalid tick calculation parameters."
    );
  }

  const roughInterval =
    range / targetTicks;

  if (roughInterval <= 0) {
    throw new Error(
      "Tick interval is too small."
    );
  }

  const magnitude = Math.pow(
    10,
    Math.floor(
      Math.log10(roughInterval)
    )
  );

  const normalized =
    roughInterval / magnitude;

  let niceInterval: number;

  if (normalized <= 1) {
    niceInterval = 1;
  } else if (normalized <= 2) {
    niceInterval = 2;
  } else if (normalized <= 5) {
    niceInterval = 5;
  } else {
    niceInterval = 10;
  }

  const result =
    niceInterval * magnitude;

  if (
    !Number.isFinite(result) ||
    result <= 0
  ) {
    throw new Error(
      "Unable to calculate tick interval."
    );
  }

  return result;
}

// ========================================
// FORMAT MULTIPLES OF PI
// ========================================

function formatPiValue(
  value: number
): string {
  if (value === 0) {
    return "0";
  }

  const ratio = value / Math.PI;

  const denominators = [
    1, 2, 3, 4, 6, 8, 12,
  ];

  for (const denominator of denominators) {
    const numerator = Math.round(
      ratio * denominator
    );

    if (
      numerator !== 0 &&
      Number.isSafeInteger(numerator) &&
      Math.abs(
        ratio - numerator / denominator
      ) < 0.00000001
    ) {
      const sign =
        numerator < 0 ? "-" : "";

      const absoluteNumerator =
        Math.abs(numerator);

      const coefficient =
        absoluteNumerator === 1
          ? ""
          : String(absoluteNumerator);

      if (denominator === 1) {
        return `${sign}${coefficient}π`;
      }

      return (
        `${sign}${coefficient}π/${denominator}`
      );
    }
  }

  return String(
    Number(value.toPrecision(8))
  );
}

// ========================================
// FORMAT GRAPH TICK
// ========================================

export function formatGraphTick(
  value: number,
  axis: GraphAxis
): string {
  requireFinite(value, "Tick value");

  if (value === 0) {
    return "0";
  }

  if (axis.tickFormat === "pi") {
    return formatPiValue(value);
  }

  if (axis.tickFormat === "scientific") {
    return value.toExponential(3);
  }

  const absoluteValue =
    Math.abs(value);

  if (
    absoluteValue >= 1000000 ||
    absoluteValue < 0.0001
  ) {
    return value.toExponential(3);
  }

  return String(
    Number(value.toPrecision(12))
  );
}

// ========================================
// GENERATE AXIS TICK VALUES
// ========================================

export function createGraphTickValues(
  axis: GraphAxis,
  targetTicks = 8
): number[] {
  validateGraphAxis(axis);

  const minimum =
    transformAxisValue(
      axis.minimum,
      axis.scale
    );

  const maximum =
    transformAxisValue(
      axis.maximum,
      axis.scale
    );

  const range =
    maximum - minimum;

  const interval =
    axis.tickInterval ??
    (
      axis.scale === "logarithmic"
        ? Math.max(
            1,
            Math.ceil(range / targetTicks)
          )
        : calculateNiceTickInterval(
            range,
            targetTicks
          )
    );

  if (
    !Number.isFinite(interval) ||
    interval <= 0
  ) {
    throw new Error(
      "Invalid graph tick interval."
    );
  }

  const firstIndex = Math.ceil(
    minimum / interval - 1e-10
  );

  const lastIndex = Math.floor(
    maximum / interval + 1e-10
  );

  const count = Math.max(
    0,
    lastIndex - firstIndex + 1
  );

  if (
    !Number.isSafeInteger(firstIndex) ||
    !Number.isSafeInteger(lastIndex) ||
    !Number.isSafeInteger(count) ||
    count > GRAPH_LAYOUT.maximumTicks
  ) {
    throw new Error(
      "Too many ticks or unsupported tick range."
    );
  }

  const values: number[] = [];

  for (let index = 0; index < count; index++) {
    const scaledValue =
      (firstIndex + index) * interval;

    const value = inverseAxisValue(
      scaledValue,
      axis.scale
    );

    if (
      value >= axis.minimum &&
      value <= axis.maximum
    ) {
      values.push(value);
    }
  }

  // Provide boundary labels for narrow ranges.

  if (values.length < 2) {
    return [
      axis.minimum,
      axis.maximum,
    ];
  }

  return values;
}

// ========================================
// CREATE HORIZONTAL AXIS TICKS
// ========================================

export function createGraphXTicks(
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphTick[] {
  const targetTicks = Math.max(
    2,
    Math.min(
      12,
      Math.floor(layout.plotWidth / 75)
    )
  );

  return createGraphTickValues(
    diagram.xAxis,
    targetTicks
  ).map((value) => ({
    value,

    position: graphXToSVG(
      value,
      diagram,
      layout
    ),

    label: formatGraphTick(
      value,
      diagram.xAxis
    ),
  }));
}

// ========================================
// CREATE VERTICAL AXIS TICKS
// ========================================

export function createGraphYTicks(
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphTick[] {
  const targetTicks = Math.max(
    2,
    Math.min(
      12,
      Math.floor(layout.plotHeight / 45)
    )
  );

  return createGraphTickValues(
    diagram.yAxis,
    targetTicks
  ).map((value) => ({
    value,

    position: graphYToSVG(
      value,
      diagram,
      layout
    ),

    label: formatGraphTick(
      value,
      diagram.yAxis
    ),
  }));
}

// ========================================
// LOCATE MATHEMATICAL ORIGIN
// ========================================

export function getGraphOrigin(
  diagram: MathematicalGraphDiagram,
  layout: MathematicalGraphLayout
): GraphCoordinate | null {
  if (
    !isGraphPointVisible(
      { x: 0, y: 0 },
      diagram
    )
  ) {
    return null;
  }

  return graphPointToSVG(
    { x: 0, y: 0 },
    diagram,
    layout
  );
}

// ========================================
// CONVERT GRAPH POINTS TO SVG PATH
// ========================================

export function createGraphPolylinePath(
  points: Array<GraphCoordinate | null>,
  interpolation: "linear" | "step" = "linear"
): string {
  if (
    points.length >
    GRAPH_LAYOUT.maximumPoints
  ) {
    throw new Error(
      "Too many graph path points."
    );
  }

  const commands: string[] = [];

  let previousPoint:
    | GraphCoordinate
    | null = null;

  for (const point of points) {
    if (point === null) {
      previousPoint = null;
      continue;
    }

    requireFinite(point.x, "Path X");
    requireFinite(point.y, "Path Y");

    if (!previousPoint) {
      commands.push(
        `M ${point.x} ${point.y}`
      );
    } else if (interpolation === "step") {
      commands.push(
        `H ${point.x} V ${point.y}`
      );
    } else {
      commands.push(
        `L ${point.x} ${point.y}`
      );
    }

    previousPoint = point;
  }

  return commands.join(" ");
}

