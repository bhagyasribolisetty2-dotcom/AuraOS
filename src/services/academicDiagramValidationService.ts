
import type {
  AcademicDiagram,
  AcademicDiagramType,
} from "../types/academicDiagram";

import type {
  AcademicDiagramValidationResult,
  DiagramValidationOptions,
} from "../types/academicDiagramValidation";

import {
  ACADEMIC_DIAGRAM_VERSION,
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS,
  isSupportedAcademicDiagramType,
} from "./academicDiagramValidationConfig";

import {
  type DiagramValidationContext,
  createValidationContext,
  addValidationIssue,
  hasValidationErrors,
  finalizeValidationStatistics,
  isDiagramRecord,
  parseDiagramJSON,
  inspectDiagramStructure,
} from "./academicDiagramValidationUtils";

// ========================================
// INDIVIDUAL DIAGRAM VALIDATORS
// ========================================

import {
  validateArchitectureDiagram,
} from "./architectureDiagramValidationService";

import {
  validateTimingDiagram,
} from "./timingDiagramValidationService";

import {
  validateLogicDiagram,
} from "./logicDiagramValidationService";

import {
  validateCircuitDiagram,
} from "./circuitDiagramValidationService";

import {
  validateDataStructureDiagram,
} from "./dataStructureDiagramValidationService";

import {
  validateWaveformDiagram,
} from "./waveformDiagramValidationService";

import {
  validateMathematicalGraphDiagram,
} from "./mathematicalGraphDiagramValidationService";

// ========================================
// VALIDATOR FUNCTION TYPE
// ========================================

type AcademicDiagramValidator = (
  input: unknown,
  context: DiagramValidationContext
) => boolean;

// ========================================
// DIAGRAM VALIDATOR REGISTRY
// ========================================

const DIAGRAM_VALIDATORS: Readonly<
  Record<
    AcademicDiagramType,
    AcademicDiagramValidator
  >
> = Object.freeze({
  architecture:
    validateArchitectureDiagram,

  timing:
    validateTimingDiagram,

  logic:
    validateLogicDiagram,

  circuit:
    validateCircuitDiagram,

  "data-structure":
    validateDataStructureDiagram,

  waveform:
    validateWaveformDiagram,

  "mathematical-graph":
    validateMathematicalGraphDiagram,
});

// ========================================
// CREATE INVALID VALIDATION RESULT
// ========================================

function createInvalidResult(
  context: DiagramValidationContext,
  diagramType: AcademicDiagramType | null
): AcademicDiagramValidationResult {
  finalizeValidationStatistics(context);

  return {
    valid: false,

    diagramType,

    diagram: null,

    issues: [...context.issues],

    statistics: {
      ...context.statistics,
    },
  };
}

// ========================================
// CREATE VALID VALIDATION RESULT
// ========================================

function createValidResult(
  diagram: AcademicDiagram,
  diagramType: AcademicDiagramType,
  context: DiagramValidationContext
): AcademicDiagramValidationResult {
  finalizeValidationStatistics(context);

  return {
    valid: true,

    diagramType,

    diagram,

    issues: [...context.issues],

    statistics: {
      ...context.statistics,
    },
  };
}

// ========================================
// CHECK JSON SIZE
// ========================================

function validateJsonSize(
  source: string,
  context: DiagramValidationContext
): boolean {
  const maximumBytes =
    ACADEMIC_DIAGRAM_VALIDATION_LIMITS
      .maximumJsonBytes;

  // Fast preliminary length check.

  if (source.length > maximumBytes) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$",
      `Diagram JSON exceeds ${maximumBytes} bytes.`
    );

    return false;
  }

  // Check actual UTF-8 byte length.

  const byteLength =
    new TextEncoder().encode(source).byteLength;

  if (byteLength > maximumBytes) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$",
      `Diagram JSON exceeds ${maximumBytes} bytes.`
    );

    return false;
  }

  return true;
}

// ========================================
// UNIFIED ACADEMIC DIAGRAM VALIDATION
// ========================================

