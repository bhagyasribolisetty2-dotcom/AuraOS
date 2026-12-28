
import {
  DEFAULT_IMPORTANCE_CONFIG,
} from "../types/importantQuestion";

import type {
  ImportantQuestion,
  ImportanceScoringConfig,
  ImportantQuestionAnalysisProgress,
} from "../types/importantQuestion";

import {
  scoreImportantQuestion,
  classifyQuestionMarks,
  validateImportanceConfig,
} from "./importantQuestionScoringService";

import type {
  ImportanceFactorInput,
} from "./importantQuestionScoringService";

import {
  createTopicEvidenceKey,
} from "./importantQuestionService";

import type {
  ImportantQuestionCandidate,
  ImportantQuestionPreparationResult,
  HistoricalQuestionEvidence,
} from "./importantQuestionService";

// ========================================
// CONFIGURATION
// ========================================

export const IMPORTANCE_RANKING_VERSION =
  "1.0.0";

const MAX_RANKING_CANDIDATES = 1000;

const REVIEW_EVIDENCE_THRESHOLD = 75;

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface ImportantQuestionRankingOptions {

  configuration?: ImportanceScoringConfig;

  signal?: AbortSignal;

  onProgress?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void;
}

export interface ImportantQuestionRankingResult {

  questions: ImportantQuestion[];

  configuration: ImportanceScoringConfig;

  warnings: string[];

  generatedAt: string;

  algorithmVersion: string;

  statistics: {

    totalQuestions: number;

    scoredQuestions: number;

    unscoredQuestions: number;

    repeatedQuestions: number;

    individualQuestions: number;

    veryHighPriorityQuestions: number;

    highPriorityQuestions: number;

    mediumPriorityQuestions: number;

    lowPriorityQuestions: number;

    questionsRequiringReview: number;

    averageImportanceScore: number | null;

    highestImportanceScore: number | null;
  };
}

// ========================================
// CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Important question ranking cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// NUMBER HELPERS
// ========================================

function roundNumber(
  value: number
): number {

  return Math.round(value * 100) / 100;
}

// ========================================
// COPY SCORING CONFIGURATION
// ========================================

function copyConfiguration(

  configuration: ImportanceScoringConfig

): ImportanceScoringConfig {

  return {

    ...configuration,

    weights: {
      ...configuration.weights,
    },
  };
}

// ========================================
// VALIDATE PREPARATION RESULT
// ========================================

