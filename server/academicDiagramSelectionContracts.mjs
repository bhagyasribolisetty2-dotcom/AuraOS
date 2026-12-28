
/**
 * AuraOS Universal Academic Diagram Engine
 *
 * Intelligent diagram selection contracts.
 *
 * These contracts describe available representations
 * without hardcoding individual academic questions.
 */

// ========================================
// CONTRACT VERSION
// ========================================

export const DIAGRAM_SELECTION_VERSION = 1;

// ========================================
// STRUCTURED DIAGRAM FAMILIES
// ========================================

export const STRUCTURED_DIAGRAM_TYPES =
  Object.freeze([
    "architecture",
    "timing",
    "logic",
    "circuit",
    "data-structure",
    "waveform",
    "mathematical-graph",
  ]);

// ========================================
// ALL SUPPORTED REPRESENTATIONS
// ========================================

export const SUPPORTED_DIAGRAM_REPRESENTATIONS =
  Object.freeze([
    ...STRUCTURED_DIAGRAM_TYPES,
    "mermaid",
    "drawing-instructions",
  ]);

// ========================================
// DIAGRAM REQUIREMENT LEVELS
// ========================================

export const DIAGRAM_REQUIREMENT_LEVELS =
  Object.freeze([
    "required",
    "recommended",
    "optional",
    "not-needed",
  ]);

// ========================================
// DIAGRAM PRIORITIES
// ========================================

export const DIAGRAM_PRIORITIES =
  Object.freeze([
    "essential",
    "supporting",
    "optional",
  ]);

// ========================================
// DIAGRAM COMPLEXITY
// ========================================

export const DIAGRAM_COMPLEXITY_LEVELS =
  Object.freeze([
    "simple",
    "moderate",
    "detailed",
  ]);

// ========================================
// MERMAID REPRESENTATIONS
// ========================================

export const SUPPORTED_MERMAID_TYPES =
  Object.freeze([
    "flowchart",
    "sequence",
    "state",
    "entity-relationship",
  ]);

// ========================================
// SELECTION SAFETY LIMITS
// ========================================

export const DIAGRAM_SELECTION_LIMITS =
  Object.freeze({
    maximumDiagrams: 4,

    maximumQuestionLength: 12000,

    maximumSubjectLength: 200,

    maximumModuleLength: 500,

    maximumTopicLength: 500,

    maximumConceptLength: 500,

    maximumTitleLength: 300,

    maximumPurposeLength: 1000,

    maximumIdentifierLength: 100,

    maximumReasonLength: 1000,

    maximumClassificationBytes: 24000,
  });

// ========================================
// DIAGRAM REPRESENTATION CHECKS
// ========================================

export function isStructuredDiagramType(value) {
  return (
    typeof value === "string" &&
    STRUCTURED_DIAGRAM_TYPES.includes(value)
  );
}

export function isSupportedDiagramRepresentation(
  value
) {
  return (
    typeof value === "string" &&
    SUPPORTED_DIAGRAM_REPRESENTATIONS.includes(
      value
    )
  );
}

export function isDiagramRequirementLevel(value) {
  return (
    typeof value === "string" &&
    DIAGRAM_REQUIREMENT_LEVELS.includes(value)
  );
}

export function isDiagramPriority(value) {
  return (
    typeof value === "string" &&
    DIAGRAM_PRIORITIES.includes(value)
  );
}

export function isDiagramComplexity(value) {
  return (
    typeof value === "string" &&
    DIAGRAM_COMPLEXITY_LEVELS.includes(value)
  );
}

export function isSupportedMermaidType(value) {
  return (
    typeof value === "string" &&
    SUPPORTED_MERMAID_TYPES.includes(value)
  );
}

// ========================================
// MARKS VALIDATION
// ========================================

export function isValidDiagramSelectionMarks(
  marks
) {
  return (
    marks === null ||
    (
      typeof marks === "number" &&
      Number.isFinite(marks) &&
      marks > 0 &&
      marks <= 100
    )
  );
}

// ========================================
// RECOMMENDED DIAGRAM BUDGET
// ========================================

export function getRecommendedDiagramBudget(
  marks
) {
  if (!isValidDiagramSelectionMarks(marks)) {
    throw new Error(
      "Invalid marks for diagram selection."
    );
  }

  if (marks === null) {
    return 2;
  }

  if (marks <= 2) {
    return 1;
  }

  if (marks <= 5) {
    return 2;
  }

  if (marks <= 10) {
    return 3;
  }

  return 4;
}

// ========================================
// RECOMMENDED COMPLEXITY
// ========================================

export function getRecommendedDiagramComplexity(
  marks
) {
  if (!isValidDiagramSelectionMarks(marks)) {
    throw new Error(
      "Invalid marks for diagram selection."
    );
  }

  if (marks === null) {
    return "moderate";
  }

  if (marks <= 2) {
    return "simple";
  }

  if (marks <= 5) {
    return "moderate";
  }

  return "detailed";
}

// ========================================
// CREATE NO-DIAGRAM PLAN
// ========================================

export function createNoDiagramPlan({
  concept = "",
  reason = "A diagram is not academically necessary.",
} = {}) {
  if (
    typeof concept !== "string" ||
    concept.length >
      DIAGRAM_SELECTION_LIMITS.maximumConceptLength
  ) {
    throw new Error("Invalid academic concept.");
  }

  if (
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.length >
      DIAGRAM_SELECTION_LIMITS.maximumReasonLength
  ) {
    throw new Error(
      "Invalid diagram selection reason."
    );
  }

  return {
    version: DIAGRAM_SELECTION_VERSION,

    requirement: "not-needed",

    concept: concept.trim(),

    diagramRequired: false,

    reason: reason.trim(),

    diagrams: [],
  };
}

// ========================================
// CONTRACT INFORMATION
// ========================================

export function getDiagramSelectionContract() {
  return {
    version: DIAGRAM_SELECTION_VERSION,

    structuredDiagramTypes: [
      ...STRUCTURED_DIAGRAM_TYPES,
    ],

    supportedRepresentations: [
      ...SUPPORTED_DIAGRAM_REPRESENTATIONS,
    ],

    requirementLevels: [
      ...DIAGRAM_REQUIREMENT_LEVELS,
    ],

    priorities: [
      ...DIAGRAM_PRIORITIES,
    ],

    complexityLevels: [
      ...DIAGRAM_COMPLEXITY_LEVELS,
    ],

    mermaidTypes: [
      ...SUPPORTED_MERMAID_TYPES,
    ],

    limits: {
      ...DIAGRAM_SELECTION_LIMITS,
    },
  };
}
