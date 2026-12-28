
import test from "node:test";

import assert from "node:assert/strict";

import {
  createAcademicVisualClassificationService,
  extractVisualClassificationContent,
  validateVisualPlanConsistency,
  formatVisualClassificationFailure,
} from "./academicVisualClassificationService.mjs";

// ========================================
// TEST FIXTURES
// ========================================

const architectureInput = {
  subject: "Computer Architecture",

  questionText:
    "Explain 8086 internal architecture with a neat diagram.",

  marks: 10,

  learningContext: "exam-answer",
};

const architecturePlan = {
  version: 1,

  requirement: "required",

  concept: "8086 internal architecture",

  visualRequired: true,

  reason:
    "The question explicitly requires an architecture diagram.",

  visuals: [
    {
      id: "visual-1",

      type: "architecture",

      title: "8086 internal architecture",

      purpose:
        "Explain functional units and register organization.",

      priority: "essential",

      complexity: "detailed",

      accuracyLevel: "high",
    },
  ],
};

const textOnlyPlan = {
  version: 1,

  requirement: "not-needed",

  concept: "Operating system definition",

  visualRequired: false,

  reason:
    "A concise definition is sufficient.",

  visuals: [],
};

const imagePlan = {
  version: 1,

  requirement: "recommended",

  concept: "Human cell structure",

  visualRequired: false,

  reason:
    "A labeled illustration improves understanding.",

  visuals: [
    {
      id: "visual-1",

      type: "educational-image",

      title: "Human cell structure",

      purpose:
        "Illustrate the main cell organelles.",

      priority: "supporting",

      complexity: "moderate",

      accuracyLevel: "high",

      imageCategory: "biological",

      imageStyle: "textbook-diagram",
    },
  ],
};

const biologyInput = {
  subject: "Biology",

  questionText:
    "Give an overview of human cell structure.",

  learningContext: "overview",
};

function mockResponse(plan) {
  return {
    content: JSON.stringify(plan),

    model: "mock-gemini",
  };
}

// ========================================
// TEST 1: VALID ARCHITECTURE
// ========================================

test("Valid architecture classification", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse(architecturePlan),
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, true);

  assert.equal(result.attempts, 1);

  assert.equal(result.repaired, false);

  assert.equal(
    result.plan.visuals[0].type,
    "architecture"
  );

  assert.equal(
    result.plan.visuals[0].generationMethod,
    "structured-renderer"
  );
});

// ========================================
// TEST 2: TEXT-ONLY CLASSIFICATION
// ========================================

test("Valid text-only classification", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse(textOnlyPlan),
    });

  const result =
    await service.classify({
      subject: "Operating Systems",

      questionText:
        "Define an operating system.",

      marks: 2,
    });

  assert.equal(result.success, true);

  assert.equal(
    result.plan.requirement,
    "not-needed"
  );

  assert.equal(
    result.plan.visuals.length,
    0
  );
});

// ========================================
// TEST 3: OVERVIEW CONTEXT
// ========================================

test("Overview context reaches AI prompt", async () => {
  let capturedPrompt = "";

  const service =
    createAcademicVisualClassificationService({
      generateAI: async (prompt) => {
        capturedPrompt = prompt;

        return mockResponse(
          architecturePlan
        );
      },
    });

  const result =
    await service.classify({
      ...architectureInput,

      learningContext: "overview",
    });

  assert.equal(result.success, true);

  assert.ok(
    capturedPrompt.includes(
      "Learning context:\noverview"
    )
  );

  assert.ok(
    capturedPrompt.includes(
      "Marks-aware learning:\nNo"
    )
  );
});

// ========================================
// TEST 4: INVALID JSON REPAIR
// ========================================

