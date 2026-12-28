
import {
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS as LIMITS,
} from "./academicDiagramValidationConfig";

import {
  addValidationIssue,
  validateObject,
  validateString,
  validateIdentifier,
  validateArray,
  validateEnum,
  validateCoordinate,
  validateNumber,
  validateCanvasDimensions,
  validateRequiredProperties,
  validateAllowedProperties,
} from "./academicDiagramValidationUtils";

import type {
  DiagramRecord,
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

import type {
  DiagramPoint,
} from "../types/academicDiagram";

export function createElectricalValidationHelpers(
  context: DiagramValidationContext,
  canvasWidth: number,
  canvasHeight: number
) {
  const ids = new Set<string>();

  function fields(
    object: DiagramRecord,
    required: string[],
    optional: string[],
    path: string
  ): void {
    validateRequiredProperties(
      object, required, path, context
    );

    validateAllowedProperties(
      object,
      [...required, ...optional],
      path,
      context
    );
  }

  function identifier(
    value: unknown,
    path: string
  ): boolean {
    if (!validateIdentifier(
      value, path, context
    )) {
      return false;
    }

    if (ids.has(value)) {
      addValidationIssue(
        context,
        "DUPLICATE_ID",
        path,
        `Duplicate electrical element ID: ${value}.`
      );

      return false;
    }

    ids.add(value);
    return true;
  }

  function label(
    value: unknown,
    path: string,
    optional = false
  ): void {
    if (optional && value === undefined) {
      return;
    }

    validateString(
      value,
      path,
      context,
      LIMITS.maximumLabelLength,
      optional
    );
  }

  function bounds(
    x: number,
    y: number,
    width: number,
    height: number,
    path: string
  ): void {
    if (
      x < 0 ||
      y < 0 ||
      x + width > canvasWidth ||
      y + height > canvasHeight
    ) {
      addValidationIssue(
        context,
        "OUTSIDE_CANVAS",
        path,
        "Electrical element extends outside the canvas.",
        "warning"
      );
    }
  }

  function position(
    object: DiagramRecord,
    path: string
  ): DiagramPoint | null {
    const x = object.x;
    const y = object.y;

    const validX = validateCoordinate(
      x, `${path}.x`, context
    );

    const validY = validateCoordinate(
      y, `${path}.y`, context
    );

    if (!validX || !validY) {
      return null;
    }

    bounds(x, y, 0, 0, path);

    return { x, y };
  }

  function rectangle(
    object: DiagramRecord,
    path: string
  ): void {
    const point = position(object, path);

    const width = object.width;
    const height = object.height;

    const validWidth = validateNumber(
      width,
      `${path}.width`,
      context,
      1,
      LIMITS.maximumCanvasWidth
    );

    const validHeight = validateNumber(
      height,
      `${path}.height`,
      context,
      1,
      LIMITS.maximumCanvasHeight
    );

    if (
      point &&
      validWidth &&
      validHeight
    ) {
      bounds(
        point.x,
        point.y,
        width,
        height,
        path
      );
    }
  }

  function visitArray(
    value: unknown,
    path: string,
    maximum: number,
    minimum: number,
    visitor: (
      object: DiagramRecord,
      itemPath: string
    ) => void
  ): void {
    if (!validateArray(
      value,
      path,
      context,
      maximum,
      minimum
    )) {
      return;
    }

    value.forEach((item, index) => {
      const itemPath = `${path}[${index}]`;

      if (validateObject(
        item, itemPath, context
      )) {
        visitor(item, itemPath);
      }
    });
  }

  function wirePoints(
    value: unknown,
    path: string,
    minimum = 0
  ): DiagramPoint[] {
    const points: DiagramPoint[] = [];

    visitArray(
      value,
      path,
      100,
      minimum,
      (point, pointPath) => {
        fields(
          point,
          ["x", "y"],
          [],
          pointPath
        );

        const resolved = position(
          point, pointPath
        );

        if (resolved) {
          points.push(resolved);
        }
      }
    );

    return points;
  }

  function validateWireGeometry(
    points: DiagramPoint[],
    path: string
  ): void {
    const distinct = new Set(
      points.map(
        (point) => `${point.x},${point.y}`
      )
    );

    if (distinct.size < 2) {
      addValidationIssue(
        context,
        "INVALID_CONNECTION",
        path,
        "Wire requires at least two distinct points."
      );
    }
  }

  function terminals(
    value: unknown,
    allowedTypes: readonly string[]
  ): void {
    visitArray(
      value,
      "$.terminals",
      100,
      0,
      (terminal, path) => {
        fields(
          terminal,
          ["id", "label", "x", "y", "type"],
          [],
          path
        );

        identifier(
          terminal.id, `${path}.id`
        );

        label(
          terminal.label, `${path}.label`
        );

        position(terminal, path);

        validateEnum(
          terminal.type,
          allowedTypes,
          `${path}.type`,
          context
        );
      }
    );
  }

  function junctions(value: unknown): void {
    visitArray(
      value,
      "$.junctions",
      250,
      0,
      (junction, path) => {
        fields(
          junction,
          ["id", "x", "y"],
          [],
          path
        );

        identifier(
          junction.id, `${path}.id`
        );

        position(junction, path);
      }
    );
  }

  function annotations(value: unknown): void {
    visitArray(
      value,
      "$.annotations",
      100,
      0,
      (annotation, path) => {
        fields(
          annotation,
          ["id", "text", "x", "y"],
          ["align"],
          path
        );

        identifier(
          annotation.id, `${path}.id`
        );

        label(
          annotation.text, `${path}.text`
        );

        position(annotation, path);

        if (annotation.align !== undefined) {
          validateEnum(
            annotation.align,
            ["start", "middle", "end"],
            `${path}.align`,
            context
          );
        }
      }
    );
  }

  return {
    fields,
    identifier,
    label,
    bounds,
    position,
    rectangle,
    visitArray,
    wirePoints,
    validateWireGeometry,
    terminals,
    junctions,
    annotations,
  };
}

// ========================================
// COMMON ELECTRICAL ROOT VALIDATION
// ========================================

export function validateElectricalDiagramRoot(
  input: unknown,
  type: "logic" | "circuit",
  collectionFields: string[],
  context: DiagramValidationContext,
  maximumCanvasSize: number
): DiagramRecord | null {
  if (!validateObject(input, "$", context)) {
    return null;
  }

  const rootFields = [
    "version",
    "type",
    "title",
    "width",
    "height",
    ...collectionFields,
  ];

  validateRequiredProperties(
    input, rootFields, "$", context
  );

  validateAllowedProperties(
    input, rootFields, "$", context
  );

  if (input.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      "$.version",
      "Diagram version must be 1."
    );
  }

  validateEnum(
    input.type,
    [type],
    "$.type",
    context
  );

  validateString(
    input.title,
    "$.title",
    context,
    LIMITS.maximumTitleLength
  );

  if (!validateCanvasDimensions(
    input.width,
    input.height,
    "$",
    context,
    100,
    100,
    maximumCanvasSize,
    maximumCanvasSize
  )) {
    return null;
  }

  return input;
}
