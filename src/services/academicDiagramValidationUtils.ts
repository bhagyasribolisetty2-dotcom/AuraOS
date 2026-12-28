
import type {
  DiagramValidationCode,
  DiagramValidationIssue,
  DiagramValidationSeverity,
  DiagramValidationOptions,
  DiagramValidationStatistics,
} from "../types/academicDiagramValidation";

import {
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS as LIMITS,
  isUnsafeDiagramProperty,
  isSupportedDiagramColor,
} from "./academicDiagramValidationConfig";

// ========================================
// COMMON VALIDATION TYPES
// ========================================

export type DiagramRecord = Record<string, unknown>;

export interface DiagramValidationContext {
  issues: DiagramValidationIssue[];

  statistics: DiagramValidationStatistics;

  maximumIssues: number;

  strict: boolean;

  startedAt: number;
}

// ========================================
// CREATE VALIDATION CONTEXT
// ========================================

export function createValidationContext(
  options: DiagramValidationOptions = {}
): DiagramValidationContext {
  const requestedMaximum = options.maximumIssues;

  const maximumIssues =
    typeof requestedMaximum === "number" &&
    Number.isFinite(requestedMaximum)
      ? Math.max(
          1,
          Math.min(
            LIMITS.maximumIssues,
            Math.floor(requestedMaximum)
          )
        )
      : LIMITS.maximumIssues;

  return {
    issues: [],

    maximumIssues,

    strict: options.strict === true,

    startedAt: performance.now(),

    statistics: {
      totalIssues: 0,
      errorCount: 0,
      warningCount: 0,
      inspectedObjects: 0,
      inspectedArrays: 0,
      inspectedValues: 0,
      maximumDepthReached: 0,
      validationDurationMs: 0,
      truncated: false,
    },
  };
}

// ========================================
// RECORD VALIDATION ISSUE
// ========================================

export function addValidationIssue(
  context: DiagramValidationContext,
  code: DiagramValidationCode,
  path: string,
  message: string,
  severity: DiagramValidationSeverity = "error"
): void {
  const effectiveSeverity =
    context.strict && severity === "warning"
      ? "error"
      : severity;

  context.statistics.totalIssues++;

  if (effectiveSeverity === "error") {
    context.statistics.errorCount++;
  } else {
    context.statistics.warningCount++;
  }

  if (context.issues.length >= context.maximumIssues) {
    context.statistics.truncated = true;
    return;
  }

  context.issues.push({
    code,
    severity: effectiveSeverity,
    path,
    message,
  });
}

// ========================================
// VALIDATION STATUS
// ========================================

export function hasValidationErrors(
  context: DiagramValidationContext
): boolean {
  return context.statistics.errorCount > 0;
}

export function finalizeValidationStatistics(
  context: DiagramValidationContext
): DiagramValidationStatistics {
  context.statistics.validationDurationMs =
    Math.max(
      0,
      performance.now() - context.startedAt
    );

  return { ...context.statistics };
}

// ========================================
// SAFE PLAIN OBJECT CHECK
// ========================================

export function isDiagramRecord(
  value: unknown
): value is DiagramRecord {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

// ========================================
// SAFE PROPERTY PATH
// ========================================

export function createPropertyPath(
  parent: string,
  property: string | number
): string {
  if (typeof property === "number") {
    return `${parent}[${property}]`;
  }

  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(property)) {
    return `${parent}.${property}`;
  }

  return `${parent}[${JSON.stringify(property)}]`;
}

// ========================================
// JSON PARSING WITH SIZE LIMIT
// ========================================

export function parseDiagramJSON(
  source: string,
  context: DiagramValidationContext
): unknown {
  if (
    typeof source !== "string" ||
    source.trim().length === 0
  ) {
    addValidationIssue(
      context,
      "INVALID_JSON",
      "$",
      "Diagram JSON must not be empty."
    );

    return null;
  }

  if (
    source.length > LIMITS.maximumJsonBytes ||
    new TextEncoder().encode(source).length >
      LIMITS.maximumJsonBytes
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$",
      "Diagram JSON exceeds the permitted size."
    );

    return null;
  }

  try {
    const parsed: unknown = JSON.parse(source);

    return parsed;
  } catch {
    addValidationIssue(
      context,
      "INVALID_JSON",
      "$",
      "Diagram contains invalid JSON syntax."
    );

    return null;
  }
}

