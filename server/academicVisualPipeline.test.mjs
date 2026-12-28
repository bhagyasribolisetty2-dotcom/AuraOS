
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAcademicVisualClassificationService,
} from "./academicVisualClassificationService.mjs";

import {
  resolveAcademicVisualClassification,
} from "./academicVisualFallbackService.mjs";

import {
  ACADEMIC_LEARNING_CONTEXTS,
} from "./academicVisualLearningContextService.mjs";

// ========================================
// TEST CAPABILITIES
// ========================================

const allCapabilities = {
  structuredRenderer: true,
  mermaidRenderer: true,
  aiImageGeneration: true,
  trustedReferenceRetrieval: true,
  textualDrawingInstructions: true,
};

const noCapabilities = {
  structuredRenderer: false,
  mermaidRenderer: false,
  aiImageGeneration: false,
  trustedReferenceRetrieval: false,
  textualDrawingInstructions: false,
};

// ========================================
// REUSABLE VISUAL FIXTURE
// ========================================

function createVisual(type, options = {}) {
  const visual = {
    id: "visual-1",
    type,
    title: "Academic visual",
    purpose: "Improve conceptual understanding.",
    priority: "essential",
    complexity: "moderate",
    accuracyLevel: "high",
  };

  if (type === "mermaid") {
    visual.mermaidType = "flowchart";
  }

  if (type === "educational-image") {
    visual.imageCategory = "scientific";
    visual.imageStyle = "textbook-diagram";
  }

  if (type === "reference-image") {
    visual.referenceQuery =
      "Verified labeled academic illustration";
  }

  return {
    ...visual,
    ...options,
  };
}

// ========================================
// REUSABLE PLAN FIXTURE
// ========================================

function createPlan(
  concept,
  visuals = [],
  requirement = "required"
) {
  return {
    version: 1,
    requirement,
    concept,

    visualRequired:
      requirement === "required",

    reason:
      requirement === "not-needed"
        ? "Text is sufficient for this concept."
        : "Visuals support academic understanding.",

    visuals,
  };
}

// ========================================
// COMPLETE MOCK PIPELINE
// ========================================

async function runPipeline({
  input,
  plan,
  capabilities = allCapabilities,
  runtimeCapabilities = capabilities,
  responses,
  maximumAttempts = 2,
}) {
  let calls = 0;

  const prompts = [];

  const service =
    createAcademicVisualClassificationService({
      capabilities,
      maximumAttempts,

      generateAI: async (prompt) => {
        prompts.push(prompt);

        const response = responses
          ? responses[
              Math.min(
                calls,
                responses.length - 1
              )
            ]
          : plan;

        calls++;

        if (response instanceof Error) {
          throw response;
        }

        return {
          content:
            typeof response === "string"
              ? response
              : JSON.stringify(response),

          model: "mock-gemini",
        };
      },
    });

  const classification =
    await service.classify(input);

  const resolution =
    resolveAcademicVisualClassification(
      classification,
      runtimeCapabilities
    );

  return {
    classification,
    resolution,
    calls,
    prompts,
  };
}

// ========================================
// SECTION A
// CROSS-SUBJECT CLASSIFICATION
// 16 TESTS
// ========================================