function validatePreparation(

  preparation: ImportantQuestionPreparationResult

): void {

  const {
    subjectId,
    questions,
    candidates,
    evidence,
  } = preparation;

  if (!subjectId.trim()) {

    throw new Error(
      "A valid subject is required."
    );
  }

  if (
    questions.length === 0 ||
    candidates.length === 0
  ) {

    throw new Error(
      "No examination questions are available for ranking."
    );
  }

  if (
    candidates.length > MAX_RANKING_CANDIDATES
  ) {

    throw new Error(
      "The importance ranking limit has been exceeded."
    );
  }

  if (
    evidence.totalSourceQuestions !==
      questions.length
  ) {

    throw new Error(
      "Historical evidence contains an inconsistent question count."
    );
  }

  const paperIds = new Set(
    questions.map(
      (question) => question.paperId
    )
  );

  if (
    evidence.totalPapers !== paperIds.size
  ) {

    throw new Error(
      "Historical evidence contains an inconsistent paper count."
    );
  }

  const questionMap = new Map(
    questions.map(
      (question) => [
        question.id,
        question,
      ]
    )
  );

  if (
    questionMap.size !== questions.length ||
    questions.some(
      (question) =>
        !question.id ||
        question.subjectId !== subjectId
    )
  ) {

    throw new Error(
      "Invalid or duplicate source questions detected."
    );
  }

  const candidateIds =
    new Set<string>();

  const occurrenceIds =
    new Set<string>();

  for (const candidate of candidates) {

    if (

      !candidate.id ||

      candidateIds.has(candidate.id) ||

      candidate.subjectId !== subjectId ||

      !candidate.questionText.trim() ||

      candidate.occurrences.length === 0 ||

      candidate.occurrenceCount !==
        candidate.occurrences.length

    ) {

      throw new Error(
        "An invalid importance ranking candidate was detected."
      );
    }

    candidateIds.add(candidate.id);

    if (

      candidate.source === "individual" &&

      (
        candidate.occurrences.length !== 1 ||
        candidate.repeatedGroupId !== null ||
        candidate.repetitionType !== null
      )

    ) {

      throw new Error(
        "An individual question candidate is inconsistent."
      );
    }

    if (

      candidate.source === "repeated" &&

      (
        candidate.occurrences.length < 2 ||
        !candidate.repeatedGroupId ||
        !candidate.repetitionType
      )

    ) {

      throw new Error(
        "A repeated question candidate is inconsistent."
      );
    }

    const candidatePaperIds =
      new Set<string>();

    for (
      const occurrence of candidate.occurrences
    ) {

      const current =
        questionMap.get(occurrence.id);

      if (

        !current ||

        occurrenceIds.has(occurrence.id) ||

        occurrence.subjectId !== subjectId ||

        occurrence.paperId !== current.paperId ||

        occurrence.questionText !==
          current.questionText ||

        occurrence.marks !== current.marks ||

        occurrence.moduleId !== current.moduleId ||

        occurrence.topicId !== current.topicId ||

        occurrence.extractionRunId !==
          current.extractionRunId ||

        occurrence.mappingRunId !==
          current.mappingRunId

      ) {

        throw new Error(
          "A candidate contains invalid, duplicate " +
          "or outdated question occurrences."
        );
      }

      occurrenceIds.add(occurrence.id);

      candidatePaperIds.add(
        occurrence.paperId
      );
    }

    if (

      candidate.uniquePaperCount !==
        candidatePaperIds.size ||

      candidate.uniquePaperCount >
        evidence.totalPapers

    ) {

      throw new Error(
        "A candidate contains invalid historical paper counts."
      );
    }
  }

  if (
    occurrenceIds.size !== questions.length
  ) {

    throw new Error(
      "Some extracted questions are missing from the ranking candidates."
    );
  }
}

// ========================================
// GET HISTORICAL COVERAGE
// ========================================

function getCoverageCount(

  counts: Record<string, number>,

  key: string | null

): number | null {

  if (!key) {

    return null;
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      counts,
      key
    )
  ) {

    return null;
  }

  const count = counts[key];

  if (

    !Number.isInteger(count) ||

    count < 0

  ) {

    throw new Error(
      "Invalid historical coverage evidence."
    );
  }

  return count;
}

// ========================================
// BUILD SCORING INPUT
// ========================================

function buildScoringInput(

  candidate: ImportantQuestionCandidate,

  evidence: HistoricalQuestionEvidence

): ImportanceFactorInput {

  const modulePaperCount =
    getCoverageCount(

      evidence.modulePaperCounts,

      candidate.moduleId
    );

  const topicKey =

    candidate.moduleId &&
    candidate.topicId

      ? createTopicEvidenceKey(

          candidate.moduleId,

          candidate.topicId
        )

      : null;

  const topicPaperCount =
    getCoverageCount(

      evidence.topicPaperCounts,

      topicKey
    );

  return {

    uniquePaperCount:
      candidate.uniquePaperCount,

    totalPapers:
      evidence.totalPapers,

    averageMarks:
      candidate.averageMarks,

    maximumObservedMarks:
      evidence.maximumObservedMarks,

    latestAppearanceYear:
      candidate.latestAppearanceYear,

    referenceYear:
      evidence.latestYear,

    topicPaperCount,

    modulePaperCount,
  };
}

// ========================================
// BUILD QUESTION EXPLANATION
// ========================================

