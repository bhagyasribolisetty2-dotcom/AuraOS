
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Validates AI-generated visual classification plans
 * before diagram or image generation begins.
 */

import {
  isDiagramRequirementLevel,
  isDiagramPriority,
  isDiagramComplexity,
  isSupportedMermaidType,
} from "./academicDiagramSelectionContracts.mjs";

import {
  ACADEMIC_VISUAL_VERSION,
  ACADEMIC_VISUAL_LIMITS,
  DEFAULT_VISUAL_CAPABILITIES,
  isSupportedVisualType,
  isVisualTypeAvailable,
  isEducationalImageCategory,
  isEducationalImageStyle,
  isVisualAccuracyLevel,
  getVisualGenerationMethod,
} from "./academicVisualSelectionContracts.mjs";

// ========================================
// ALLOWED PLAN PROPERTIES
// ========================================

const PLAN_PROPERTIES = new Set([
  "version",
  "requirement",
  "concept",
  "visualRequired",
  "reason",
  "visuals",
]);

const COMMON_VISUAL_PROPERTIES = [
  "id",
  "type",
  "title",
  "purpose",
  "priority",
  "complexity",
  "accuracyLevel",
];

// ========================================
// BASIC VALIDATION HELPERS
// ========================================

function isRecord(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (
      Object.getPrototypeOf(value) ===
        Object.prototype ||
      Object.getPrototypeOf(value) === null
    )
  );
}

function isValidText(
  value,
  maximumLength,
  allowEmpty = false
) {
  return (
    typeof value === "string" &&
    value.length <= maximumLength &&
    (
      allowEmpty ||
      value.trim().length > 0
    )
  );
}

function addIssue(
  issues,
  path,
  code,
  message
) {
  issues.push({
    path,
    code,
    message,
  });
}

function validateAllowedProperties(
  value,
  allowedProperties,
  path,
  issues
) {
  for (const key of Object.keys(value)) {
    if (!allowedProperties.has(key)) {
      addIssue(
        issues,
        `${path}.${key}`,
        "UNEXPECTED_PROPERTY",
        `Unexpected property: ${key}`
      );
    }
  }
}

function validateText(
  value,
  maximumLength,
  path,
  issues,
  allowEmpty = false
) {
  if (
    !isValidText(
      value,
      maximumLength,
      allowEmpty
    )
  ) {
    addIssue(
      issues,
      path,
      "INVALID_TEXT",
      `Expected a valid string of at most ${maximumLength} characters.`
    );
  }
}

// ========================================
// RESULT HELPERS
// ========================================

function invalidResult(issues) {
  return {
    valid: false,
    plan: null,
    issues,
  };
}

function validResult(plan) {
  return {
    valid: true,
    plan,
    issues: [],
  };
}

// ========================================
// VALIDATE INDIVIDUAL VISUAL
// ========================================

