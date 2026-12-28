
import test from "node:test";

import assert from "node:assert/strict";

import {
  detectExplicitVisualPreference,
  resolveVisualFallback,
  resolveAcademicVisualPlan,
  createClassificationFailureFallback,
  resolveAcademicVisualClassification,
  formatVisualFallbackNotices,
} from "./academicVisualFallbackService.mjs";

// ========================================
// TEST FIXTURES
// ========================================

const architectureVisual = {
  id: "visual-1",

  type: "architecture",

  title: "8086 architecture",

  purpose:
    "Explain internal functional units.",

  priority: "essential",

  complexity: "detailed",

  accuracyLevel: "high",
};

const educationalImage = {
  id: "visual-2",

  type: "educational-image",

  title: "Human cell",

  purpose:
    "Explain cell organelle structure.",

  priority: "supporting",

  complexity: "moderate",

  accuracyLevel: "high",

  imageCategory: "biological",

  imageStyle: "textbook-diagram",
};

const referenceImage = {
  id: "visual-3",

  type: "reference-image",

  title: "Human heart",

  purpose:
    "Explain anatomical structure.",

  priority: "essential",

  complexity: "detailed",

  accuracyLevel: "precision-critical",

  referenceQuery:
    "Human heart labeled anatomical diagram",
};

const architecturePlan = {
  version: 1,

  requirement: "required",

  concept: "8086 architecture",

  visualRequired: true,

  reason:
    "An architecture diagram is necessary.",

  visuals: [architectureVisual],
};

const imagePlan = {
  version: 1,

  requirement: "recommended",

  concept: "Human cell structure",

  visualRequired: false,

  reason:
    "An illustration improves understanding.",

  visuals: [educationalImage],
};

const noCapabilities = {
  structuredRenderer: false,

  mermaidRenderer: false,

  aiImageGeneration: false,

  trustedReferenceRetrieval: false,

  textualDrawingInstructions: false,
};

const requiredInput = {
  subject: "Electronics",

  questionText:
    "Explain a rectifier with a neat diagram.",

  marks: 10,
};

// ========================================
// TEST 1
// ========================================

test("Preserve available architecture visual", () => {
  const result =
    resolveVisualFallback(
      architectureVisual
    );

  assert.equal(
    result.status,
    "unchanged"
  );

  assert.equal(
    result.resolvedType,
    "architecture"
  );
});

// ========================================
// TEST 2
// ========================================

test("Unavailable architecture uses drawing instructions", () => {
  const result =
    resolveVisualFallback(
      architectureVisual,

      {
        structuredRenderer: false,
      }
    );

  assert.equal(
    result.resolvedType,
    "drawing-instructions"
  );

  assert.equal(
    result.visual.priority,
    "essential"
  );
});

// ========================================
// TEST 3
// ========================================

test("Unavailable educational image uses trusted reference", () => {
  const result =
    resolveVisualFallback(
      educationalImage,

      {
        aiImageGeneration: false,

        trustedReferenceRetrieval: true,
      }
    );

  assert.equal(
    result.resolvedType,
    "reference-image"
  );

  assert.ok(
    result.visual.referenceQuery
  );
});

// ========================================
// TEST 4
// ========================================

test("Unavailable image services use drawing instructions", () => {
  const result =
    resolveVisualFallback(
      educationalImage
    );

  assert.equal(
    result.resolvedType,
    "drawing-instructions"
  );

  assert.equal(
    result.visual.imageCategory,
    undefined
  );
});

// ========================================
// TEST 5
// ========================================

test("Precision-critical reference is not replaced by generated image", () => {
  const result =
    resolveVisualFallback(
      referenceImage,

      {
        aiImageGeneration: true,

        trustedReferenceRetrieval: false,
      }
    );

  assert.equal(
    result.resolvedType,
    "drawing-instructions"
  );
});

// ========================================
// TEST 6
// ========================================

test("Precision-critical generated image is not accepted", () => {
  const result =
    resolveVisualFallback(
      {
        ...educationalImage,

        accuracyLevel:
          "precision-critical",
      },

      {
        aiImageGeneration: true,

        trustedReferenceRetrieval: true,
      }
    );

  assert.equal(
    result.resolvedType,
    "reference-image"
  );
});

// ========================================
// TEST 7
// ========================================

test("No available capability returns unavailable status", () => {
  const result =
    resolveVisualFallback(
      architectureVisual,

      noCapabilities
    );

  assert.equal(
    result.status,
    "unavailable"
  );

  assert.equal(
    result.visual,
    null
  );
});

// ========================================
// TEST 8
// ========================================

test("Required plan preserved when capabilities are available", () => {
  const result =
    resolveAcademicVisualPlan(
      architecturePlan
    );

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.status,
    "original-plan-preserved"
  );

  assert.equal(
    result.plan.visualRequired,
    true
  );
});

// ========================================
// TEST 9
// ========================================

test("Required drawing fallback remains required", () => {
  const result =
    resolveAcademicVisualPlan(
      architecturePlan,

      {
        structuredRenderer: false,
      }
    );

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.plan.requirement,
    "required"
  );

  assert.equal(
    result.plan.visuals[0].type,
    "drawing-instructions"
  );
});

// ========================================
// TEST 10
// ========================================

