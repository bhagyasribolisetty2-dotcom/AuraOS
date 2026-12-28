
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Capability-aware fallback planning.
 *
 * Preserves academic intent and avoids
 * unsupported or misleading visual substitutions.
 */

import {
  ACADEMIC_VISUAL_LIMITS,
  DEFAULT_VISUAL_CAPABILITIES,
  isVisualTypeAvailable,
  getVisualGenerationMethod,
} from "./academicVisualSelectionContracts.mjs";

import {
  normalizeAcademicVisualInput,
  normalizeVisualCapabilities,
} from "./academicVisualClassificationPromptService.mjs";

import {
  validateAcademicVisualPlan,
} from "./academicVisualPlanValidationService.mjs";

import {
  validateVisualPlanConsistency,
} from "./academicVisualClassificationService.mjs";

// ========================================
// FALLBACK CONFIGURATION
// ========================================

export const VISUAL_FALLBACK_CONFIG =
  Object.freeze({
    version: 1,

    maximumVisuals:
      ACADEMIC_VISUAL_LIMITS
        .maximumVisualsPerAnswer,

    maximumGeneratedImages:
      ACADEMIC_VISUAL_LIMITS
        .maximumGeneratedImagesPerAnswer,

    maximumReferenceImages:
      ACADEMIC_VISUAL_LIMITS
        .maximumReferenceImagesPerAnswer,
  });

// ========================================
// EXPLICIT VISUAL PREFERENCE DETECTION
// ========================================

export function detectExplicitVisualPreference(
  questionText
) {
  if (
    typeof questionText !== "string" ||
    !questionText.trim()
  ) {
    return "unspecified";
  }

  const text = questionText.trim();

  const noVisualPatterns = [
    /\bwithout\s+(?:any\s+)?(?:diagrams?|images?|pictures?|visuals?|illustrations?|graphs?)\b/i,

    /\bno\s+(?:diagrams?|images?|pictures?|visuals?|illustrations?|graphs?)\b/i,

    /\btext[\s-]*only\b/i,

    /\bdo not (?:include|generate|draw|show)\s+(?:any\s+)?(?:diagrams?|images?|pictures?|visuals?|illustrations?|graphs?)\b/i,
  ];

  const requiredVisualPatterns = [
    /\b(?:draw|sketch|plot)\b/i,

    /\bwith\s+(?:a\s+|an\s+)?(?:neat\s+|labeled\s+|labelled\s+|suitable\s+)*(?:diagrams?|graphs?|figures?|illustrations?|waveforms?)\b/i,

    /\b(?:include|provide|show)\s+(?:a\s+|an\s+)?(?:neat\s+|labeled\s+|labelled\s+)*(?:diagrams?|graphs?|images?|pictures?|illustrations?|waveforms?)\b/i,

    /\bgraphical representation\b/i,

    /\bdiagrammatic representation\b/i,
  ];

  const prohibitsVisuals =
    noVisualPatterns.some(
      (pattern) => pattern.test(text)
    );

  const requestsVisuals =
    requiredVisualPatterns.some(
      (pattern) => pattern.test(text)
    );

  if (
    prohibitsVisuals &&
    requestsVisuals
  ) {
    return "conflicting";
  }

  if (prohibitsVisuals) {
    return "text-only";
  }

  if (requestsVisuals) {
    return "visual-required";
  }

  return "unspecified";
}

// ========================================
// CREATE SAFE RAW VISUAL
// ========================================

function createRawVisual(
  visual,
  type = visual.type,
  additionalFields = {}
) {
  return {
    id: visual.id,

    type,

    title: visual.title,

    purpose: visual.purpose,

    priority: visual.priority,

    complexity: visual.complexity,

    accuracyLevel: visual.accuracyLevel,

    ...additionalFields,
  };
}

// ========================================
// REMOVE SERVER-DERIVED FIELDS
// ========================================

