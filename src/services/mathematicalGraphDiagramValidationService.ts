
import type {
  GraphAxis,
  MathematicalGraphDiagram,
} from "../types/academicDiagram";

import {
  GRAPH_LAYOUT,
  validateGraphAxis,
  createMathematicalGraphLayout,
  createGraphXTicks,
  createGraphYTicks,
} from "./mathematicalGraphGeometryService";

import {
  EXPRESSION_LIMITS,
  compileMathematicalExpression,
} from "./mathematicalExpressionService";

import type {
  DiagramRecord,
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

import {
  addValidationIssue,
  hasValidationErrors,
  validateObject,
  validateString,
  validateNumber,
  validateBoolean,
  validateArray,
  validateEnum,
  validateIdentifier,
  validateOptionalColor,
  validateCanvasDimensions,
  validateRequiredProperties,
  validateAllowedProperties,
  collectUniqueIds,
} from "./academicDiagramValidationUtils";

// ========================================
// MATHEMATICAL GRAPH VALIDATION LIMITS
// ========================================

export const MATHEMATICAL_GRAPH_VALIDATION_LIMITS = {
  maximumSeries: 24,
  maximumSamples: 5000,
  maximumDataPoints: 10000,
  maximumScatterPoints: 2000,
  maximumBars: 500,
  maximumMarkedPoints: 200,
  maximumReferenceLines: 50,
  maximumRegions: 30,
  maximumPolygonPoints: 2000,
  maximumAnnotations: 100,
  maximumVectors: 100,
  maximumDiscontinuities: 100,
  maximumTotalSamples: 30000,
  maximumTotalStatisticalPoints: 5000,
  maximumLabelLength: 500,
} as const;

const LIMITS =
  MATHEMATICAL_GRAPH_VALIDATION_LIMITS;

const GRAPH_KINDS = [
  "cartesian",
  "polynomial",
  "trigonometric",
  "exponential",
  "logarithmic",
  "rational",
  "parametric",
  "coordinate-geometry",
  "probability",
  "statistics",
  "histogram",
  "scatter",
  "regression",
  "calculus",
  "algorithm-complexity",
  "scientific",
  "frequency-response",
  "custom",
] as const;

const LINE_STYLES = [
  "solid",
  "dashed",
  "dotted",
] as const;

// ========================================
// COMMON VALIDATION HELPERS
// ========================================

function checkProperties(
  object: DiagramRecord,
  required: readonly string[],
  optional: readonly string[],
  path: string,
  context: DiagramValidationContext
): void {
  validateRequiredProperties(
    object,
    required,
    path,
    context
  );

  validateAllowedProperties(
    object,
    [...required, ...optional],
    path,
    context
  );
}

function optionalText(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  maximumLength: number =
    LIMITS.maximumLabelLength
): void {
  if (value !== undefined) {
    validateString(
      value,
      path,
      context,
      maximumLength,
      true
    );
  }
}

function optionalBoolean(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (value !== undefined) {
    validateBoolean(value, path, context);
  }
}

function optionalNumber(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  minimum: number,
  maximum: number,
  integerOnly = false
): void {
  if (value !== undefined) {
    validateNumber(
      value,
      path,
      context,
      minimum,
      maximum,
      integerOnly
    );
  }
}

function optionalEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
  context: DiagramValidationContext
): void {
  if (value !== undefined) {
    validateEnum(
      value,
      allowed,
      path,
      context
    );
  }
}

function validateRange(
  minimum: unknown,
  maximum: unknown,
  path: string,
  context: DiagramValidationContext
): boolean {
  const validMinimum = validateNumber(
    minimum,
    `${path}.minimum`,
    context
  );

  const validMaximum = validateNumber(
    maximum,
    `${path}.maximum`,
    context
  );

  if (!validMinimum || !validMaximum) {
    return false;
  }

  if (
    maximum <= minimum ||
    !Number.isFinite(maximum - minimum)
  ) {
    addValidationIssue(
      context,
      "INVALID_RANGE",
      path,
      "Maximum must exceed minimum with a finite range."
    );

    return false;
  }

  return true;
}