export function validateAcademicDiagram(
  input: unknown,
  options: DiagramValidationOptions = {}
): AcademicDiagramValidationResult {
  const context =
    createValidationContext(options);

  let diagramType:
    AcademicDiagramType | null = null;

  try {
    let candidate: unknown;

    // ====================================
    // STEP 1: PARSE JSON INPUT
    // ====================================

    if (typeof input === "string") {
      if (!validateJsonSize(input, context)) {
        return createInvalidResult(
          context,
          diagramType
        );
      }

      candidate = parseDiagramJSON(
        input,
        context
      );

      if (hasValidationErrors(context)) {
        return createInvalidResult(
          context,
          diagramType
        );
      }
    } else {
      candidate = input;
    }

    // ====================================
    // STEP 2: UNIVERSAL STRUCTURAL CHECK
    // ====================================

    const structureValid =
      inspectDiagramStructure(
        candidate,
        context
      );

    if (
      !structureValid ||
      hasValidationErrors(context)
    ) {
      if (!hasValidationErrors(context)) {
        addValidationIssue(
          context,
          "INVALID_OBJECT",
          "$",
          "Diagram structural inspection failed."
        );
      }

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 3: VALIDATE ROOT OBJECT
    // ====================================

    if (!isDiagramRecord(candidate)) {
      addValidationIssue(
        context,
        "INVALID_OBJECT",
        "$",
        "An academic diagram must be a JSON object."
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 4: CHECK OBJECT INPUT SIZE
    // ====================================

    // Object inputs must obey the same
    // size limit as JSON string inputs.

    if (typeof input !== "string") {
      const serialized =
        JSON.stringify(candidate);

      if (
        typeof serialized !== "string" ||
        !validateJsonSize(
          serialized,
          context
        )
      ) {
        if (!hasValidationErrors(context)) {
          addValidationIssue(
            context,
            "INVALID_OBJECT",
            "$",
            "Diagram cannot be serialized as JSON."
          );
        }

        return createInvalidResult(
          context,
          diagramType
        );
      }

      // Use a detached JSON-compatible copy
      // rather than the original input object.

      candidate = JSON.parse(serialized);
    }

    // Confirm the normalized root object.

    if (!isDiagramRecord(candidate)) {
      addValidationIssue(
        context,
        "INVALID_OBJECT",
        "$",
        "Invalid normalized diagram object."
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 5: IDENTIFY DIAGRAM TYPE
    // ====================================

    if (
      !isSupportedAcademicDiagramType(
        candidate.type
      )
    ) {
      addValidationIssue(
        context,
        "UNSUPPORTED_TYPE",
        "$.type",
        "Unsupported or missing academic diagram type."
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    diagramType = candidate.type;

    // ====================================
    // STEP 6: CHECK DIAGRAM VERSION
    // ====================================

    if (
      candidate.version !==
      ACADEMIC_DIAGRAM_VERSION
    ) {
      addValidationIssue(
        context,
        "INVALID_VERSION",
        "$.version",
        `Only academic diagram version ${ACADEMIC_DIAGRAM_VERSION} is supported.`
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 7: CHECK EXPECTED DIAGRAM TYPE
    // ====================================

    if (
      options.expectedType !== undefined &&
      options.expectedType !== diagramType
    ) {
      addValidationIssue(
        context,
        "UNSUPPORTED_TYPE",
        "$.type",
        `Expected "${options.expectedType}" but received "${diagramType}".`
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 8: SELECT INDIVIDUAL VALIDATOR
    // ====================================

    const validator =
      DIAGRAM_VALIDATORS[diagramType];

    if (typeof validator !== "function") {
      addValidationIssue(
        context,
        "UNSUPPORTED_TYPE",
        "$.type",
        "No validator is registered for this diagram type."
      );

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 9: FAMILY-SPECIFIC VALIDATION
    // ====================================

    const familyValid = validator(
      candidate,
      context
    );

    if (
      !familyValid ||
      hasValidationErrors(context)
    ) {
      if (!hasValidationErrors(context)) {
        addValidationIssue(
          context,
          "INVALID_PROPERTY",
          "$",
          "Diagram-specific validation failed."
        );
      }

      return createInvalidResult(
        context,
        diagramType
      );
    }

    // ====================================
    // STEP 10: RETURN VALIDATED DIAGRAM
    // ====================================

    return createValidResult(
      candidate as unknown as AcademicDiagram,
      diagramType,
      context
    );
  } catch (error) {
    // Unexpected validation errors must
    // not crash the AI answer interface.

    addValidationIssue(
      context,
      "INTERNAL_VALIDATION_ERROR",
      "$",
      error instanceof Error
        ? error.message.slice(0, 500)
        : "Unexpected diagram validation error."
    );

    return createInvalidResult(
      context,
      diagramType
    );
  }
}

// ========================================
// VALIDATE JSON STRING
// ========================================

export function validateAcademicDiagramJSON(
  source: string,
  options: DiagramValidationOptions = {}
): AcademicDiagramValidationResult {
  return validateAcademicDiagram(
    source,
    options
  );
}

// ========================================
// VALIDATE EXISTING DIAGRAM OBJECT
// ========================================

export function validateAcademicDiagramObject(
  diagram: unknown,
  options: DiagramValidationOptions = {}
): AcademicDiagramValidationResult {
  if (
    diagram === null ||
    typeof diagram !== "object" ||
    Array.isArray(diagram)
  ) {
    const context =
      createValidationContext(options);

    addValidationIssue(
      context,
      "INVALID_OBJECT",
      "$",
      "Expected an academic diagram object."
    );

    return createInvalidResult(
      context,
      null
    );
  }

  return validateAcademicDiagram(
    diagram,
    options
  );
}

// ========================================
// CHECK DIAGRAM VALIDITY
// ========================================

export function isValidAcademicDiagram(
  input: unknown,
  options: DiagramValidationOptions = {}
): boolean {
  return validateAcademicDiagram(
    input,
    options
  ).valid;
}

// ========================================
// GET REGISTERED DIAGRAM TYPES
// ========================================

export function getRegisteredAcademicDiagramTypes():
  AcademicDiagramType[] {
  return Object.keys(
    DIAGRAM_VALIDATORS
  ) as AcademicDiagramType[];
}

// ========================================
// FORMAT VALIDATION SUMMARY
// ========================================

export function formatAcademicDiagramValidationSummary(
  result: AcademicDiagramValidationResult
): string {
  const {
    errorCount,
    warningCount,
    validationDurationMs,
    truncated,
  } = result.statistics;

  const type =
    result.diagramType ?? "unknown";

  const status =
    result.valid ? "Valid" : "Invalid";

  const duration =
    validationDurationMs.toFixed(2);

  return (
    `${status} ${type} diagram. ` +
    `Errors: ${errorCount}. ` +
    `Warnings: ${warningCount}. ` +
    `Validation time: ${duration} ms.` +
    (
      truncated
        ? " Additional issues were omitted."
        : ""
    )
  );
}