function toRawVisual(visual) {
  const extra = {};

  if (visual.type === "mermaid") {
    extra.mermaidType =
      visual.mermaidType;
  }

  if (
    visual.type === "educational-image"
  ) {
    extra.imageCategory =
      visual.imageCategory;

    extra.imageStyle =
      visual.imageStyle;
  }

  if (visual.type === "reference-image") {
    extra.referenceQuery =
      visual.referenceQuery;
  }

  return createRawVisual(
    visual,
    visual.type,
    extra
  );
}

function toRawPlan(plan) {
  return {
    version: plan.version,

    requirement: plan.requirement,

    concept: plan.concept,

    visualRequired: plan.visualRequired,

    reason: plan.reason,

    visuals: plan.visuals.map(
      toRawVisual
    ),
  };
}

// ========================================
// IMAGE RESOURCE LIMITS
// ========================================

function hasAvailableBudget(
  type,
  usage
) {
  if (type === "educational-image") {
    return (
      usage.generatedImages <
      VISUAL_FALLBACK_CONFIG
        .maximumGeneratedImages
    );
  }

  if (type === "reference-image") {
    return (
      usage.referenceImages <
      VISUAL_FALLBACK_CONFIG
        .maximumReferenceImages
    );
  }

  return true;
}

function recordVisualUsage(
  type,
  usage
) {
  if (type === "educational-image") {
    usage.generatedImages++;
  }

  if (type === "reference-image") {
    usage.referenceImages++;
  }
}

// ========================================
// SELECT FALLBACK VISUAL
// ========================================

export function resolveVisualFallback(
  visual,
  capabilities =
    DEFAULT_VISUAL_CAPABILITIES,

  usage = {
    generatedImages: 0,
    referenceImages: 0,
  }
) {
  const available =
    normalizeVisualCapabilities(
      capabilities
    );

  const canUse = (type) =>
    isVisualTypeAvailable(
      type,
      available
    ) &&
    hasAvailableBudget(
      type,
      usage
    );

  // Preserve the original representation
  // whenever it remains suitable.

  if (
    canUse(visual.type) &&
    !(
      visual.type === "educational-image" &&
      visual.accuracyLevel ===
        "precision-critical"
    )
  ) {
    return {
      status: "unchanged",

      visual: toRawVisual(visual),

      originalType: visual.type,

      resolvedType: visual.type,

      reason:
        "The preferred visual capability is available.",
    };
  }

  // AI educational illustration ->
  // trusted reference illustration.

  if (
    visual.type === "educational-image" &&
    canUse("reference-image")
  ) {
    const referenceQuery =
      `${visual.title} ${visual.purpose} educational illustration`
        .slice(
          0,
          ACADEMIC_VISUAL_LIMITS
            .maximumReferenceQueryLength
        )
        .trim();

    return {
      status: "substituted",

      visual: createRawVisual(
        visual,
        "reference-image",
        {
          referenceQuery,
        }
      ),

      originalType: visual.type,

      resolvedType: "reference-image",

      reason:
        "A trusted educational reference is preferred because generated images are unavailable or unsuitable.",
    };
  }

  // Do not automatically convert a
  // reference image into an AI image.
  //
  // The original reference may have been
  // selected for accuracy or authenticity.
  //
  // Such conversion requires a fresh
  // academic suitability decision.

  // Drawing instructions preserve the
  // intended visual without inventing
  // an inappropriate representation.

  if (canUse("drawing-instructions")) {
    return {
      status: "substituted",

      visual: createRawVisual(
        visual,
        "drawing-instructions"
      ),

      originalType: visual.type,

      resolvedType:
        "drawing-instructions",

      reason:
        "The preferred visual is unavailable. Provide accurate academic drawing instructions instead.",
    };
  }

  return {
    status: "unavailable",

    visual: null,

    originalType: visual.type,

    resolvedType: null,

    reason:
      "No suitable available visual capability could satisfy this visual request.",
  };
}

// ========================================
// RESOLVE A VALIDATED CLASSIFICATION PLAN
// ========================================