// ========================================
// AXIS VALIDATION
// ========================================

function validateAxis(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (!validateObject(value, path, context)) {
    return;
  }

  checkProperties(
    value,
    ["label", "minimum", "maximum"],
    [
      "unit",
      "scale",
      "tickInterval",
      "showGrid",
      "showLabels",
      "showArrow",
      "tickFormat",
    ],
    path,
    context
  );

  validateString(
    value.label,
    `${path}.label`,
    context,
    200,
    true
  );

  optionalText(
    value.unit,
    `${path}.unit`,
    context,
    100
  );

  const validRange = validateRange(
    value.minimum,
    value.maximum,
    path,
    context
  );

  optionalEnum(
    value.scale,
    ["linear", "logarithmic"],
    `${path}.scale`,
    context
  );

  optionalEnum(
    value.tickFormat,
    ["decimal", "scientific", "pi"],
    `${path}.tickFormat`,
    context
  );

  for (const property of [
    "showGrid",
    "showLabels",
    "showArrow",
  ]) {
    optionalBoolean(
      value[property],
      `${path}.${property}`,
      context
    );
  }

  if (value.tickInterval !== undefined) {
    if (
      validateNumber(
        value.tickInterval,
        `${path}.tickInterval`,
        context
      ) &&
      value.tickInterval <= 0
    ) {
      addValidationIssue(
        context,
        "INVALID_RANGE",
        `${path}.tickInterval`,
        "Tick interval must be positive."
      );
    }
  }

  if (
    value.scale === "logarithmic" &&
    typeof value.minimum === "number" &&
    value.minimum <= 0
  ) {
    addValidationIssue(
      context,
      "INVALID_RANGE",
      `${path}.minimum`,
      "Logarithmic axes require positive values."
    );
  }

  if (
    validRange &&
    !hasValidationErrors(context)
  ) {
    try {
      validateGraphAxis(
        value as unknown as GraphAxis
      );
    } catch (error) {
      addValidationIssue(
        context,
        "INVALID_RANGE",
        path,
        error instanceof Error
          ? error.message
          : "Invalid graph axis."
      );
    }
  }
}

// ========================================
// MATHEMATICAL COORDINATES
// ========================================

function validateAxisCoordinate(
  value: unknown,
  axis: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (!validateNumber(value, path, context)) {
    return;
  }

  if (
    typeof axis === "object" &&
    axis !== null &&
    (axis as DiagramRecord).scale ===
      "logarithmic" &&
    value <= 0
  ) {
    addValidationIssue(
      context,
      "INVALID_COORDINATE",
      path,
      "Logarithmic coordinates must be positive."
    );
  }
}

function validateGraphPoint(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  xAxis: unknown,
  yAxis: unknown,
  optional: readonly string[] = []
): void {
  if (!validateObject(value, path, context)) {
    return;
  }

  checkProperties(
    value,
    ["x", "y"],
    optional,
    path,
    context
  );

  validateAxisCoordinate(
    value.x,
    xAxis,
    `${path}.x`,
    context
  );

  validateAxisCoordinate(
    value.y,
    yAxis,
    `${path}.y`,
    context
  );
}

// ========================================
// SAFE EXPRESSION VALIDATION
// ========================================

function validateExpression(
  value: unknown,
  variable: "x" | "t",
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateString(
      value,
      path,
      context,
      EXPRESSION_LIMITS.maximumLength
    )
  ) {
    return;
  }

  try {
    compileMathematicalExpression(
      value,
      variable
    );
  } catch (error) {
    addValidationIssue(
      context,
      "INVALID_EXPRESSION",
      path,
      error instanceof Error
        ? error.message
        : "Invalid mathematical expression."
    );
  }
}

// ========================================
// GRAPH SERIES VALIDATION
// ========================================

