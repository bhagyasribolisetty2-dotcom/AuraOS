
import {
  DEFAULT_IMPORTANCE_CONFIG,
} from "../types/importantQuestion";

import type {
  ImportanceWeights,
  ImportanceFactors,
  ImportancePriority,
  ImportanceScoringConfig,
  ImportanceScoreBreakdown,
  ImportantQuestionMarksCategory,
} from "../types/importantQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const IMPORTANCE_SCORING_VERSION =
  "1.0.0";

const MINIMUM_EVIDENCE_COVERAGE = 50;

type FactorKey = keyof ImportanceWeights;

const FACTOR_KEYS: FactorKey[] = [
  "repetitionFrequency",
  "marksWeightage",
  "recency",
  "topicCoverage",
  "moduleFrequency",
];

const FACTOR_LABELS: Record<
  FactorKey,
  string
> = {
  repetitionFrequency:
    "Historical repetition frequency",

  marksWeightage:
    "Marks weightage",

  recency:
    "Recent examination appearances",

  topicCoverage:
    "Historical topic coverage",

  moduleFrequency:
    "Historical module frequency",
};

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface ImportanceFactorInput {

  uniquePaperCount: number;

  totalPapers: number;

  averageMarks: number | null;

  maximumObservedMarks: number | null;

  latestAppearanceYear: number | null;

  referenceYear: number | null;

  topicPaperCount: number | null;

  modulePaperCount: number | null;
}

// ========================================
// NUMBER UTILITIES
// ========================================

function roundNumber(
  value: number,
  decimals = 2
): number {

  const multiplier =
    10 ** decimals;

  return (
    Math.round(value * multiplier) /
    multiplier
  );
}

function clampScore(
  value: number
): number {

  return Math.max(
    0,
    Math.min(100, value)
  );
}

