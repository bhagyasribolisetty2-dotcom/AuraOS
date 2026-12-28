
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Learning context configuration and
 * intelligent visual learning guidance.
 */

import {
  isValidDiagramSelectionMarks,
  getRecommendedDiagramComplexity,
} from "./academicDiagramSelectionContracts.mjs";

import {
  getRecommendedVisualBudget,
  ACADEMIC_VISUAL_LIMITS,
} from "./academicVisualSelectionContracts.mjs";

// ========================================
// SUPPORTED LEARNING CONTEXTS
// ========================================

export const ACADEMIC_LEARNING_CONTEXTS =
  Object.freeze([
    "exam-answer",
    "overview",
    "concept-explanation",
    "revision",
    "chat",
    "quiz-explanation",
    "dsa-learning",
  ]);

export const DEFAULT_LEARNING_CONTEXT =
  "exam-answer";

// ========================================
// LEARNING CONTEXT PROFILES
// ========================================

const LEARNING_CONTEXT_PROFILES =
  Object.freeze({
    "exam-answer": Object.freeze({
      recommendedVisuals: 2,
      complexity: "moderate",
      marksAware: true,
      guidance: [
        "Prepare an examination-oriented visual plan.",
        "Respect the question requirements and marks.",
        "Select accurate, reproducible academic diagrams.",
        "Avoid unnecessary illustrations.",
      ].join(" "),
    }),

    overview: Object.freeze({
      recommendedVisuals: 2,
      complexity: "moderate",
      marksAware: false,
      guidance: [
        "Provide a clear introduction to the entire concept.",
        "Identify important structures and relationships.",
        "Include meaningful diagrams even when not explicitly requested.",
        "Use educational illustrations when they improve understanding.",
        "Prefer clarity over excessive technical detail.",
        "Avoid decorative or repetitive images.",
      ].join(" "),
    }),

    "concept-explanation": Object.freeze({
      recommendedVisuals: 3,
      complexity: "detailed",
      marksAware: false,
      guidance: [
        "Support deep conceptual understanding.",
        "Explain internal structures, processes and relationships.",
        "Select complementary diagrams when necessary.",
        "Use step-by-step visuals for complex operations.",
        "Include educational images when structured diagrams are insufficient.",
        "Connect every visual to the explanation.",
      ].join(" "),
    }),

    revision: Object.freeze({
      recommendedVisuals: 1,
      complexity: "simple",
      marksAware: false,
      guidance: [
        "Support fast and effective revision.",
        "Prefer concise, memorable academic diagrams.",
        "Highlight essential components and relationships.",
        "Avoid unnecessary detail and decorative images.",
      ].join(" "),
    }),

    chat: Object.freeze({
      recommendedVisuals: 1,
      complexity: "moderate",
      marksAware: false,
      guidance: [
        "Understand the student's conversational request.",
        "Include visuals when they meaningfully improve the explanation.",
        "Do not require the student to explicitly request a diagram.",
        "Avoid visuals for greetings and simple factual questions.",
        "Use text alone when it is sufficient.",
      ].join(" "),
    }),

    "quiz-explanation": Object.freeze({
      recommendedVisuals: 1,
      complexity: "moderate",
      marksAware: false,
      guidance: [
        "Help the student understand the correct answer.",
        "Use diagrams to clarify important relationships.",
        "Select visuals that address common misconceptions.",
        "Do not generate unrelated illustrations.",
        "Do not reveal answers to unanswered quiz questions.",
      ].join(" "),
    }),

    "dsa-learning": Object.freeze({
      recommendedVisuals: 3,
      complexity: "detailed",
      marksAware: false,
      guidance: [
        "Explain algorithms and data structures visually.",
        "Show meaningful intermediate operation states.",
        "Represent nodes, pointers, indices and memory accurately.",
        "Use step-by-step diagrams for insertion, deletion, searching and sorting.",
        "Use mathematical graphs when explaining complexity.",
        "Avoid redundant representations.",
      ].join(" "),
    }),
  });

// ========================================
// GENERAL VISUAL LEARNING RULES
// ========================================