function validateSeries(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  xAxis: unknown,
  yAxis: unknown
): {
  samples: number;
  statisticalPoints: number;
} {
  const counts = {
    samples: 0,
    statisticalPoints: 0,
  };

  if (!validateObject(value, path, context)) {
    return counts;
  }

  const common = ["id", "type", "label"];
  const curveOptions = [
    "color",
    "lineStyle",
    "strokeWidth",
  ];

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validateString(
    value.label,
    `${path}.label`,
    context,
    300,
    true
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );

  if (
    !validateEnum(
      value.type,
      ["function", "data", "parametric", "scatter", "bar"],
      `${path}.type`,
      context
    )
  ) {
    return counts;
  }

  if (
    value.type === "function" ||
    value.type === "data" ||
    value.type === "parametric"
  ) {
    optionalEnum(
      value.lineStyle,
      LINE_STYLES,
      `${path}.lineStyle`,
      context
    );

    optionalNumber(
      value.strokeWidth,
      `${path}.strokeWidth`,
      context,
      0.1,
      20
    );
  }

  if (
    value.type === "function" ||
    value.type === "parametric"
  ) {
    optionalNumber(
      value.sampleCount,
      `${path}.sampleCount`,
      context,
      EXPRESSION_LIMITS.minimumSamples,
      EXPRESSION_LIMITS.maximumSamples,
      true
    );

    counts.samples =
      typeof value.sampleCount === "number"
        ? value.sampleCount
        : EXPRESSION_LIMITS.defaultSamples;
  }

  switch (value.type) {
    case "function": {
      checkProperties(
        value,
        [
          ...common,
          "expression",
          "domainMinimum",
          "domainMaximum",
        ],
        [
          ...curveOptions,
          "sampleCount",
          "discontinuities",
        ],
        path,
        context
      );

      validateExpression(
        value.expression,
        "x",
        `${path}.expression`,
        context
      );

      const rangeValid = validateRange(
        value.domainMinimum,
        value.domainMaximum,
        `${path}.domain`,
        context
      );

      validateAxisCoordinate(
        value.domainMinimum,
        xAxis,
        `${path}.domainMinimum`,
        context
      );

      validateAxisCoordinate(
        value.domainMaximum,
        xAxis,
        `${path}.domainMaximum`,
        context
      );

      if (
        value.discontinuities !== undefined &&
        validateArray(
          value.discontinuities,
          `${path}.discontinuities`,
          context,
          LIMITS.maximumDiscontinuities
        )
      ) {
        const used = new Set<number>();

        value.discontinuities.forEach(
          (item, index) => {
            const itemPath =
              `${path}.discontinuities[${index}]`;

            if (
              !validateNumber(
                item,
                itemPath,
                context
              )
            ) {
              return;
            }

            if (
              rangeValid &&
              (
                item < Number(value.domainMinimum) ||
                item > Number(value.domainMaximum)
              )
            ) {
              addValidationIssue(
                context,
                "INVALID_RANGE",
                itemPath,
                "Discontinuity is outside the function domain."
              );
            }

            if (used.has(item)) {
              addValidationIssue(
                context,
                "INVALID_PROPERTY",
                itemPath,
                "Duplicate discontinuity."
              );
            }

            used.add(item);
          }
        );
      }

      break;
    }

    case "parametric": {
      checkProperties(
        value,
        [
          ...common,
          "xExpression",
          "yExpression",
          "parameterMinimum",
          "parameterMaximum",
        ],
        [...curveOptions, "sampleCount"],
        path,
        context
      );

      validateExpression(
        value.xExpression,
        "t",
        `${path}.xExpression`,
        context
      );

      validateExpression(
        value.yExpression,
        "t",
        `${path}.yExpression`,
        context
      );

      validateRange(
        value.parameterMinimum,
        value.parameterMaximum,
        `${path}.parameter`,
        context
      );

      break;
    }

    case "data": {
      checkProperties(
        value,
        [...common, "points"],
        [
          ...curveOptions,
          "interpolation",
          "showPoints",
        ],
        path,
        context
      );

      optionalEnum(
        value.interpolation,
        ["linear", "step"],
        `${path}.interpolation`,
        context
      );

      optionalBoolean(
        value.showPoints,
        `${path}.showPoints`,
        context
      );

      if (
        validateArray(
          value.points,
          `${path}.points`,
          context,
          LIMITS.maximumDataPoints,
          1
        )
      ) {
        counts.samples = value.points.length;

        value.points.forEach((point, index) => {
          if (point !== null) {
            validateGraphPoint(
              point,
              `${path}.points[${index}]`,
              context,
              xAxis,
              yAxis
            );
          }
        });

        if (
          value.points.every(
            (point) => point === null
          )
        ) {
          addValidationIssue(
            context,
            "EMPTY_DIAGRAM",
            `${path}.points`,
            "Data series contains no numerical points."
          );
        }
      }

      break;
    }

    case "scatter": {
      checkProperties(
        value,
        [...common, "points"],
        ["color", "pointSize", "pointShape"],
        path,
        context
      );

      optionalNumber(
        value.pointSize,
        `${path}.pointSize`,
        context,
        1,
        30
      );

      optionalEnum(
        value.pointShape,
        ["circle", "square", "diamond", "cross"],
        `${path}.pointShape`,
        context
      );

      if (
        validateArray(
          value.points,
          `${path}.points`,
          context,
          LIMITS.maximumScatterPoints,
          1
        )
      ) {
        counts.statisticalPoints =
          value.points.length;

        value.points.forEach((point, index) => {
          const pointPath =
            `${path}.points[${index}]`;

          validateGraphPoint(
            point,
            pointPath,
            context,
            xAxis,
            yAxis,
            ["label", "color", "size"]
          );

          if (
            typeof point === "object" &&
            point !== null &&
            !Array.isArray(point)
          ) {
            const item = point as DiagramRecord;

            optionalText(
              item.label,
              `${pointPath}.label`,
              context
            );

            validateOptionalColor(
              item.color,
              `${pointPath}.color`,
              context
            );

            optionalNumber(
              item.size,
              `${pointPath}.size`,
              context,
              1,
              30
            );
          }
        });
      }

      break;
    }

    case "bar": {
      checkProperties(
        value,
        [...common, "bars"],
        ["color"],
        path,
        context
      );

      if (
        validateArray(
          value.bars,
          `${path}.bars`,
          context,
          LIMITS.maximumBars,
          1
        )
      ) {
        counts.statisticalPoints =
          value.bars.length;

        collectUniqueIds(
          value.bars,
          `${path}.bars`,
          context
        );

        value.bars.forEach((bar, index) => {
          const barPath =
            `${path}.bars[${index}]`;

          if (
            !validateObject(
              bar,
              barPath,
              context
            )
          ) {
            return;
          }

          checkProperties(
            bar,
            ["id", "xStart", "xEnd", "value"],
            ["baseline", "label", "color"],
            barPath,
            context
          );

          validateRange(
            bar.xStart,
            bar.xEnd,
            barPath,
            context
          );

          validateAxisCoordinate(
            bar.xStart,
            xAxis,
            `${barPath}.xStart`,
            context
          );

          validateAxisCoordinate(
            bar.xEnd,
            xAxis,
            `${barPath}.xEnd`,
            context
          );

          validateAxisCoordinate(
            bar.value,
            yAxis,
            `${barPath}.value`,
            context
          );

          validateAxisCoordinate(
            bar.baseline ?? 0,
            yAxis,
            `${barPath}.baseline`,
            context
          );

          optionalText(
            bar.label,
            `${barPath}.label`,
            context
          );

          validateOptionalColor(
            bar.color,
            `${barPath}.color`,
            context
          );
        });
      }

      break;
    }
  }

  return counts;
}