test("Invalid JSON corrected on second attempt", async () => {
  let calls = 0;

  const service =
    createAcademicVisualClassificationService({
      generateAI: async (prompt) => {
        calls++;

        if (calls === 1) {
          return {
            content: "invalid JSON",
          };
        }

        assert.ok(
          prompt.includes(
            "CLASSIFICATION CORRECTION"
          )
        );

        return mockResponse(
          architecturePlan
        );
      },
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, true);

  assert.equal(result.attempts, 2);

  assert.equal(result.repaired, true);

  assert.equal(calls, 2);
});

// ========================================
// TEST 5: REPEATED INVALID RESPONSES
// ========================================

test("Repeated invalid responses stop at limit", async () => {
  let calls = 0;

  const service =
    createAcademicVisualClassificationService({
      generateAI: async () => {
        calls++;

        return "invalid JSON";
      },

      maximumAttempts: 2,
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, false);

  assert.equal(result.plan, null);

  assert.equal(result.attempts, 2);

  assert.equal(calls, 2);

  assert.ok(
    formatVisualClassificationFailure(
      result
    ).includes("INVALID_VISUAL_PLAN")
  );
});

// ========================================
// TEST 6: PROVIDER FAILURE
// ========================================

test("Provider failure does not trigger schema retry", async () => {
  let calls = 0;

  const service =
    createAcademicVisualClassificationService({
      generateAI: async () => {
        calls++;

        throw new Error(
          "Simulated provider failure"
        );
      },
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, false);

  assert.equal(
    result.error.code,
    "AI_GENERATION_FAILED"
  );

  assert.equal(calls, 1);
});

// ========================================
// TEST 7: DISABLED IMAGE CAPABILITY
// ========================================

test("Disabled educational images rejected", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse(imagePlan),

      maximumAttempts: 1,
    });

  const result =
    await service.classify(biologyInput);

  assert.equal(result.success, false);

  assert.ok(
    result.error.issues.some(
      (issue) =>
        issue.code ===
        "CAPABILITY_UNAVAILABLE"
    )
  );
});

// ========================================
// TEST 8: SIMULATED IMAGE CAPABILITY
// ========================================

test("Enabled educational image planning accepted", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse(imagePlan),

      capabilities: {
        aiImageGeneration: true,
      },
    });

  const result =
    await service.classify(biologyInput);

  assert.equal(result.success, true);

  assert.equal(
    result.plan.visuals[0].type,
    "educational-image"
  );

  assert.equal(
    result.plan.visuals[0].generationMethod,
    "ai-image-generation"
  );
});

// ========================================
// TEST 9: REQUIRED VISUAL MISSING
// ========================================

test("Required plan without visuals rejected", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse({
          ...architecturePlan,

          visuals: [],
        }),

      maximumAttempts: 1,
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, false);

  assert.ok(
    result.error.issues.some(
      (issue) =>
        issue.code ===
        "REQUIRED_VISUAL_MISSING"
    )
  );
});

// ========================================
// TEST 10: ESSENTIAL PRIORITY
// ========================================

test("Required plan needs essential visual", async () => {
  const service =
    createAcademicVisualClassificationService({
      generateAI: async () =>
        mockResponse({
          ...architecturePlan,

          visuals: [
            {
              ...architecturePlan.visuals[0],

              priority: "optional",
            },
          ],
        }),

      maximumAttempts: 1,
    });

  const result =
    await service.classify(
      architectureInput
    );

  assert.equal(result.success, false);

  assert.ok(
    result.error.issues.some(
      (issue) =>
        issue.code ===
        "ESSENTIAL_VISUAL_MISSING"
    )
  );
});

// ========================================
// TEST 11: RECOMMENDED PLAN CONSISTENCY
// ========================================

test("Recommended plan cannot be empty", () => {
  const issues =
    validateVisualPlanConsistency({
      requirement: "recommended",

      visuals: [],
    });

  assert.ok(
    issues.some(
      (issue) =>
        issue.code ===
        "RECOMMENDED_VISUAL_MISSING"
    )
  );
});

// ========================================
// TEST 12: JSON CODE FENCE
// ========================================

test("Complete JSON code fence accepted", () => {
  const content =
    JSON.stringify(textOnlyPlan);

  const fenced =
    "```json\n" + content + "\n```";

  assert.equal(
    extractVisualClassificationContent(
      fenced
    ),

    content
  );
});

// ========================================
// TEST 13: OVERSIZED RESPONSE
// ========================================

test("Oversized response rejected", () => {
  assert.throws(
    () =>
      extractVisualClassificationContent(
        "x".repeat(30000)
      ),

    (error) =>
      error.code === "RESPONSE_TOO_LARGE"
  );
});

// ========================================
// TEST 14: INVALID CONFIGURATION
// ========================================

test("Invalid service configuration rejected", () => {
  assert.throws(
    () =>
      createAcademicVisualClassificationService(),

    (error) =>
      error.code === "MISSING_AI_GENERATOR"
  );

  assert.throws(
    () =>
      createAcademicVisualClassificationService({
        generateAI: async () => "",

        maximumAttempts: 10,
      }),

    (error) =>
      error.code === "INVALID_ATTEMPT_LIMIT"
  );
});

// ========================================
// TEST 15: INVALID CLASSIFICATION INPUT
// ========================================

test("Invalid input rejected before AI call", async () => {
  let calls = 0;

  const service =
    createAcademicVisualClassificationService({
      generateAI: async () => {
        calls++;

        return mockResponse(textOnlyPlan);
      },
    });

  await assert.rejects(
    () =>
      service.classify({
        subject: "",

        questionText:
          "Explain a concept.",
      })
  );

  assert.equal(calls, 0);
});