// ========================================
// UNIVERSAL STRUCTURAL INSPECTION
// ========================================

export function inspectDiagramStructure(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const visited = new WeakSet<object>();

  let stopped = false;

  function fail(
    path: string,
    message: string
  ): void {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      path,
      message
    );

    stopped = true;
  }

  function inspect(
    value: unknown,
    path: string,
    depth: number
  ): void {
    if (stopped) return;

    const stats = context.statistics;

    stats.inspectedValues++;

    stats.maximumDepthReached = Math.max(
      stats.maximumDepthReached,
      depth
    );

    if (
      stats.inspectedValues > LIMITS.maximumValues
    ) {
      fail(path, "Maximum value count exceeded.");
      return;
    }

    if (depth > LIMITS.maximumDepth) {
      fail(path, "Maximum nesting depth exceeded.");
      return;
    }

    if (value === null) return;

    if (typeof value === "string") {
      if (
        value.length > LIMITS.maximumStringLength
      ) {
        fail(path, "String exceeds permitted length.");
      }

      return;
    }

    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        addValidationIssue(
          context,
          "INVALID_NUMBER",
          path,
          "Number must be finite."
        );
      }

      return;
    }

    if (typeof value === "boolean") return;

    if (typeof value !== "object") {
      addValidationIssue(
        context,
        "INVALID_PROPERTY",
        path,
        "Value is not supported by JSON."
      );

      return;
    }

    if (visited.has(value)) {
      addValidationIssue(
        context,
        "INVALID_OBJECT",
        path,
        "Circular or shared object references are not allowed."
      );

      return;
    }

    visited.add(value);

    // ====================================
    // ARRAY INSPECTION
    // ====================================

    if (Array.isArray(value)) {
      stats.inspectedArrays++;

      if (
        stats.inspectedArrays > LIMITS.maximumArrays
      ) {
        fail(path, "Maximum array count exceeded.");
        return;
      }

      if (
        value.length > LIMITS.maximumArrayLength
      ) {
        fail(path, "Array exceeds permitted length.");
        return;
      }

      for (
        let index = 0;
        index < value.length && !stopped;
        index++
      ) {
        const descriptor =
          Object.getOwnPropertyDescriptor(
            value,
            String(index)
          );

        const itemPath = createPropertyPath(
          path,
          index
        );

        if (
          !descriptor ||
          !("value" in descriptor)
        ) {
          addValidationIssue(
            context,
            "INVALID_ARRAY",
            itemPath,
            "Array contains a missing or accessor item."
          );

          continue;
        }

        inspect(
          descriptor.value,
          itemPath,
          depth + 1
        );
      }

      for (const key of Reflect.ownKeys(value)) {
        if (key === "length") continue;

        if (
          typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= value.length
        ) {
          addValidationIssue(
            context,
            "UNSAFE_PROPERTY",
            path,
            "Unexpected array property."
          );
        }
      }

      return;
    }

    // ====================================
    // OBJECT INSPECTION
    // ====================================

    if (!isDiagramRecord(value)) {
      addValidationIssue(
        context,
        "INVALID_OBJECT",
        path,
        "Only plain JSON objects are allowed."
      );

      return;
    }

    stats.inspectedObjects++;

    if (
      stats.inspectedObjects > LIMITS.maximumObjects
    ) {
      fail(path, "Maximum object count exceeded.");
      return;
    }

    const keys = Reflect.ownKeys(value);

    if (
      keys.length > LIMITS.maximumObjectProperties
    ) {
      fail(path, "Object has too many properties.");
      return;
    }

    for (const key of keys) {
      if (stopped) break;

      if (typeof key !== "string") {
        addValidationIssue(
          context,
          "UNSAFE_PROPERTY",
          path,
          "Symbol properties are not allowed."
        );

        continue;
      }

      if (
        key.length > LIMITS.maximumIdentifierLength
      ) {
        fail(path, "Property name is too long.");
        return;
      }

      const propertyPath =
        createPropertyPath(path, key);

      if (isUnsafeDiagramProperty(key)) {
        addValidationIssue(
          context,
          "UNSAFE_PROPERTY",
          propertyPath,
          "Unsafe object property is not allowed."
        );

        continue;
      }

      const descriptor =
        Object.getOwnPropertyDescriptor(value, key);

      if (
        !descriptor ||
        !("value" in descriptor) ||
        !descriptor.enumerable
      ) {
        addValidationIssue(
          context,
          "UNSAFE_PROPERTY",
          propertyPath,
          "Only enumerable data properties are allowed."
        );

        continue;
      }

      inspect(
        descriptor.value,
        propertyPath,
        depth + 1
      );
    }
  }

  try {
    inspect(input, "$", 0);
  } catch {
    addValidationIssue(
      context,
      "INTERNAL_VALIDATION_ERROR",
      "$",
      "Diagram structure could not be inspected."
    );
  }

  return !hasValidationErrors(context);
}