export const UNIVERSAL_VISUAL_LEARNING_RULES =
  Object.freeze([
    "Visuals must provide genuine academic or educational value.",

    "Students do not need to explicitly request diagrams when visuals clearly improve understanding.",

    "Select the representation that matches the actual concept.",

    "Prefer precise structured diagrams for technical relationships.",

    "Use educational images when spatial, biological, anatomical or mechanical details require illustration.",

    "Prefer verified references for precision-critical illustrations when available.",

    "Do not generate decorative images merely to make an answer attractive.",

    "Avoid repeating the same visual information.",

    "Every selected visual must have a clear educational purpose.",

    "Place visuals near the relevant explanation during final answer assembly.",

    "Use drawing instructions when appropriate visual capabilities are unavailable.",

    "Use text-only explanations when visuals do not improve understanding.",

    "Respect capability availability and resource limits.",

    "Do not invent scientific or technical details.",
  ]);

// ========================================
// VALIDATE LEARNING CONTEXT
// ========================================

export function isAcademicLearningContext(
  value
) {
  return (
    typeof value === "string" &&
    ACADEMIC_LEARNING_CONTEXTS.includes(value)
  );
}

// ========================================
// NORMALIZE LEARNING CONTEXT
// ========================================

export function normalizeAcademicLearningContext(
  value
) {
  if (
    value === undefined ||
    value === null
  ) {
    return DEFAULT_LEARNING_CONTEXT;
  }

  if (!isAcademicLearningContext(value)) {
    throw new Error(
      "Unsupported academic learning context."
    );
  }

  return value;
}

// ========================================
// GET LEARNING CONTEXT PROFILE
// ========================================

export function getLearningContextProfile(
  learningContext =
    DEFAULT_LEARNING_CONTEXT,
  marks = null
) {
  const context =
    normalizeAcademicLearningContext(
      learningContext
    );

  if (
    !isValidDiagramSelectionMarks(marks)
  ) {
    throw new Error(
      "Invalid marks for learning context."
    );
  }

  const profile =
    LEARNING_CONTEXT_PROFILES[context];

  const baseBudget =
    getRecommendedVisualBudget(
      profile.marksAware ? marks : null
    );

  const recommendedVisuals =
    profile.marksAware
      ? baseBudget.recommendedTotal
      : profile.recommendedVisuals;

  const complexity =
    profile.marksAware
      ? getRecommendedDiagramComplexity(
          marks
        )
      : profile.complexity;

  return {
    learningContext: context,

    marksAware: profile.marksAware,

    recommendedVisuals: Math.min(
      recommendedVisuals,
      ACADEMIC_VISUAL_LIMITS
        .maximumVisualsPerAnswer
    ),

    recommendedComplexity: complexity,

    maximumVisuals:
      baseBudget.maximumTotal,

    maximumGeneratedImages:
      baseBudget.maximumGeneratedImages,

    maximumReferenceImages:
      baseBudget.maximumReferenceImages,

    guidance: profile.guidance,
  };
}

// ========================================
// BUILD LEARNING CONTEXT GUIDANCE
// ========================================

export function buildLearningContextGuidance(
  learningContext =
    DEFAULT_LEARNING_CONTEXT,
  marks = null
) {
  const profile =
    getLearningContextProfile(
      learningContext,
      marks
    );

  const rules =
    UNIVERSAL_VISUAL_LEARNING_RULES
      .map(
        (rule, index) =>
          `${index + 1}. ${rule}`
      )
      .join("\n");

  return `
========================================
UNIVERSAL ACADEMIC LEARNING CONTEXT
========================================

Learning context:
${profile.learningContext}

Marks-aware learning:
${profile.marksAware ? "Yes" : "No"}

Recommended visual count:
${profile.recommendedVisuals}

Recommended visual complexity:
${profile.recommendedComplexity}

Maximum total visuals:
${profile.maximumVisuals}

Maximum generated images:
${profile.maximumGeneratedImages}

Maximum reference images:
${profile.maximumReferenceImages}

Context-specific guidance:

${profile.guidance}

Universal visual learning rules:

${rules}

The recommended visual count is not
a mandatory minimum.

Select zero visuals when appropriate.

For non-examination learning contexts,
do not restrict learning depth solely
according to examination marks.

Follow the visual classification output
schema and available capabilities.

Do not generate actual diagrams or
images during classification.

`.trim();
}

// ========================================
// GET LEARNING CONTEXT CONTRACT
// ========================================

export function getAcademicLearningContextContract() {
  return {
    defaultContext:
      DEFAULT_LEARNING_CONTEXT,

    supportedContexts: [
      ...ACADEMIC_LEARNING_CONTEXTS,
    ],

    universalRules: [
      ...UNIVERSAL_VISUAL_LEARNING_RULES,
    ],

    profiles:
      ACADEMIC_LEARNING_CONTEXTS.map(
        (context) =>
          getLearningContextProfile(
            context
          )
      ),
  };
}