function buildExplanation(

  candidate: ImportantQuestionCandidate,

  scoringInput: ImportanceFactorInput,

  score: number | null,

  evidenceCoverage: number,

  requiresReview: boolean

): string {

  const explanations: string[] = [];

  if (candidate.source === "repeated") {

    explanations.push(
      `This question group contains ` +
      `${candidate.occurrenceCount} occurrence(s) ` +
      `across ${candidate.uniquePaperCount} uploaded paper(s).`
    );

  } else {

    explanations.push(
      "This is an individual question outside " +
      "the available repeated question groups."
    );
  }

  if (candidate.averageMarks !== null) {

    explanations.push(
      `Average historical marks: ` +
      `${candidate.averageMarks}.`
    );
  }

  if (
    candidate.latestAppearanceYear !== null
  ) {

    explanations.push(
      `Latest recorded appearance: ` +
      `${candidate.latestAppearanceYear}.`
    );
  }

  if (
    scoringInput.topicPaperCount !== null
  ) {

    explanations.push(
      `Its topic appears in ` +
      `${scoringInput.topicPaperCount} ` +
      `of ${scoringInput.totalPapers} analysed papers.`
    );
  }

  if (
    scoringInput.modulePaperCount !== null
  ) {

    explanations.push(
      `Its module appears in ` +
      `${scoringInput.modulePaperCount} ` +
      `of ${scoringInput.totalPapers} analysed papers.`
    );
  }

  if (score !== null) {

    explanations.push(
      `Calculated study importance: ${score}/100.`
    );

  } else {

    explanations.push(
      "Available historical information is " +
      "insufficient to calculate a reliable study score."
    );
  }

  explanations.push(
    `Scoring evidence coverage: ${evidenceCoverage}%.`
  );

  if (requiresReview) {

    explanations.push(
      "Review the source information before relying " +
      "on this recommendation."
    );
  }

  if (candidate.explanation.trim()) {

    explanations.push(
      candidate.explanation
    );
  }

  return explanations.join(" ");
}

// ========================================
// RANK INDIVIDUAL CANDIDATE
// ========================================

function rankCandidate(

  candidate: ImportantQuestionCandidate,

  evidence: HistoricalQuestionEvidence,

  configuration: ImportanceScoringConfig,

  generatedAt: string

): ImportantQuestion {

  const scoringInput =
    buildScoringInput(

      candidate,

      evidence
    );

  const scoreBreakdown =
    scoreImportantQuestion(

      scoringInput,

      configuration
    );

  const marksCategory =
    classifyQuestionMarks(

      candidate.averageMarks,

      configuration
    );

  const requiresReview =

    candidate.requiresReview ||

    scoreBreakdown.finalScore === null ||

    scoreBreakdown.evidenceCoverage <
      REVIEW_EVIDENCE_THRESHOLD ||

    candidate.averageMarks === null ||

    candidate.moduleId === null;

  return {

    ...candidate,

    marksCategory,

    importanceScore:
      scoreBreakdown.finalScore,

    priority:
      scoreBreakdown.priority,

    scoreBreakdown,

    requiresReview,

    explanation:
      buildExplanation(

        candidate,

        scoringInput,

        scoreBreakdown.finalScore,

        scoreBreakdown.evidenceCoverage,

        requiresReview
      ),

    generatedAt,
  };
}

// ========================================
// SORT RANKED QUESTIONS
// ========================================