const subjectCases = [
  {
    subject: "Computer Architecture",
    question:
      "Explain 8086 internal architecture with a neat diagram.",
    concept: "8086 architecture",
    type: "architecture",
  },
  {
    subject: "Operating Systems",
    question:
      "Explain Round Robin scheduling with a diagram.",
    concept: "Round Robin scheduling",
    type: "timing",
  },
  {
    subject: "Digital Electronics",
    question:
      "Explain the full adder with a logic diagram.",
    concept: "Full adder",
    type: "logic",
  },
  {
    subject: "Electrical Engineering",
    question:
      "Explain a bridge rectifier with a circuit diagram.",
    concept: "Bridge rectifier",
    type: "circuit",
  },
  {
    subject: "Data Structures",
    question:
      "Explain binary search tree insertion with a diagram.",
    concept: "Binary search tree",
    type: "data-structure",
  },
  {
    subject: "Communication Systems",
    question:
      "Explain amplitude modulation with a waveform.",
    concept: "Amplitude modulation",
    type: "waveform",
  },
  {
    subject: "Mathematics",
    question:
      "Plot y = sin(x).",
    concept: "Sine function",
    type: "mathematical-graph",
  },
  {
    subject: "Software Engineering",
    question:
      "Explain the login workflow with a diagram.",
    concept: "Login workflow",
    type: "mermaid",
  },
  {
    subject: "Database Management",
    question:
      "Draw an entity relationship diagram for a library.",
    concept: "Library ER model",
    type: "mermaid",
    extra: {
      mermaidType: "entity-relationship",
    },
  },
  {
    subject: "Biology",
    question:
      "Give an overview of human cell structure.",
    concept: "Human cell",
    type: "educational-image",
    context: "overview",
    requirement: "recommended",
    extra: {
      imageCategory: "biological",
    },
  },
  {
    subject: "Anatomy",
    question:
      "Explain human heart anatomy with a labeled diagram.",
    concept: "Human heart",
    type: "reference-image",
    extra: {
      accuracyLevel: "precision-critical",
      referenceQuery:
        "Verified labeled human heart anatomy",
    },
  },
  {
    subject: "Mechanical Engineering",
    question:
      "Give an overview of a four-stroke engine.",
    concept: "Four-stroke engine",
    type: "educational-image",
    context: "overview",
    requirement: "recommended",
    extra: {
      imageCategory: "mechanical",
      imageStyle: "technical-cross-section",
    },
  },
  {
    subject: "Civil Engineering",
    question:
      "Explain how to draw a bridge cross-section.",
    concept: "Bridge cross-section",
    type: "drawing-instructions",
  },
  {
    subject: "Chemistry",
    question:
      "Explain simple distillation apparatus.",
    concept: "Distillation apparatus",
    type: "educational-image",
    requirement: "recommended",
    extra: {
      imageCategory: "chemical",
    },
  },
  {
    subject: "Geography",
    question:
      "Give an overview of volcano structure.",
    concept: "Volcano structure",
    type: "educational-image",
    context: "overview",
    requirement: "recommended",
    extra: {
      imageCategory: "geographical",
    },
  },
  {
    subject: "Physics",
    question:
      "Plot displacement against time for uniform motion.",
    concept: "Uniform motion",
    type: "mathematical-graph",
  },
];

for (const item of subjectCases) {
  test(
    `Cross-subject: ${item.subject}`,
    async () => {
      const result = await runPipeline({
        input: {
          subject: item.subject,
          questionText: item.question,
          marks: 10,
          learningContext:
            item.context ?? "exam-answer",
        },

        plan: createPlan(
          item.concept,
          [
            createVisual(
              item.type,
              item.extra
            ),
          ],
          item.requirement ?? "required"
        ),
      });

      assert.equal(
        result.classification.success,
        true
      );

      assert.equal(
        result.resolution.success,
        true
      );

      assert.equal(
        result.resolution.plan.visuals[0].type,
        item.type
      );

      assert.equal(result.calls, 1);

      assert.ok(
        result.prompts[0].includes(
          item.question
        )
      );
    }
  );
}

// ========================================
// SECTION B
// ALL LEARNING CONTEXTS
// 7 TESTS
// ========================================

for (const context of ACADEMIC_LEARNING_CONTEXTS) {
  test(
    `Learning context: ${context}`,
    async () => {
      const result = await runPipeline({
        input: {
          subject: "Data Structures",
          questionText:
            "Explain binary search trees.",
          marks: 10,
          learningContext: context,
        },

        plan: createPlan(
          "Binary search tree",
          [
            createVisual("data-structure"),
          ],
          "recommended"
        ),
      });

      assert.equal(
        result.classification.success,
        true
      );

      assert.equal(
        result.classification.input
          .learningContext,
        context
      );

      assert.ok(
        result.prompts[0].includes(
          "Learning context:\n" + context
        )
      );

      assert.ok(
        result.prompts[0].includes(
          "Marks-aware learning:\n" +
            (
              context === "exam-answer"
                ? "Yes"
                : "No"
            )
        )
      );

      assert.equal(
        result.resolution.success,
        true
      );
    }
  );
}

// ========================================
// SECTION C
// TEXT-ONLY LEARNING
// 5 TESTS
// ========================================

const textOnlyCases = [
  ["Operating Systems",
    "Define an operating system."],

  ["Computer Science",
    "What is an algorithm?"],

  ["Mathematics",
    "Calculate 15 plus 25."],

  ["Physics",
    "State Newton's first law."],

  ["Chemistry",
    "Define an isotope."],
];