// ========================================
// REQUIRED OBJECT VALIDATION
// ========================================

export function validateObject(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): value is DiagramRecord {
  if (!isDiagramRecord(value)) {
    addValidationIssue(
      context,
      "INVALID_OBJECT",
      path,
      "Expected a plain object."
    );

    return false;
  }

  return true;
}

// ========================================
// STRING VALIDATION
// ========================================

export function validateString(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  maximumLength = LIMITS.maximumStringLength,
  allowEmpty = false
): value is string {
  if (
    typeof value !== "string" ||
    (!allowEmpty && value.trim().length === 0) ||
    value.length > maximumLength
  ) {
    addValidationIssue(
      context,
      "INVALID_STRING",
      path,
      "Expected a valid string within the permitted length."
    );

    return false;
  }

  return true;
}

// ========================================
// IDENTIFIER VALIDATION
// ========================================

export function validateIdentifier(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): value is string {
  if (
    !validateString(
      value,
      path,
      context,
      LIMITS.maximumIdentifierLength
    )
  ) {
    return false;
  }

  if (
    value !== value.trim() ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    addValidationIssue(
      context,
      "INVALID_STRING",
      path,
      "Identifier contains invalid whitespace or control characters."
    );

    return false;
  }

  return true;
}

// ========================================
// NUMBER VALIDATION
// ========================================

export function validateNumber(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  minimum = -Infinity,
  maximum = Infinity,
  integerOnly = false
): value is number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum ||
    (integerOnly && !Number.isInteger(value))
  ) {
    addValidationIssue(
      context,
      "INVALID_NUMBER",
      path,
      "Expected a finite number within the permitted range."
    );

    return false;
  }

  return true;
}

// ========================================
// BOOLEAN VALIDATION
// ========================================

export function validateBoolean(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): value is boolean {
  if (typeof value !== "boolean") {
    addValidationIssue(
      context,
      "INVALID_BOOLEAN",
      path,
      "Expected a boolean value."
    );

    return false;
  }

  return true;
}

// ========================================
// ARRAY VALIDATION
// ========================================

export function validateArray(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  maximumLength = LIMITS.maximumArrayLength,
  minimumLength = 0
): value is unknown[] {
  if (
    !Array.isArray(value) ||
    value.length > maximumLength ||
    value.length < minimumLength
  ) {
    addValidationIssue(
      context,
      "INVALID_ARRAY",
      path,
      "Array is missing or has an invalid length."
    );

    return false;
  }

  return true;
}

// ========================================
// ENUM VALIDATION
// ========================================

export function validateEnum<T extends string>(
  value: unknown,
  allowedValues: readonly T[],
  path: string,
  context: DiagramValidationContext
): value is T {
  if (
    typeof value !== "string" ||
    !allowedValues.some(
      (allowed) => allowed === value
    )
  ) {
    addValidationIssue(
      context,
      "INVALID_ENUM",
      path,
      `Expected one of: ${allowedValues.join(", ")}.`
    );

    return false;
  }

  return true;
}

// ========================================
// COLOR VALIDATION
// ========================================