export function resolveAcademicVisualPlan(
  plan,
  capabilities =
    DEFAULT_VISUAL_CAPABILITIES
) {
  const available =
    normalizeVisualCapabilities(
      capabilities
    );

  // Validate the source plan against all
  // known capabilities before resolving
  // current runtime availability.

  const allCapabilities =
    Object.fromEntries(
      Object.keys(
        DEFAULT_VISUAL_CAPABILITIES
      ).map((key) => [key, true])
    );

  const sourceValidation =
    validateAcademicVisualPlan(
      toRawPlan(plan),
      allCapabilities
    );

  if (!sourceValidation.valid) {
    return {
      success: false,

      status: "invalid-source-plan",

      plan: null,

      decisions: [],

      notices: [],

      issues:
        sourceValidation.issues,
    };
  }

  const sourceConsistencyIssues =
    validateVisualPlanConsistency(
      sourceValidation.plan
    );

  if (
    sourceConsistencyIssues.length > 0
  ) {
    return {
      success: false,

      status: "invalid-source-plan",

      plan: null,

      decisions: [],

      notices: [],

      issues: sourceConsistencyIssues,
    };
  }

  const source =
    sourceValidation.plan;

  const usage = {
    generatedImages: 0,

    referenceImages: 0,
  };

  const decisions = [];

  const notices = [];

  const resolvedVisuals = [];

  // Give essential visuals first access
  // to limited image resources.

  const priorityOrder = {
    essential: 0,

    supporting: 1,

    optional: 2,
  };

  const orderedVisuals =
    [...source.visuals].sort(
      (a, b) =>
        priorityOrder[a.priority] -
        priorityOrder[b.priority]
    );

  let essentialVisualUnavailable =
    false;

  for (const visual of orderedVisuals) {
    const resolution =
      resolveVisualFallback(
        visual,
        available,
        usage
      );

    decisions.push({
      visualId: visual.id,

      title: visual.title,

      status: resolution.status,

      originalType:
        resolution.originalType,

      resolvedType:
        resolution.resolvedType,

      reason: resolution.reason,
    });

    if (resolution.visual) {
      resolvedVisuals.push(
        resolution.visual
      );

      recordVisualUsage(
        resolution.visual.type,
        usage
      );

      if (
        resolution.status ===
        "substituted"
      ) {
        notices.push(
          `${visual.title}: ${resolution.reason}`
        );
      }
    } else {
      notices.push(
        `${visual.title}: ${resolution.reason}`
      );

      if (
        visual.priority ===
        "essential"
      ) {
        essentialVisualUnavailable =
          true;
      }
    }
  }

  // Never silently downgrade a required
  // visual into a text-only classification.

  if (essentialVisualUnavailable) {
    return {
      success: false,

      status: "visual-requirement-unfulfilled",

      plan: null,

      decisions,

      notices,

      issues: [
        {
          path: "visuals",

          code:
            "ESSENTIAL_VISUAL_UNAVAILABLE",

          message:
            "An essential academic visual could not be provided.",
        },
      ],
    };
  }

  let requirement =
    source.requirement;

  if (
    resolvedVisuals.length === 0 &&
    requirement === "recommended"
  ) {
    requirement = "optional";

    notices.push(
      "Recommended visuals are unavailable. Continue with the explanation and disclose the visual limitation."
    );
  }

  const resolvedPlan = {
    version: source.version,

    requirement,

    concept: source.concept,

    visualRequired:
      requirement === "required",

    reason: source.reason,

    visuals: resolvedVisuals,
  };

  const validation =
    validateAcademicVisualPlan(
      resolvedPlan,
      available
    );

  if (!validation.valid) {
    return {
      success: false,

      status: "fallback-validation-failed",

      plan: null,

      decisions,

      notices,

      issues: validation.issues,
    };
  }

  const consistencyIssues =
    validateVisualPlanConsistency(
      validation.plan
    );

  if (consistencyIssues.length > 0) {
    return {
      success: false,

      status: "fallback-consistency-failed",

      plan: null,

      decisions,

      notices,

      issues: consistencyIssues,
    };
  }

  const changed =
    decisions.some(
      (decision) =>
        decision.status !== "unchanged"
    );

  return {
    success: true,

    status: changed
      ? "fallback-applied"
      : "original-plan-preserved",

    plan: validation.plan,

    decisions,

    notices,

    issues: [],
  };
}