for (const [subject, questionText]
  of textOnlyCases) {

  test(
    `Text-only: ${questionText}`,
    async () => {
      const result = await runPipeline({
        input: {
          subject,
          questionText,
          marks: 2,
        },

        plan: createPlan(
          questionText,
          [],
          "not-needed"
        ),
      });

      assert.equal(
        result.resolution.success,
        true
      );

      assert.equal(
        result.resolution.plan.requirement,
        "not-needed"
      );

      assert.equal(
        result.resolution.plan.visuals.length,
        0
      );

      assert.equal(result.calls, 1);
    }
  );
}

// ========================================
// SECTION D
// MULTIPLE VISUALS
// 4 TESTS
// ========================================

const multiVisualCases = [
  {
    subject: "Computer Architecture",
    question:
      "Explain processor architecture and instruction pipelining.",
    types: ["architecture", "timing"],
  },
  {
    subject: "Electronics",
    question:
      "Explain a bridge rectifier with circuit and output waveform.",
    types: ["circuit", "waveform"],
  },
  {
    subject: "Digital Electronics",
    question:
      "Explain a flip-flop with logic and timing diagrams.",
    types: ["logic", "timing"],
  },
  {
    subject: "Data Structures",
    question:
      "Explain tree traversal and its algorithm.",
    types: ["data-structure", "mermaid"],
  },
];

for (const item of multiVisualCases) {
  test(
    `Multiple visuals: ${item.subject} - ${item.types.join("+")}`,
    async () => {
      const result = await runPipeline({
        input: {
          subject: item.subject,
          questionText: item.question,
          marks: 15,
        },

        plan: createPlan(
          item.question,

          item.types.map((type, index) =>
            createVisual(type, {
              id: `visual-${index + 1}`,
              priority:
                index === 0
                  ? "essential"
                  : "supporting",
            })
          )
        ),
      });

      assert.equal(
        result.resolution.success,
        true
      );

      assert.deepEqual(
        result.resolution.plan.visuals.map(
          (visual) => visual.type
        ),
        item.types
      );
    }
  );
}

// ========================================
// SECTION E
// CAPABILITY FAILURES
// 6 TESTS
// ========================================

const fallbackCases = [
  {
    name: "Architecture unavailable",
    type: "architecture",
    capabilities: {
      ...allCapabilities,
      structuredRenderer: false,
    },
    expected: "drawing-instructions",
  },
  {
    name: "Mermaid unavailable",
    type: "mermaid",
    capabilities: {
      ...allCapabilities,
      mermaidRenderer: false,
    },
    expected: "drawing-instructions",
  },
  {
    name: "Image generation unavailable",
    type: "educational-image",
    capabilities: {
      ...allCapabilities,
      aiImageGeneration: false,
    },
    expected: "reference-image",
  },
  {
    name: "Both image services unavailable",
    type: "educational-image",
    capabilities: {
      ...allCapabilities,
      aiImageGeneration: false,
      trustedReferenceRetrieval: false,
    },
    expected: "drawing-instructions",
  },
  {
    name: "Reference retrieval unavailable",
    type: "reference-image",
    capabilities: {
      ...allCapabilities,
      trustedReferenceRetrieval: false,
    },
    expected: "drawing-instructions",
  },
  {
    name: "All capabilities unavailable",
    type: "architecture",
    capabilities: noCapabilities,
    expected: null,
  },
];

for (const item of fallbackCases) {
  test(
    `Runtime fallback: ${item.name}`,
    async () => {
      const result = await runPipeline({
        input: {
          subject: "Engineering",
          questionText:
            "Explain the concept with a neat diagram.",
          marks: 10,
        },

        plan: createPlan(
          "Engineering concept",
          [createVisual(item.type)]
        ),

        runtimeCapabilities:
          item.capabilities,
      });

      assert.equal(
        result.classification.success,
        true
      );

      if (item.expected === null) {
        assert.equal(
          result.resolution.success,
          false
        );

        assert.equal(
          result.resolution.status,
          "visual-requirement-unfulfilled"
        );

        assert.equal(
          result.resolution.plan,
          null
        );
      } else {
        assert.equal(
          result.resolution.success,
          true
        );

        assert.equal(
          result.resolution.plan.visuals[0].type,
          item.expected
        );
      }

      assert.ok(
        result.resolution.notices.length > 0
      );

      assert.equal(
        result.resolution.continueExplanation,
        true
      );
    }
  );
}