// ========================================
// SHADED REGION VALIDATION
// ========================================

function validateRegion(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  seriesMap: Map<string, DiagramRecord>,
  xAxis: unknown,
  yAxis: unknown
): void {
  if (!validateObject(value, path, context)) {
    return;
  }

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );

  optionalText(
    value.label,
    `${path}.label`,
    context
  );

  optionalNumber(
    value.opacity,
    `${path}.opacity`,
    context,
    0,
    1
  );

  if (
    !validateEnum(
      value.type,
      ["between-curves", "polygon"],
      `${path}.type`,
      context
    )
  ) {
    return;
  }

  if (value.type === "polygon") {
    checkProperties(
      value,
      ["id", "type", "points"],
      ["label", "color", "opacity"],
      path,
      context
    );

    if (
      validateArray(
        value.points,
        `${path}.points`,
        context,
        LIMITS.maximumPolygonPoints,
        3
      )
    ) {
      value.points.forEach((point, index) => {
        validateGraphPoint(
          point,
          `${path}.points[${index}]`,
          context,
          xAxis,
          yAxis
        );
      });
    }

    return;
  }

  checkProperties(
    value,
    [
      "id",
      "type",
      "upperSeriesId",
      "xMinimum",
      "xMaximum",
    ],
    [
      "lowerSeriesId",
      "baseline",
      "label",
      "color",
      "opacity",
    ],
    path,
    context
  );

  validateRange(
    value.xMinimum,
    value.xMaximum,
    path,
    context
  );

  for (const axis of [xAxis, yAxis]) {
    if (
      typeof axis === "object" &&
      axis !== null &&
      (axis as DiagramRecord).scale ===
        "logarithmic"
    ) {
      addValidationIssue(
        context,
        "UNSUPPORTED_FEATURE",
        path,
        "Between-curve shading requires linear axes."
      );

      break;
    }
  }

  function checkCurve(
    id: unknown,
    property: string
  ): void {
    const referencePath =
      `${path}.${property}`;

    if (
      !validateIdentifier(
        id,
        referencePath,
        context
      )
    ) {
      return;
    }

    const series = seriesMap.get(id);

    if (!series) {
      addValidationIssue(
        context,
        "INVALID_REFERENCE",
        referencePath,
        "Referenced mathematical curve does not exist."
      );

      return;
    }

    if (
      (
        series.type !== "function" &&
        series.type !== "data"
      ) ||
      series.interpolation === "step"
    ) {
      addValidationIssue(
        context,
        "UNSUPPORTED_FEATURE",
        referencePath,
        "Shading requires a function or linear data curve."
      );
    }
  }

  checkCurve(
    value.upperSeriesId,
    "upperSeriesId"
  );

  if (value.lowerSeriesId !== undefined) {
    checkCurve(
      value.lowerSeriesId,
      "lowerSeriesId"
    );

    if (
      value.lowerSeriesId ===
      value.upperSeriesId
    ) {
      addValidationIssue(
        context,
        "INVALID_REFERENCE",
        path,
        "Upper and lower curves must be different."
      );
    }

    if (value.baseline !== undefined) {
      addValidationIssue(
        context,
        "INVALID_PROPERTY",
        `${path}.baseline`,
        "Specify a lower curve or a baseline, not both."
      );
    }
  }

  if (value.baseline !== undefined) {
    validateNumber(
      value.baseline,
      `${path}.baseline`,
      context
    );
  }
}