function validateVisual(
  visual,
  index,
  capabilities,
  identifiers,
  issues
) {
  const path = `$.visuals[${index}]`;

  if (!isRecord(visual)) {
    addIssue(
      issues,
      path,
      "INVALID_VISUAL",
      "Each visual must be an object."
    );

    return;
  }

  validateText(
    visual.id,
    ACADEMIC_VISUAL_LIMITS
      .maximumIdentifierLength,
    `${path}.id`,
    issues
  );

  if (
    typeof visual.id === "string" &&
    !/^[a-zA-Z0-9_-]+$/.test(visual.id)
  ) {
    addIssue(
      issues,
      `${path}.id`,
      "INVALID_IDENTIFIER",
      "Visual identifiers may contain letters, numbers, underscores and hyphens."
    );
  }

  if (typeof visual.id === "string") {
    if (identifiers.has(visual.id)) {
      addIssue(
        issues,
        `${path}.id`,
        "DUPLICATE_IDENTIFIER",
        "Visual identifiers must be unique."
      );
    }

    identifiers.add(visual.id);
  }

  validateText(
    visual.title,
    ACADEMIC_VISUAL_LIMITS
      .maximumTitleLength,
    `${path}.title`,
    issues
  );

  validateText(
    visual.purpose,
    ACADEMIC_VISUAL_LIMITS
      .maximumPurposeLength,
    `${path}.purpose`,
    issues
  );

  if (!isDiagramPriority(visual.priority)) {
    addIssue(
      issues,
      `${path}.priority`,
      "INVALID_PRIORITY",
      "Unsupported visual priority."
    );
  }

  if (
    !isDiagramComplexity(
      visual.complexity
    )
  ) {
    addIssue(
      issues,
      `${path}.complexity`,
      "INVALID_COMPLEXITY",
      "Unsupported visual complexity."
    );
  }

  if (
    !isVisualAccuracyLevel(
      visual.accuracyLevel
    )
  ) {
    addIssue(
      issues,
      `${path}.accuracyLevel`,
      "INVALID_ACCURACY_LEVEL",
      "Unsupported visual accuracy level."
    );
  }

  if (!isSupportedVisualType(visual.type)) {
    addIssue(
      issues,
      `${path}.type`,
      "UNSUPPORTED_VISUAL_TYPE",
      "Unsupported academic visual type."
    );

    return;
  }

  if (
    !isVisualTypeAvailable(
      visual.type,
      capabilities
    )
  ) {
    addIssue(
      issues,
      `${path}.type`,
      "CAPABILITY_UNAVAILABLE",
      "The selected visual capability is not currently enabled."
    );
  }

  const allowedProperties = new Set(
    COMMON_VISUAL_PROPERTIES
  );

  // ======================================
  // MERMAID-SPECIFIC VALIDATION
  // ======================================

  if (visual.type === "mermaid") {
    allowedProperties.add("mermaidType");

    if (
      !isSupportedMermaidType(
        visual.mermaidType
      )
    ) {
      addIssue(
        issues,
        `${path}.mermaidType`,
        "INVALID_MERMAID_TYPE",
        "Unsupported Mermaid diagram type."
      );
    }
  }

  // ======================================
  // EDUCATIONAL IMAGE VALIDATION
  // ======================================

  if (
    visual.type === "educational-image"
  ) {
    allowedProperties.add("imageCategory");
    allowedProperties.add("imageStyle");

    if (
      !isEducationalImageCategory(
        visual.imageCategory
      )
    ) {
      addIssue(
        issues,
        `${path}.imageCategory`,
        "INVALID_IMAGE_CATEGORY",
        "Unsupported educational image category."
      );
    }

    if (
      !isEducationalImageStyle(
        visual.imageStyle
      )
    ) {
      addIssue(
        issues,
        `${path}.imageStyle`,
        "INVALID_IMAGE_STYLE",
        "Unsupported educational image style."
      );
    }

    if (
      visual.accuracyLevel ===
      "precision-critical"
    ) {
      addIssue(
        issues,
        `${path}.type`,
        "PRECISION_CRITICAL_IMAGE",
        "Unverified AI-generated images must not be used for precision-critical visuals."
      );
    }
  }

  // ======================================
  // REFERENCE IMAGE VALIDATION
  // ======================================

  if (visual.type === "reference-image") {
    allowedProperties.add("referenceQuery");

    validateText(
      visual.referenceQuery,
      ACADEMIC_VISUAL_LIMITS
        .maximumReferenceQueryLength,
      `${path}.referenceQuery`,
      issues
    );
  }

  validateAllowedProperties(
    visual,
    allowedProperties,
    path,
    issues
  );
}

// ========================================
// MAIN CLASSIFICATION PLAN VALIDATOR
// ========================================