// ========================================
// HANDLE CLASSIFICATION FAILURE
// ========================================

export function createClassificationFailureFallback(
  input,

  capabilities =
    DEFAULT_VISUAL_CAPABILITIES
) {
  const normalizedInput =
    normalizeAcademicVisualInput(input);

  const available =
    normalizeVisualCapabilities(
      capabilities
    );

  const preference =
    detectExplicitVisualPreference(
      normalizedInput.questionText
    );

  // Classification failure must not be
  // mistaken for a successful decision
  // that visuals are unnecessary.

  if (preference === "text-only") {
    return {
      success: true,

      status: "text-only-preference",

      plan: null,

      preference,

      continueExplanation: true,

      drawingInstructionsRequested:
        false,

      notices: [],
    };
  }

  if (
    preference === "visual-required" &&
    isVisualTypeAvailable(
      "drawing-instructions",
      available
    )
  ) {
    return {
      success: true,

      status:
        "drawing-instructions-requested",

      plan: null,

      preference,

      continueExplanation: true,

      drawingInstructionsRequested:
        true,

      notices: [
        "Automatic visual classification was unavailable. Provide academically accurate drawing instructions where possible.",
      ],
    };
  }

  if (
    preference === "visual-required" ||
    preference === "conflicting"
  ) {
    return {
      success: false,

      status:
        "visual-requirement-unresolved",

      plan: null,

      preference,

      continueExplanation: true,

      drawingInstructionsRequested:
        false,

      notices: [
        "The visual requirement could not be resolved. Continue with the explanation and disclose the limitation.",
      ],
    };
  }

  return {
    success: false,

    status: "classification-unavailable",

    plan: null,

    preference,

    continueExplanation: true,

    drawingInstructionsRequested:
      false,

    notices: [
      "Automatic visual selection is temporarily unavailable. The need for a visual could not be determined.",
    ],
  };
}

// ========================================
// HANDLE CLASSIFICATION RESULT
// ========================================

export function resolveAcademicVisualClassification(
  classification,

  capabilities =
    DEFAULT_VISUAL_CAPABILITIES
) {
  if (
    !classification ||
    typeof classification !== "object"
  ) {
    throw new Error(
      "A classification result is required."
    );
  }

  if (
    classification.success === true &&
    classification.plan
  ) {
    const preference =
      detectExplicitVisualPreference(
        classification.input?.questionText
      );

    if (preference === "text-only") {
      return {
        success: true,

        status: "text-only-preference",

        plan: null,

        decisions: [],

        notices: [],

        issues: [],

        continueExplanation: true,
      };
    }

    if (preference === "conflicting") {
      return createClassificationFailureFallback(
        classification.input,
        capabilities
      );
    }

    if (
      preference === "visual-required" &&
      classification.plan.requirement !==
        "required"
    ) {
      return createClassificationFailureFallback(
        classification.input,
        capabilities
      );
    }

    return {
      ...resolveAcademicVisualPlan(
        classification.plan,
        capabilities
      ),

      continueExplanation: true,
    };
  }

  return createClassificationFailureFallback(
    classification.input,
    capabilities
  );
}

// ========================================
// FORMAT FALLBACK NOTICES
// ========================================

export function formatVisualFallbackNotices(
  result
) {
  if (
    !Array.isArray(result?.notices)
  ) {
    return "";
  }

  return result.notices
    .filter(
      (notice) =>
        typeof notice === "string" &&
        notice.trim()
    )
    .join("\n");
}