test("Missing essential visual produces explicit failure", () => {
  const result =
    resolveAcademicVisualPlan(
      architecturePlan,

      noCapabilities
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.status,
    "visual-requirement-unfulfilled"
  );

  assert.equal(
    result.plan,
    null
  );
});

// ========================================
// TEST 11
// ========================================

test("Unavailable supporting image produces limitation notice", () => {
  const result =
    resolveAcademicVisualPlan(
      imagePlan,

      noCapabilities
    );

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.plan.requirement,
    "optional"
  );

  assert.equal(
    result.plan.visuals.length,
    0
  );

  assert.ok(
    result.notices.length > 0
  );
});

// ========================================
// TEST 12
// ========================================

test("Generated image budget is respected", () => {
  const result =
    resolveVisualFallback(
      educationalImage,

      {
        aiImageGeneration: true,

        trustedReferenceRetrieval: true,
      },

      {
        generatedImages: 1,

        referenceImages: 0,
      }
    );

  assert.equal(
    result.resolvedType,
    "reference-image"
  );
});

// ========================================
// TEST 13
// ========================================

test("Reference image budget is respected", () => {
  const result =
    resolveVisualFallback(
      educationalImage,

      {
        trustedReferenceRetrieval: true,
      },

      {
        generatedImages: 0,

        referenceImages: 2,
      }
    );

  assert.equal(
    result.resolvedType,
    "drawing-instructions"
  );
});

// ========================================
// TEST 14
// ========================================

test("Explicit diagram request detected", () => {
  assert.equal(
    detectExplicitVisualPreference(
      "Explain with a neat diagram."
    ),

    "visual-required"
  );
});

// ========================================
// TEST 15
// ========================================

test("Text-only preference detected", () => {
  assert.equal(
    detectExplicitVisualPreference(
      "Explain without diagrams."
    ),

    "text-only"
  );
});

// ========================================
// TEST 16
// ========================================

test("Ordinary overview is not forced into visual requirement", () => {
  assert.equal(
    detectExplicitVisualPreference(
      "Give an overview of the human heart."
    ),

    "unspecified"
  );
});

// ========================================
// TEST 17
// ========================================

test("Conflicting visual preferences detected", () => {
  assert.equal(
    detectExplicitVisualPreference(
      "Draw a diagram but use no diagrams."
    ),

    "conflicting"
  );
});

// ========================================
// TEST 18
// ========================================

test("Classification failure preserves explicit visual request", () => {
  const result =
    createClassificationFailureFallback(
      requiredInput
    );

  assert.equal(
    result.status,
    "drawing-instructions-requested"
  );

  assert.equal(
    result.drawingInstructionsRequested,
    true
  );

  assert.equal(
    result.continueExplanation,
    true
  );
});

// ========================================
// TEST 19
// ========================================

test("Unknown classification failure does not invent a text-only plan", () => {
  const result =
    createClassificationFailureFallback({
      subject: "Biology",

      questionText:
        "Explain photosynthesis.",

      learningContext: "overview",
    });

  assert.equal(
    result.status,
    "classification-unavailable"
  );

  assert.equal(
    result.plan,
    null
  );

  assert.equal(
    result.continueExplanation,
    true
  );
});

// ========================================
// TEST 20
// ========================================

test("Successful classification passes through fallback resolver", () => {
  const result =
    resolveAcademicVisualClassification({
      success: true,

      input: requiredInput,

      plan: architecturePlan,
    });

  assert.equal(
    result.success,
    true
  );

  assert.equal(
    result.plan.visuals[0]
      .generationMethod,

    "structured-renderer"
  );
});

// ========================================
// TEST 21
// ========================================

test("Failed classification uses controlled fallback", () => {
  const result =
    resolveAcademicVisualClassification({
      success: false,

      input: requiredInput,

      plan: null,
    });

  assert.equal(
    result.status,
    "drawing-instructions-requested"
  );

  assert.ok(
    formatVisualFallbackNotices(
      result
    ).length > 0
  );
});

// ========================================
// TEST 22
// ========================================

test("Explicit text-only preference overrides visual plan", () => {
  const result =
    resolveAcademicVisualClassification({
      success: true,

      input: {
        ...requiredInput,

        questionText:
          "Explain 8086 without diagrams.",
      },

      plan: architecturePlan,
    });

  assert.equal(
    result.status,
    "text-only-preference"
  );

  assert.equal(
    result.plan,
    null
  );
});

// ========================================
// TEST 23
// ========================================

test("AI cannot silently downgrade an explicit diagram request", () => {
  const result =
    resolveAcademicVisualClassification({
      success: true,

      input: requiredInput,

      plan: {
        version: 1,

        requirement: "not-needed",

        concept: "Rectifier",

        visualRequired: false,

        reason:
          "Text is sufficient.",

        visuals: [],
      },
    });

  assert.equal(
    result.status,
    "drawing-instructions-requested"
  );
});

// ========================================
// TEST 24
// ========================================

test("Missing drawing capability discloses unresolved visual requirement", () => {
  const result =
    createClassificationFailureFallback(
      requiredInput,

      noCapabilities
    );

  assert.equal(
    result.success,
    false
  );

  assert.equal(
    result.status,
    "visual-requirement-unresolved"
  );

  assert.equal(
    result.continueExplanation,
    true
  );
});