// ========================================
// SECTION F
// VALIDATION AND REPAIR
// 8 TESTS
// ========================================

const requiredInput = {
  subject: "Computer Architecture",
  questionText:
    "Explain processor architecture with a neat diagram.",
  marks: 10,
};

const validPlan = createPlan(
  "Processor architecture",
  [createVisual("architecture")]
);

const invalidCases = [
  {
    name: "Invalid JSON",
    response: "not valid JSON",
  },
  {
    name: "Unsupported visual type",
    response: createPlan(
      "Invalid visual",
      [createVisual("unsupported-type")]
    ),
  },
  {
    name: "Duplicate visual identifiers",
    response: createPlan(
      "Duplicate identifiers",
      [
        createVisual("architecture"),
        createVisual("timing"),
      ]
    ),
  },
  {
    name: "Too many visuals",
    response: createPlan(
      "Excessive visuals",

      Array.from(
        { length: 5 },
        (_, index) =>
          createVisual("architecture", {
            id: `visual-${index + 1}`,
          })
      )
    ),
  },
  {
    name: "Precision-critical AI image",
    response: createPlan(
      "Precision-critical concept",
      [
        createVisual("educational-image", {
          accuracyLevel: "precision-critical",
        }),
      ]
    ),
  },
  {
    name: "Unexpected output property",
    response: {
      ...validPlan,
      unexpectedProperty: true,
    },
  },
  {
    name: "Required plan without visuals",
    response: createPlan(
      "Missing visual",
      []
    ),
  },
  {
    name: "Incorrect essential priority",
    response: createPlan(
      "Missing essential visual",
      [
        createVisual("architecture", {
          priority: "optional",
        }),
      ]
    ),
  },
];

for (const item of invalidCases) {
  test(
    `Automatic repair: ${item.name}`,
    async () => {
      const result = await runPipeline({
        input: requiredInput,

        responses: [
          item.response,
          validPlan,
        ],
      });

      assert.equal(
        result.classification.success,
        true
      );

      assert.equal(
        result.classification.repaired,
        true
      );

      assert.equal(result.calls, 2);

      assert.ok(
        result.prompts[1].includes(
          "CLASSIFICATION CORRECTION"
        )
      );

      assert.equal(
        result.resolution.success,
        true
      );
    }
  );
}

// ========================================
// SECTION G
// STUDENT PREFERENCES AND FAILURES
// 4 TESTS
// ========================================

test("Explicit text-only request is respected", async () => {
  const result = await runPipeline({
    input: {
      ...requiredInput,
      questionText:
        "Explain processor architecture without diagrams.",
    },

    plan: validPlan,
  });

  assert.equal(
    result.resolution.status,
    "text-only-preference"
  );

  assert.equal(
    result.resolution.plan,
    null
  );
});

test("Conflicting visual preferences are disclosed", async () => {
  const result = await runPipeline({
    input: {
      ...requiredInput,
      questionText:
        "Draw a diagram but use no diagrams.",
    },

    plan: validPlan,
  });

  assert.equal(
    result.resolution.status,
    "visual-requirement-unresolved"
  );

  assert.ok(
    result.resolution.notices.length > 0
  );
});

test("Provider failure preserves explicit visual intent", async () => {
  const result = await runPipeline({
    input: requiredInput,

    responses: [
      new Error("Simulated provider failure"),
    ],
  });

  assert.equal(
    result.classification.success,
    false
  );

  assert.equal(
    result.resolution.status,
    "drawing-instructions-requested"
  );

  assert.equal(result.calls, 1);
});

test("Repeated invalid responses stop at configured limit", async () => {
  const result = await runPipeline({
    input: requiredInput,

    responses: [
      "invalid response",
      "still invalid",
    ],

    maximumAttempts: 2,
  });

  assert.equal(
    result.classification.success,
    false
  );

  assert.equal(result.calls, 2);

  assert.equal(
    result.resolution.continueExplanation,
    true
  );

  assert.equal(
    result.resolution.status,
    "drawing-instructions-requested"
  );
});