export function validateOptionalColor(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): boolean {
  if (value === undefined) return true;

  if (!isSupportedDiagramColor(value)) {
    addValidationIssue(
      context,
      "INVALID_ENUM",
      path,
      "Unsupported diagram color."
    );

    return false;
  }

  return true;
}

// ========================================
// COORDINATE VALIDATION
// ========================================

export function validateCoordinate(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): value is number {
  return validateNumber(
    value,
    path,
    context,
    -LIMITS.maximumAbsoluteCoordinate,
    LIMITS.maximumAbsoluteCoordinate
  );
}

// ========================================
// POINT VALIDATION
// ========================================

export function validatePoint(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): boolean {
  if (!validateObject(value, path, context)) {
    return false;
  }

  const validX = validateCoordinate(
    value.x,
    `${path}.x`,
    context
  );

  const validY = validateCoordinate(
    value.y,
    `${path}.y`,
    context
  );

  return validX && validY;
}

// ========================================
// CANVAS DIMENSION VALIDATION
// ========================================

export function validateCanvasDimensions(
  width: unknown,
  height: unknown,
  path: string,
  context: DiagramValidationContext,
  minimumWidth = 100,
  minimumHeight = 100,
  maximumWidth = LIMITS.maximumCanvasWidth,
  maximumHeight = LIMITS.maximumCanvasHeight
): boolean {
  const validWidth = validateNumber(
    width,
    `${path}.width`,
    context,
    minimumWidth,
    maximumWidth
  );

  const validHeight = validateNumber(
    height,
    `${path}.height`,
    context,
    minimumHeight,
    maximumHeight
  );

  return validWidth && validHeight;
}

// ========================================
// DUPLICATE IDENTIFIER DETECTION
// ========================================

export function collectUniqueIds(
  items: unknown[],
  path: string,
  context: DiagramValidationContext
): Set<string> {
  const ids = new Set<string>();

  items.forEach((item, index) => {
    const itemPath = `${path}[${index}]`;

    if (
      !validateObject(item, itemPath, context)
    ) {
      return;
    }

    if (
      !validateIdentifier(
        item.id,
        `${itemPath}.id`,
        context
      )
    ) {
      return;
    }

    if (ids.has(item.id)) {
      addValidationIssue(
        context,
        "DUPLICATE_ID",
        `${itemPath}.id`,
        `Duplicate identifier: ${item.id}.`
      );

      return;
    }

    ids.add(item.id);
  });

  return ids;
}

// ========================================
// REFERENCE VALIDATION
// ========================================

export function validateReference(
  value: unknown,
  validIds: ReadonlySet<string>,
  path: string,
  context: DiagramValidationContext
): boolean {
  if (
    !validateIdentifier(value, path, context)
  ) {
    return false;
  }

  if (!validIds.has(value)) {
    addValidationIssue(
      context,
      "INVALID_REFERENCE",
      path,
      `Referenced identifier does not exist: ${value}.`
    );

    return false;
  }

  return true;
}

// ========================================
// REQUIRED PROPERTY VALIDATION
// ========================================

export function validateRequiredProperties(
  object: DiagramRecord,
  properties: readonly string[],
  path: string,
  context: DiagramValidationContext
): boolean {
  let valid = true;

  for (const property of properties) {
    if (
      !Object.prototype.hasOwnProperty.call(
        object,
        property
      )
    ) {
      addValidationIssue(
        context,
        "MISSING_PROPERTY",
        createPropertyPath(path, property),
        "Required property is missing."
      );

      valid = false;
    }
  }

  return valid;
}

// ========================================
// ALLOWED PROPERTY VALIDATION
// ========================================

export function validateAllowedProperties(
  object: DiagramRecord,
  allowedProperties: readonly string[],
  path: string,
  context: DiagramValidationContext
): boolean {
  const allowed = new Set(allowedProperties);

  let valid = true;

  for (const property of Object.keys(object)) {
    if (!allowed.has(property)) {
      addValidationIssue(
        context,
        "INVALID_PROPERTY",
        createPropertyPath(path, property),
        "Property is not supported by this diagram structure."
      );

      valid = false;
    }
  }

  return valid;
}