// ========================================
// MAIN MATHEMATICAL GRAPH VALIDATOR
// ========================================

export function validateMathematicalGraphDiagram(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const path = "$";

  if (!validateObject(input, path, context)) {
    return false;
  }

  checkProperties(
    input,
    [
      "version",
      "type",
      "kind",
      "title",
      "width",
      "height",
      "xAxis",
      "yAxis",
      "series",
      "markedPoints",
      "referenceLines",
      "regions",
      "annotations",
      "vectors",
    ],
    [
      "showLegend",
      "showOrigin",
      "equalAspectRatio",
    ],
    path,
    context
  );

  if (input.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      "$.version",
      "Unsupported mathematical graph version."
    );
  }

  validateEnum(
    input.type,
    ["mathematical-graph"],
    "$.type",
    context
  );

  validateEnum(
    input.kind,
    GRAPH_KINDS,
    "$.kind",
    context
  );

  validateString(
    input.title,
    "$.title",
    context,
    300
  );

  validateCanvasDimensions(
    input.width,
    input.height,
    path,
    context,
    GRAPH_LAYOUT.minimumWidth,
    GRAPH_LAYOUT.minimumHeight,
    GRAPH_LAYOUT.maximumWidth,
    GRAPH_LAYOUT.maximumHeight
  );

  validateAxis(input.xAxis, "$.xAxis", context);
  validateAxis(input.yAxis, "$.yAxis", context);

  for (const property of [
    "showLegend",
    "showOrigin",
    "equalAspectRatio",
  ]) {
    optionalBoolean(
      input[property],
      `$.${property}`,
      context
    );
  }

  const seriesMap =
    new Map<string, DiagramRecord>();

  let totalSamples = 0;
  let totalStatisticalPoints = 0;

  // ======================================
  // VALIDATE ALL GRAPH SERIES
  // ======================================

  if (
    validateArray(
      input.series,
      "$.series",
      context,
      LIMITS.maximumSeries
    )
  ) {
    collectUniqueIds(
      input.series,
      "$.series",
      context
    );

    input.series.forEach((series, index) => {
      const seriesPath = `$.series[${index}]`;

      const counts = validateSeries(
        series,
        seriesPath,
        context,
        input.xAxis,
        input.yAxis
      );

      totalSamples += counts.samples;
      totalStatisticalPoints +=
        counts.statisticalPoints;

      if (
        typeof series === "object" &&
        series !== null &&
        !Array.isArray(series)
      ) {
        const item = series as DiagramRecord;

        if (typeof item.id === "string") {
          seriesMap.set(item.id, item);
        }
      }
    });
  }

  // ======================================
  // VALIDATE MARKED POINTS
  // ======================================

  if (
    validateArray(
      input.markedPoints,
      "$.markedPoints",
      context,
      LIMITS.maximumMarkedPoints
    )
  ) {
    collectUniqueIds(
      input.markedPoints,
      "$.markedPoints",
      context
    );

    totalStatisticalPoints +=
      input.markedPoints.length;

    input.markedPoints.forEach((point, index) => {
      const pointPath =
        `$.markedPoints[${index}]`;

      validateGraphPoint(
        point,
        pointPath,
        context,
        input.xAxis,
        input.yAxis,
        [
          "id",
          "label",
          "color",
          "size",
          "showCoordinates",
          "marker",
          "labelPosition",
        ]
      );

      if (
        typeof point !== "object" ||
        point === null ||
        Array.isArray(point)
      ) {
        return;
      }

      const item = point as DiagramRecord;

      optionalText(
        item.label,
        `${pointPath}.label`,
        context
      );

      validateOptionalColor(
        item.color,
        `${pointPath}.color`,
        context
      );

      optionalNumber(
        item.size,
        `${pointPath}.size`,
        context,
        1,
        30
      );

      optionalBoolean(
        item.showCoordinates,
        `${pointPath}.showCoordinates`,
        context
      );

      optionalEnum(
        item.marker,
        ["filled", "open", "cross"],
        `${pointPath}.marker`,
        context
      );

      optionalEnum(
        item.labelPosition,
        ["above", "below", "left", "right"],
        `${pointPath}.labelPosition`,
        context
      );
    });
  }

  // ======================================
  // VALIDATE REFERENCE LINES
  // ======================================

  if (
    validateArray(
      input.referenceLines,
      "$.referenceLines",
      context,
      LIMITS.maximumReferenceLines
    )
  ) {
    collectUniqueIds(
      input.referenceLines,
      "$.referenceLines",
      context
    );

    input.referenceLines.forEach((line, index) => {
      const linePath =
        `$.referenceLines[${index}]`;

      if (
        !validateObject(line, linePath, context)
      ) {
        return;
      }

      checkProperties(
        line,
        ["id", "orientation", "value"],
        ["label", "color", "lineStyle"],
        linePath,
        context
      );

      validateEnum(
        line.orientation,
        ["horizontal", "vertical"],
        `${linePath}.orientation`,
        context
      );

      validateAxisCoordinate(
        line.value,
        line.orientation === "vertical"
          ? input.xAxis
          : input.yAxis,
        `${linePath}.value`,
        context
      );

      optionalText(
        line.label,
        `${linePath}.label`,
        context
      );

      validateOptionalColor(
        line.color,
        `${linePath}.color`,
        context
      );

      optionalEnum(
        line.lineStyle,
        LINE_STYLES,
        `${linePath}.lineStyle`,
        context
      );
    });
  }

  // ======================================
  // VALIDATE SHADED REGIONS
  // ======================================

  if (
    validateArray(
      input.regions,
      "$.regions",
      context,
      LIMITS.maximumRegions
    )
  ) {
    collectUniqueIds(
      input.regions,
      "$.regions",
      context
    );

    input.regions.forEach((region, index) => {
      validateRegion(
        region,
        `$.regions[${index}]`,
        context,
        seriesMap,
        input.xAxis,
        input.yAxis
      );
    });
  }

  // ======================================
  // VALIDATE ANNOTATIONS
  // ======================================

  if (
    validateArray(
      input.annotations,
      "$.annotations",
      context,
      LIMITS.maximumAnnotations
    )
  ) {
    collectUniqueIds(
      input.annotations,
      "$.annotations",
      context
    );

    input.annotations.forEach((annotation, index) => {
      const annotationPath =
        `$.annotations[${index}]`;

      if (
        !validateObject(
          annotation,
          annotationPath,
          context
        )
      ) {
        return;
      }

      checkProperties(
        annotation,
        ["id", "text", "x", "y"],
        ["color", "align", "target"],
        annotationPath,
        context
      );

      validateString(
        annotation.text,
        `${annotationPath}.text`,
        context,
        LIMITS.maximumLabelLength
      );

      validateAxisCoordinate(
        annotation.x,
        input.xAxis,
        `${annotationPath}.x`,
        context
      );

      validateAxisCoordinate(
        annotation.y,
        input.yAxis,
        `${annotationPath}.y`,
        context
      );

      validateOptionalColor(
        annotation.color,
        `${annotationPath}.color`,
        context
      );

      optionalEnum(
        annotation.align,
        ["start", "middle", "end"],
        `${annotationPath}.align`,
        context
      );

      if (annotation.target !== undefined) {
        validateGraphPoint(
          annotation.target,
          `${annotationPath}.target`,
          context,
          input.xAxis,
          input.yAxis
        );
      }
    });
  }

  // ======================================
  // VALIDATE VECTORS
  // ======================================

  if (
    validateArray(
      input.vectors,
      "$.vectors",
      context,
      LIMITS.maximumVectors
    )
  ) {
    collectUniqueIds(
      input.vectors,
      "$.vectors",
      context
    );

    input.vectors.forEach((vector, index) => {
      const vectorPath =
        `$.vectors[${index}]`;

      if (
        !validateObject(
          vector,
          vectorPath,
          context
        )
      ) {
        return;
      }

      checkProperties(
        vector,
        ["id", "start", "end"],
        ["label", "color", "lineStyle"],
        vectorPath,
        context
      );

      validateGraphPoint(
        vector.start,
        `${vectorPath}.start`,
        context,
        input.xAxis,
        input.yAxis
      );

      validateGraphPoint(
        vector.end,
        `${vectorPath}.end`,
        context,
        input.xAxis,
        input.yAxis
      );

      optionalText(
        vector.label,
        `${vectorPath}.label`,
        context
      );

      validateOptionalColor(
        vector.color,
        `${vectorPath}.color`,
        context
      );

      optionalEnum(
        vector.lineStyle,
        LINE_STYLES,
        `${vectorPath}.lineStyle`,
        context
      );
    });
  }

  // ======================================
  // TOTAL COMPLEXITY LIMITS
  // ======================================

  if (
    totalSamples >
    LIMITS.maximumTotalSamples
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.series",
      "Total graph sample count exceeds supported limits."
    );
  }

  if (
    totalStatisticalPoints >
    LIMITS.maximumTotalStatisticalPoints
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$",
      "Too many statistical or marked points."
    );
  }

  // ======================================
  // FINAL GEOMETRY VALIDATION
  // ======================================

  if (!hasValidationErrors(context)) {
    try {
      const diagram =
        input as unknown as MathematicalGraphDiagram;

      const layout =
        createMathematicalGraphLayout(diagram);

      createGraphXTicks(diagram, layout);
      createGraphYTicks(diagram, layout);
    } catch (error) {
      addValidationIssue(
        context,
        "INVALID_RANGE",
        "$",
        error instanceof Error
          ? error.message
          : "Unable to calculate graph geometry."
      );
    }
  }

  return !hasValidationErrors(context);
}
