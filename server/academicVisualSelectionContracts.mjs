
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Extends the existing academic diagram contracts
 * with educational image and reference capabilities.
 */

import {
  STRUCTURED_DIAGRAM_TYPES,
  SUPPORTED_DIAGRAM_REPRESENTATIONS,
  DIAGRAM_SELECTION_LIMITS,
  getDiagramSelectionContract,
  getRecommendedDiagramBudget,
  isValidDiagramSelectionMarks,
} from "./academicDiagramSelectionContracts.mjs";

// ========================================
// CONTRACT VERSION
// ========================================

export const ACADEMIC_VISUAL_VERSION = 1;

// ========================================
// ADDITIONAL VISUAL REPRESENTATIONS
// ========================================

export const EDUCATIONAL_IMAGE_TYPES =
  Object.freeze([
    "educational-image",
    "reference-image",
  ]);

// ========================================
// UNIVERSAL VISUAL REPRESENTATIONS
// ========================================

export const SUPPORTED_VISUAL_TYPES =
  Object.freeze([
    ...SUPPORTED_DIAGRAM_REPRESENTATIONS,
    ...EDUCATIONAL_IMAGE_TYPES,
  ]);

// ========================================
// VISUAL GENERATION METHODS
// ========================================

export const VISUAL_GENERATION_METHODS =
  Object.freeze([
    "structured-renderer",
    "mermaid-renderer",
    "ai-image-generation",
    "trusted-reference-retrieval",
    "textual-drawing-instructions",
  ]);

// ========================================
// EDUCATIONAL IMAGE CATEGORIES
// ========================================

export const EDUCATIONAL_IMAGE_CATEGORIES =
  Object.freeze([
    "anatomical",
    "biological",
    "chemical",
    "physical",
    "mechanical",
    "electrical",
    "engineering",
    "geographical",
    "scientific",
    "conceptual",
    "technical",
    "other",
  ]);

// ========================================
// EDUCATIONAL IMAGE STYLES
// ========================================

export const EDUCATIONAL_IMAGE_STYLES =
  Object.freeze([
    "textbook-diagram",
    "labeled-illustration",
    "technical-cross-section",
    "scientific-illustration",
    "schematic-illustration",
    "educational-sketch",
  ]);

// ========================================
// VISUAL ACCURACY LEVELS
// ========================================

export const VISUAL_ACCURACY_LEVELS =
  Object.freeze([
    "standard",
    "high",
    "precision-critical",
  ]);

// ========================================
// VISUAL SELECTION LIMITS
// ========================================

export const ACADEMIC_VISUAL_LIMITS =
  Object.freeze({
    ...DIAGRAM_SELECTION_LIMITS,

    maximumVisualsPerAnswer: 4,

    maximumGeneratedImagesPerAnswer: 1,

    maximumReferenceImagesPerAnswer: 2,

    maximumImagePromptLength: 4000,

    maximumReferenceQueryLength: 500,

    maximumAltTextLength: 1000,

    maximumCaptionLength: 1000,
  });

// ========================================
// INITIAL CAPABILITY CONFIGURATION
// ========================================

export const DEFAULT_VISUAL_CAPABILITIES =
  Object.freeze({
    structuredRenderer: true,

    mermaidRenderer: true,

    aiImageGeneration: false,

    trustedReferenceRetrieval: false,

    textualDrawingInstructions: true,
  });

// ========================================
// TYPE VALIDATION
// ========================================

export function isSupportedVisualType(value) {
  return (
    typeof value === "string" &&
    SUPPORTED_VISUAL_TYPES.includes(value)
  );
}

export function isEducationalImageType(value) {
  return (
    typeof value === "string" &&
    EDUCATIONAL_IMAGE_TYPES.includes(value)
  );
}

export function isEducationalImageCategory(value) {
  return (
    typeof value === "string" &&
    EDUCATIONAL_IMAGE_CATEGORIES.includes(value)
  );
}

export function isEducationalImageStyle(value) {
  return (
    typeof value === "string" &&
    EDUCATIONAL_IMAGE_STYLES.includes(value)
  );
}

export function isVisualAccuracyLevel(value) {
  return (
    typeof value === "string" &&
    VISUAL_ACCURACY_LEVELS.includes(value)
  );
}

// ========================================
// RESOLVE VISUAL GENERATION METHOD
// ========================================

export function getVisualGenerationMethod(type) {
  if (STRUCTURED_DIAGRAM_TYPES.includes(type)) {
    return "structured-renderer";
  }

  switch (type) {
    case "mermaid":
      return "mermaid-renderer";

    case "educational-image":
      return "ai-image-generation";

    case "reference-image":
      return "trusted-reference-retrieval";

    case "drawing-instructions":
      return "textual-drawing-instructions";

    default:
      throw new Error(
        "Unsupported academic visual type."
      );
  }
}

// ========================================
// CAPABILITY AVAILABILITY
// ========================================

export function isVisualTypeAvailable(
  type,
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  if (!isSupportedVisualType(type)) {
    return false;
  }

  const method = getVisualGenerationMethod(type);

  switch (method) {
    case "structured-renderer":
      return capabilities.structuredRenderer === true;

    case "mermaid-renderer":
      return capabilities.mermaidRenderer === true;

    case "ai-image-generation":
      return capabilities.aiImageGeneration === true;

    case "trusted-reference-retrieval":
      return (
        capabilities.trustedReferenceRetrieval === true
      );

    case "textual-drawing-instructions":
      return (
        capabilities.textualDrawingInstructions === true
      );

    default:
      return false;
  }
}

// ========================================
// AVAILABLE VISUAL TYPES
// ========================================

export function getAvailableVisualTypes(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return SUPPORTED_VISUAL_TYPES.filter(
    (type) =>
      isVisualTypeAvailable(type, capabilities)
  );
}

// ========================================
// MARKS-AWARE VISUAL BUDGET
// ========================================

export function getRecommendedVisualBudget(marks) {
  if (!isValidDiagramSelectionMarks(marks)) {
    throw new Error(
      "Invalid marks for academic visual selection."
    );
  }

  return {
    recommendedTotal:
      getRecommendedDiagramBudget(marks),

    maximumTotal:
      ACADEMIC_VISUAL_LIMITS.maximumVisualsPerAnswer,

    maximumGeneratedImages:
      ACADEMIC_VISUAL_LIMITS
        .maximumGeneratedImagesPerAnswer,

    maximumReferenceImages:
      ACADEMIC_VISUAL_LIMITS
        .maximumReferenceImagesPerAnswer,
  };
}

// ========================================
// UNIVERSAL CONTRACT INFORMATION
// ========================================

export function getAcademicVisualContract(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return {
    version: ACADEMIC_VISUAL_VERSION,

    diagramContract:
      getDiagramSelectionContract(),

    supportedVisualTypes: [
      ...SUPPORTED_VISUAL_TYPES,
    ],

    availableVisualTypes:
      getAvailableVisualTypes(capabilities),

    generationMethods: [
      ...VISUAL_GENERATION_METHODS,
    ],

    imageCategories: [
      ...EDUCATIONAL_IMAGE_CATEGORIES,
    ],

    imageStyles: [
      ...EDUCATIONAL_IMAGE_STYLES,
    ],

    accuracyLevels: [
      ...VISUAL_ACCURACY_LEVELS,
    ],

    capabilities: {
      ...capabilities,
    },

    limits: {
      ...ACADEMIC_VISUAL_LIMITS,
    },
  };
}