export function sortImportantQuestions(

  questions: ImportantQuestion[]

): ImportantQuestion[] {

  return [...questions].sort(

    (first, second) => {

      // Scored questions appear before
      // questions with insufficient evidence.

      const firstScored =
        first.importanceScore !== null;

      const secondScored =
        second.importanceScore !== null;

      if (firstScored !== secondScored) {

        return (
          Number(secondScored) -
          Number(firstScored)
        );
      }

      // Review-free questions are recommended
      // before flagged questions.

      if (
        first.requiresReview !==
        second.requiresReview
      ) {

        return (
          Number(first.requiresReview) -
          Number(second.requiresReview)
        );
      }

      // Higher importance scores appear first.

      const scoreDifference =

        (second.importanceScore ?? -1) -

        (first.importanceScore ?? -1);

      if (scoreDifference !== 0) {

        return scoreDifference;
      }

      // Prefer stronger evidence when scores tie.

      const evidenceDifference =

        second.scoreBreakdown.evidenceCoverage -

        first.scoreBreakdown.evidenceCoverage;

      if (evidenceDifference !== 0) {

        return evidenceDifference;
      }

      // Prefer more distinct historical papers.

      if (

        first.uniquePaperCount !==
        second.uniquePaperCount

      ) {

        return (

          second.uniquePaperCount -

          first.uniquePaperCount
        );
      }

      // Prefer questions with higher marks.

      const marksDifference =

        (second.averageMarks ?? -1) -

        (first.averageMarks ?? -1);

      if (marksDifference !== 0) {

        return marksDifference;
      }

      // Prefer more recent appearances.

      const yearDifference =

        (second.latestAppearanceYear ?? 0) -

        (first.latestAppearanceYear ?? 0);

      if (yearDifference !== 0) {

        return yearDifference;
      }

      // Stable tie-breaker.

      return first.id.localeCompare(
        second.id
      );
    }
  );
}

// ========================================
// CALCULATE RANKING STATISTICS
// ========================================

function calculateRankingStatistics(

  questions: ImportantQuestion[]

): ImportantQuestionRankingResult["statistics"] {

  const scoredQuestions =
    questions.filter(
      (question) =>
        question.importanceScore !== null
    );

  const scores =
    scoredQuestions
      .map(
        (question) =>
          question.importanceScore
      )
      .filter(
        (score): score is number =>
          score !== null
      );

  return {

    totalQuestions:
      questions.length,

    scoredQuestions:
      scores.length,

    unscoredQuestions:
      questions.length - scores.length,

    repeatedQuestions:
      questions.filter(
        (question) =>
          question.source === "repeated"
      ).length,

    individualQuestions:
      questions.filter(
        (question) =>
          question.source === "individual"
      ).length,

    veryHighPriorityQuestions:
      questions.filter(
        (question) =>
          question.priority === "very-high"
      ).length,

    highPriorityQuestions:
      questions.filter(
        (question) =>
          question.priority === "high"
      ).length,

    mediumPriorityQuestions:
      questions.filter(
        (question) =>
          question.priority === "medium"
      ).length,

    lowPriorityQuestions:
      questions.filter(
        (question) =>
          question.priority === "low"
      ).length,

    questionsRequiringReview:
      questions.filter(
        (question) =>
          question.requiresReview
      ).length,

    averageImportanceScore:

      scores.length > 0

        ? roundNumber(

            scores.reduce(

              (total, score) =>
                total + score,

              0

            ) / scores.length
          )

        : null,

    highestImportanceScore:

      scores.length > 0

        ? Math.max(...scores)

        : null,
  };
}

// ========================================
// GENERATE RANKING WARNINGS
// ========================================

function generateRankingWarnings(

  questions: ImportantQuestion[],

  evidence: HistoricalQuestionEvidence

): string[] {

  const warnings: string[] = [];

  const unscoredQuestions =
    questions.filter(
      (question) =>
        question.importanceScore === null
    ).length;

  if (unscoredQuestions > 0) {

    warnings.push(
      `${unscoredQuestions} question candidate(s) ` +
      "have insufficient scoring evidence."
    );
  }

  const reviewQuestions =
    questions.filter(
      (question) =>
        question.requiresReview
    ).length;

  if (reviewQuestions > 0) {

    warnings.push(
      `${reviewQuestions} question candidate(s) ` +
      "require manual review."
    );
  }

  if (evidence.totalPapers < 2) {

    warnings.push(
      "Only one uploaded paper is available. " +
      "Cross-paper frequency and coverage cannot " +
      "be established."
    );
  }

  if (
    evidence.mappedQuestionCount <
    evidence.totalSourceQuestions
  ) {

    warnings.push(
      "Module coverage is based on available mappings " +
      "and may underestimate actual historical coverage."
    );
  }

  if (
    evidence.topicMappedQuestionCount <
    evidence.totalSourceQuestions
  ) {

    warnings.push(
      "Topic coverage is based on available mappings " +
      "and may be incomplete."
    );
  }

  if (
    evidence.maximumObservedMarks === null ||
    evidence.maximumObservedMarks <= 0
  ) {

    warnings.push(
      "A valid maximum observed marks value " +
      "is unavailable."
    );
  }

  warnings.push(
    "Questions without repeated occurrences are " +
    "included in the ranking."
  );

  warnings.push(
    "Questions flagged for review are displayed " +
    "after other scored questions."
  );

  warnings.push(
    "Numerical-pattern groups represent similar " +
    "problem-solving methods, not necessarily " +
    "identical examination questions."
  );

  warnings.push(
    "Importance scores are heuristic study " +
    "recommendations, not examination predictions."
  );

  return warnings;
}