export function validateAcademicVisualPlan(
  input,
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  const issues = [];

  // Accept JSON strings from AI responses.

  if (typeof input === "string") {
    const maximumBytes =
      ACADEMIC_VISUAL_LIMITS
        .maximumClassificationBytes;

    if (
      input.length > maximumBytes ||
      Buffer.byteLength(input, "utf8") >
        maximumBytes
    ) {
      return invalidResult([
        {
          path: "$",
          code: "PLAN_TOO_LARGE",
          message:
            "Visual classification exceeds the allowed size.",
        },
      ]);
    }

    try {
      input = JSON.parse(input);
    } catch {
      return invalidResult([
        {
          path: "$",
          code: "INVALID_JSON",
          message:
            "Visual classification is not valid JSON.",
        },
      ]);
    }
  }

  if (!isRecord(input)) {
    return invalidResult([
      {
        path: "$",
        code: "INVALID_PLAN",
        message:
          "Visual classification must be an object.",
      },
    ]);
  }

  validateAllowedProperties(
    input,
    PLAN_PROPERTIES,
    "$",
    issues
  );

  // ======================================
  // ROOT PLAN VALIDATION
  // ======================================

  if (
    input.version !== ACADEMIC_VISUAL_VERSION
  ) {
    addIssue(
      issues,
      "$.version",
      "INVALID_VERSION",
      "Unsupported visual plan version."
    );
  }

  if (
    !isDiagramRequirementLevel(
      input.requirement
    )
  ) {
    addIssue(
      issues,
      "$.requirement",
      "INVALID_REQUIREMENT",
      "Unsupported visual requirement level."
    );
  }

  validateText(
    input.concept,
    ACADEMIC_VISUAL_LIMITS
      .maximumConceptLength,
    "$.concept",
    issues
  );

  validateText(
    input.reason,
    ACADEMIC_VISUAL_LIMITS
      .maximumReasonLength,
    "$.reason",
    issues
  );

  if (
    typeof input.visualRequired !== "boolean"
  ) {
    addIssue(
      issues,
      "$.visualRequired",
      "INVALID_BOOLEAN",
      "visualRequired must be a boolean."
    );
  }

  if (!Array.isArray(input.visuals)) {
    addIssue(
      issues,
      "$.visuals",
      "INVALID_VISUAL_ARRAY",
      "Visuals must be an array."
    );

    return invalidResult(issues);
  }

  if (
    input.visuals.length >
    ACADEMIC_VISUAL_LIMITS
      .maximumVisualsPerAnswer
  ) {
    addIssue(
      issues,
      "$.visuals",
      "VISUAL_LIMIT_EXCEEDED",
      "Too many visuals were selected."
    );

    return invalidResult(issues);
  }

  // ======================================
  // REQUIREMENT CONSISTENCY
  // ======================================

  if (
    input.visualRequired !==
    (input.requirement === "required")
  ) {
    addIssue(
      issues,
      "$.visualRequired",
      "REQUIREMENT_MISMATCH",
      "visualRequired must match the required classification."
    );
  }

  if (
    input.requirement === "required" &&
    input.visuals.length === 0
  ) {
    addIssue(
      issues,
      "$.visuals",
      "REQUIRED_VISUAL_MISSING",
      "A required visual plan cannot be empty."
    );
  }

  if (
    input.requirement === "not-needed" &&
    input.visuals.length > 0
  ) {
    addIssue(
      issues,
      "$.visuals",
      "UNNECESSARY_VISUALS",
      "A no-visual plan must have an empty visual array."
    );
  }

  // ======================================
  // INDIVIDUAL VISUAL VALIDATION
  // ======================================

  const identifiers = new Set();

  let generatedImageCount = 0;
  let referenceImageCount = 0;

  for (
    let index = 0;
    index < input.visuals.length;
    index++
  ) {
    const visual = input.visuals[index];

    validateVisual(
      visual,
      index,
      capabilities,
      identifiers,
      issues
    );

    if (
      visual?.type === "educational-image"
    ) {
      generatedImageCount++;
    }

    if (
      visual?.type === "reference-image"
    ) {
      referenceImageCount++;
    }
  }

  // ======================================
  // IMAGE GENERATION LIMITS
  // ======================================

  if (
    generatedImageCount >
    ACADEMIC_VISUAL_LIMITS
      .maximumGeneratedImagesPerAnswer
  ) {
    addIssue(
      issues,
      "$.visuals",
      "GENERATED_IMAGE_LIMIT_EXCEEDED",
      "Too many AI-generated images were selected."
    );
  }

  if (
    referenceImageCount >
    ACADEMIC_VISUAL_LIMITS
      .maximumReferenceImagesPerAnswer
  ) {
    addIssue(
      issues,
      "$.visuals",
      "REFERENCE_IMAGE_LIMIT_EXCEEDED",
      "Too many reference images were selected."
    );
  }

  if (issues.length > 0) {
    return invalidResult(issues);
  }

  // ======================================
  // RETURN NORMALIZED PLAN
  // ======================================

  const normalizedPlan = {
    version: input.version,

    requirement: input.requirement,

    concept: input.concept.trim(),

    visualRequired: input.visualRequired,

    reason: input.reason.trim(),

    visuals: input.visuals.map((visual) => ({
      id: visual.id,

      type: visual.type,

      title: visual.title.trim(),

      purpose: visual.purpose.trim(),

      priority: visual.priority,

      complexity: visual.complexity,

      accuracyLevel: visual.accuracyLevel,

      ...(visual.type === "mermaid"
        ? {
            mermaidType: visual.mermaidType,
          }
        : {}),

      ...(visual.type === "educational-image"
        ? {
            imageCategory: visual.imageCategory,
            imageStyle: visual.imageStyle,
          }
        : {}),

      ...(visual.type === "reference-image"
        ? {
            referenceQuery:
              visual.referenceQuery.trim(),
          }
        : {}),

      generationMethod:
        getVisualGenerationMethod(visual.type),
    })),
  };

  if (
    Buffer.byteLength(
      JSON.stringify(normalizedPlan),
      "utf8"
    ) >
    ACADEMIC_VISUAL_LIMITS
      .maximumClassificationBytes
  ) {
    return invalidResult([
      {
        path: "$",
        code: "PLAN_TOO_LARGE",
        message:
          "Normalized visual plan exceeds the allowed size.",
      },
    ]);
  }

  return validResult(normalizedPlan);
}

// ========================================
// BOOLEAN VALIDATION HELPER
// ========================================

export function isValidAcademicVisualPlan(
  input,
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return validateAcademicVisualPlan(
    input,
    capabilities
  ).valid;
}

// ========================================
// FORMAT VALIDATION ERRORS
// ========================================

export function formatVisualPlanIssues(issues) {
  if (!Array.isArray(issues)) {
    return "Invalid validation issues.";
  }

  if (issues.length === 0) {
    return "No validation issues.";
  }

  return issues
    .map(
      (issue) =>
        `${issue.path}: [${issue.code}] ${issue.message}`
    )
    .join("\n");
}