function isValidNumber(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function isValidCount(
  value: unknown
): value is number {

  return (
    isValidNumber(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isValidYear(
  value: unknown
): value is number {

  return (
    isValidCount(value) &&
    value >= 1900 &&
    value <= 9999
  );
}

// ========================================
// VALIDATE SCORING CONFIGURATION
// ========================================

export function validateImportanceConfig(
  config: ImportanceScoringConfig
): void {

  let totalWeight = 0;

  for (const key of FACTOR_KEYS) {

    const weight =
      config.weights[key];

    if (
      !isValidNumber(weight) ||
      weight < 0 ||
      weight > 1
    ) {

      throw new Error(
        `Invalid importance weight: ${key}.`
      );
    }

    totalWeight += weight;
  }

  if (
    Math.abs(totalWeight - 1) > 0.000001
  ) {

    throw new Error(
      "Importance scoring weights must total 1."
    );
  }

  const thresholds = [
    config.veryHighThreshold,
    config.highThreshold,
    config.mediumThreshold,
  ];

  if (
    thresholds.some(
      (value) =>
        !isValidNumber(value) ||
        value < 0 ||
        value > 100
    )
  ) {

    throw new Error(
      "Priority thresholds must be between 0 and 100."
    );
  }

  if (
    config.veryHighThreshold <=
      config.highThreshold ||

    config.highThreshold <=
      config.mediumThreshold
  ) {

    throw new Error(
      "Importance priority thresholds must be in descending order."
    );
  }

  if (
    !isValidNumber(
      config.shortAnswerMaximumMarks
    ) ||

    !isValidNumber(
      config.mediumAnswerMaximumMarks
    ) ||

    config.shortAnswerMaximumMarks <= 0 ||

    config.mediumAnswerMaximumMarks <=
      config.shortAnswerMaximumMarks
  ) {

    throw new Error(
      "Invalid marks classification thresholds."
    );
  }
}

// ========================================
// VALIDATE SOURCE FACTOR INPUT
// ========================================

function validateFactorInput(
  input: ImportanceFactorInput
): void {

  if (
    !isValidCount(input.totalPapers) ||

    !isValidCount(input.uniquePaperCount) ||

    input.uniquePaperCount >
      input.totalPapers
  ) {

    throw new Error(
      "Invalid examination paper counts."
    );
  }

  const coverageCounts = [
    input.topicPaperCount,
    input.modulePaperCount,
  ];

  for (const count of coverageCounts) {

    if (count === null) {
      continue;
    }

    if (
      !isValidCount(count) ||
      count > input.totalPapers
    ) {

      throw new Error(
        "Invalid syllabus coverage paper count."
      );
    }
  }

  if (
    input.topicPaperCount !== null &&

    input.modulePaperCount !== null &&

    input.topicPaperCount >
      input.modulePaperCount
  ) {

    throw new Error(
      "Topic coverage cannot exceed its module coverage."
    );
  }
}

// ========================================
// REPETITION FREQUENCY SCORE
// ========================================

export function calculateFrequencyScore(
  uniquePaperCount: number,
  totalPapers: number
): number | null {

  if (
    !isValidCount(uniquePaperCount) ||

    !isValidCount(totalPapers) ||

    uniquePaperCount > totalPapers
  ) {

    throw new Error(
      "Invalid repetition frequency counts."
    );
  }

  // One uploaded paper is insufficient
  // to establish cross-paper repetition.

  if (totalPapers < 2) {

    return null;
  }

  const additionalAppearances =
    Math.max(
      0,
      uniquePaperCount - 1
    );

  const possibleAdditionalAppearances =
    totalPapers - 1;

  return roundNumber(
    clampScore(
      additionalAppearances /
      possibleAdditionalAppearances *
      100
    )
  );
}

// ========================================
// MARKS WEIGHTAGE SCORE
// ========================================

export function calculateMarksScore(
  averageMarks: number | null,

  maximumObservedMarks: number | null
): number | null {

  if (
    !isValidNumber(averageMarks) ||

    !isValidNumber(maximumObservedMarks) ||

    averageMarks < 0 ||

    maximumObservedMarks <= 0
  ) {

    return null;
  }

  if (
    averageMarks > maximumObservedMarks
  ) {

    throw new Error(
      "Average marks exceed the maximum observed question marks."
    );
  }

  return roundNumber(
    clampScore(
      averageMarks /
      maximumObservedMarks *
      100
    )
  );
}

// ========================================
// EXAMINATION RECENCY SCORE
// ========================================

export function calculateRecencyScore(
  latestAppearanceYear: number | null,

  referenceYear: number | null
): number | null {

  if (
    !isValidYear(latestAppearanceYear) ||

    !isValidYear(referenceYear)
  ) {

    return null;
  }

  if (
    latestAppearanceYear > referenceYear
  ) {

    throw new Error(
      "Question appearance year exceeds the reference year."
    );
  }

  const yearDifference =
    referenceYear -
    latestAppearanceYear;

  // Each additional year reduces
  // the score by 20 points.

  return roundNumber(
    clampScore(
      100 - yearDifference * 20
    )
  );
}

// ========================================
// COVERAGE SCORE
// ========================================

export function calculateCoverageScore(
  paperCount: number | null,

  totalPapers: number
): number | null {

  if (paperCount === null) {

    return null;
  }

  if (
    !isValidCount(paperCount) ||

    !isValidCount(totalPapers) ||

    paperCount > totalPapers
  ) {

    throw new Error(
      "Invalid historical coverage counts."
    );
  }

  if (totalPapers < 2) {

    return null;
  }

  return roundNumber(
    clampScore(
      paperCount /
      totalPapers *
      100
    )
  );
}

// ========================================
// BUILD FACTOR SCORES
// ========================================

export function calculateImportanceFactors(
  input: ImportanceFactorInput
): ImportanceFactors {

  validateFactorInput(input);

  return {

    repetitionFrequency:
      calculateFrequencyScore(
        input.uniquePaperCount,
        input.totalPapers
      ),

    marksWeightage:
      calculateMarksScore(
        input.averageMarks,
        input.maximumObservedMarks
      ),

    recency:
      calculateRecencyScore(
        input.latestAppearanceYear,
        input.referenceYear
      ),

    topicCoverage:
      calculateCoverageScore(
        input.topicPaperCount,
        input.totalPapers
      ),

    moduleFrequency:
      calculateCoverageScore(
        input.modulePaperCount,
        input.totalPapers
      ),
  };
}

// ========================================
// CLASSIFY IMPORTANCE PRIORITY
// ========================================

export function classifyImportancePriority(
  score: number | null,

  config: ImportanceScoringConfig =
    DEFAULT_IMPORTANCE_CONFIG
): ImportancePriority | null {

  validateImportanceConfig(config);

  if (score === null) {

    return null;
  }

  if (
    !isValidNumber(score) ||
    score < 0 ||
    score > 100
  ) {

    throw new Error(
      "Importance score must be between 0 and 100."
    );
  }

  if (
    score >= config.veryHighThreshold
  ) {

    return "very-high";
  }

  if (
    score >= config.highThreshold
  ) {

    return "high";
  }

  if (
    score >= config.mediumThreshold
  ) {

    return "medium";
  }

  return "low";
}

// ========================================
// CLASSIFY QUESTION MARKS
// ========================================

export function classifyQuestionMarks(
  marks: number | null,

  config: ImportanceScoringConfig =
    DEFAULT_IMPORTANCE_CONFIG
): ImportantQuestionMarksCategory {

  validateImportanceConfig(config);

  if (
    !isValidNumber(marks) ||
    marks <= 0
  ) {

    return "unknown";
  }

  if (
    marks <=
    config.shortAnswerMaximumMarks
  ) {

    return "short-answer";
  }

  if (
    marks <=
    config.mediumAnswerMaximumMarks
  ) {

    return "medium-answer";
  }

  return "long-answer";
}

// ========================================
// VALIDATE FACTOR SCORES
// ========================================

function validateFactors(
  factors: ImportanceFactors
): void {

  for (const key of FACTOR_KEYS) {

    const score =
      factors[key];

    if (score === null) {

      continue;
    }

    if (
      !isValidNumber(score) ||
      score < 0 ||
      score > 100
    ) {

      throw new Error(
        `Invalid factor score: ${key}.`
      );
    }
  }
}

// ========================================
// WEIGHTED IMPORTANCE SCORING
// ========================================

export function calculateImportanceScore(
  factors: ImportanceFactors,

  config: ImportanceScoringConfig =
    DEFAULT_IMPORTANCE_CONFIG

): ImportanceScoreBreakdown {

  validateImportanceConfig(config);

  validateFactors(factors);

  const weights: ImportanceWeights = {
    ...config.weights,
  };

  const effectiveWeights: ImportanceWeights = {
    repetitionFrequency: 0,
    marksWeightage: 0,
    recency: 0,
    topicCoverage: 0,
    moduleFrequency: 0,
  };

  const weightedScores: ImportanceFactors = {
    repetitionFrequency: null,
    marksWeightage: null,
    recency: null,
    topicCoverage: null,
    moduleFrequency: null,
  };

  const missingFactors: string[] = [];

  const explanation: string[] = [];

  let availableWeight = 0;

  for (const key of FACTOR_KEYS) {

    if (weights[key] === 0) {

      continue;
    }

    if (factors[key] === null) {

      missingFactors.push(
        FACTOR_LABELS[key]
      );

      continue;
    }

    availableWeight += weights[key];
  }

  const evidenceCoverage =
    roundNumber(
      availableWeight * 100
    );

  let totalScore = 0;

  if (availableWeight > 0) {

    for (const key of FACTOR_KEYS) {

      const score =
        factors[key];

      if (
        score === null ||
        weights[key] === 0
      ) {

        continue;
      }

      const effectiveWeight =
        weights[key] /
        availableWeight;

      effectiveWeights[key] =
        effectiveWeight;

      const contribution =
        score * effectiveWeight;

      weightedScores[key] =
        roundNumber(contribution);

      totalScore += contribution;

      explanation.push(
        `${FACTOR_LABELS[key]}: ` +
        `${roundNumber(score)}/100, ` +
        `contributing ` +
        `${roundNumber(contribution)} points.`
      );
    }
  }

  // Suppress ranking when the available
  // evidence is insufficient.

  const finalScore =
    evidenceCoverage >=
      MINIMUM_EVIDENCE_COVERAGE

      ? roundNumber(
          clampScore(totalScore)
        )

      : null;

  if (missingFactors.length > 0) {

    explanation.push(
      "Unavailable factors: " +
      missingFactors.join(", ") +
      "."
    );

    explanation.push(
      "Available factor weights were " +
      "redistributed proportionally."
    );
  }

  if (finalScore === null) {

    explanation.push(
      "Insufficient scoring evidence. " +
      `At least ${MINIMUM_EVIDENCE_COVERAGE}% ` +
      "evidence coverage is required."
    );

  } else {

    explanation.push(
      `Final importance score: ` +
      `${finalScore}/100.`
    );
  }

  explanation.push(
    "The importance score represents " +
    "historical study priority, not the " +
    "probability of a future examination question."
  );

  return {

    factors: {
      ...factors,
    },

    weights,

    effectiveWeights,

    weightedScores,

    finalScore,

    evidenceCoverage,

    priority:
      classifyImportancePriority(
        finalScore,
        config
      ),

    missingFactors,

    explanation,
  };
}

// ========================================
// MAIN QUESTION SCORING FUNCTION
// ========================================

export function scoreImportantQuestion(
  input: ImportanceFactorInput,

  config: ImportanceScoringConfig =
    DEFAULT_IMPORTANCE_CONFIG
): ImportanceScoreBreakdown {

  const factors =
    calculateImportanceFactors(
      input
    );

  return calculateImportanceScore(
    factors,
    config
  );
}