// ========================================
// MAIN IMPORTANCE RANKING ENGINE
// ========================================

export function rankImportantQuestions(

  preparation: ImportantQuestionPreparationResult,

  options: ImportantQuestionRankingOptions = {}

): ImportantQuestionRankingResult {

  const {

    signal,

    onProgress,

    configuration:
      requestedConfiguration =
        DEFAULT_IMPORTANCE_CONFIG,

  } = options;

  checkCancellation(signal);

  validatePreparation(
    preparation
  );

  const configuration =
    copyConfiguration(
      requestedConfiguration
    );

  validateImportanceConfig(
    configuration
  );

  const generatedAt =
    new Date().toISOString();

  const questions:
    ImportantQuestion[] = [];

  const totalCandidates =
    preparation.candidates.length;

  onProgress?.({

    stage: "scoring",

    percentage: 0,

    processedQuestions: 0,

    totalQuestions:
      totalCandidates,

    message:
      "Calculating examination question importance...",
  });

  // ======================================
  // STAGE 1: SCORE ALL CANDIDATES
  // ======================================

  for (

    let index = 0;

    index < totalCandidates;

    index++

  ) {

    checkCancellation(signal);

    const candidate =
      preparation.candidates[index];

    const rankedQuestion =
      rankCandidate(

        candidate,

        preparation.evidence,

        configuration,

        generatedAt
      );

    questions.push(
      rankedQuestion
    );

    const processedQuestions =
      index + 1;

    if (

      processedQuestions % 10 === 0 ||

      processedQuestions === totalCandidates

    ) {

      onProgress?.({

        stage: "scoring",

        percentage:
          Math.round(

            processedQuestions /
            totalCandidates *
            80
          ),

        processedQuestions,

        totalQuestions:
          totalCandidates,

        message:
          `Scoring question candidates: ` +
          `${processedQuestions}/${totalCandidates}`,
      });
    }
  }

  checkCancellation(signal);

  // ======================================
  // STAGE 2: RANK QUESTIONS
  // ======================================

  onProgress?.({

    stage: "ranking",

    percentage: 85,

    processedQuestions:
      totalCandidates,

    totalQuestions:
      totalCandidates,

    message:
      "Ranking questions by preparation priority...",
  });

  const rankedQuestions =
    sortImportantQuestions(
      questions
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 3: CALCULATE STATISTICS
  // ======================================

  onProgress?.({

    stage: "calculating-statistics",

    percentage: 95,

    processedQuestions:
      totalCandidates,

    totalQuestions:
      totalCandidates,

    message:
      "Calculating importance ranking statistics...",
  });

  const statistics =
    calculateRankingStatistics(
      rankedQuestions
    );

  const warnings =
    generateRankingWarnings(

      rankedQuestions,

      preparation.evidence
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 4: RETURN FINAL RESULT
  // ======================================

  const result:
    ImportantQuestionRankingResult = {

      questions:
        rankedQuestions,

      configuration,

      warnings:
        [...new Set(warnings)],

      generatedAt,

      algorithmVersion:
        IMPORTANCE_RANKING_VERSION,

      statistics,
    };

  onProgress?.({

    stage: "completed",

    percentage: 100,

    processedQuestions:
      totalCandidates,

    totalQuestions:
      totalCandidates,

    message:
      "Important question ranking completed.",
  });

  return result;
}
