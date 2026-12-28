
import type {
  ImportantQuestion,
  ImportantQuestionStatistics,
  ImportantModuleStatistics,
  ImportantTopicStatistics,
  ImportantQuestionAnalysisProgress,
} from "../types/importantQuestion";

import type {
  QuestionOccurrence,
} from "../types/repeatedQuestion";

import type {
  ImportantQuestionPreparationResult,
} from "./importantQuestionService";

// ========================================
// CONFIGURATION
// ========================================

export const IMPORTANCE_ANALYTICS_VERSION =
  "1.0.0";

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface ImportantQuestionAnalyticsOptions {

  signal?: AbortSignal;

  onProgress?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void;
}

export interface ImportantQuestionAnalyticsResult {

  statistics: ImportantQuestionStatistics;

  moduleStatistics: ImportantModuleStatistics[];

  topicStatistics: ImportantTopicStatistics[];

  warnings: string[];

  algorithmVersion: string;
}

interface QuestionBucket {

  moduleId: string | null;

  moduleName: string;

  topicId: string | null;

  topicName: string;

  questions: ImportantQuestion[];

  paperIds: Set<string>;

  totalKnownMarks: number;
}

// ========================================
// NUMBER HELPERS
// ========================================

function roundNumber(
  value: number
): number {

  return Math.round(value * 100) / 100;
}

function isValidMarks(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isValidScore(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidYear(
  value: unknown
): value is number {

  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1900 &&
    value <= 9999
  );
}

// ========================================
// CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Important question analytics cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// VALIDATE ANALYTICS INPUT
// ========================================

function validateAnalyticsInput(

  preparation: ImportantQuestionPreparationResult,

  questions: ImportantQuestion[]

): void {

  if (!preparation.subjectId.trim()) {

    throw new Error(
      "A valid subject is required."
    );
  }

  if (
    preparation.candidates.length !==
    questions.length
  ) {

    throw new Error(
      "The ranked question count is inconsistent."
    );
  }

  const sourceQuestions =
    new Map(
      preparation.questions.map(
        (question) => [
          question.id,
          question,
        ]
      )
    );

  const candidates =
    new Map(
      preparation.candidates.map(
        (candidate) => [
          candidate.id,
          candidate,
        ]
      )
    );

  if (
    sourceQuestions.size !==
      preparation.questions.length ||

    candidates.size !==
      preparation.candidates.length
  ) {

    throw new Error(
      "Duplicate source questions or candidates detected."
    );
  }

  const questionIds =
    new Set<string>();

  const occurrenceIds =
    new Set<string>();

  for (const question of questions) {

    const candidate =
      candidates.get(question.id);

    if (

      !question.id ||

      !candidate ||

      questionIds.has(question.id) ||

      question.subjectId !==
        preparation.subjectId ||

      question.questionText !==
        candidate.questionText ||

      question.source !== candidate.source ||

      question.moduleId !== candidate.moduleId ||

      question.topicId !== candidate.topicId ||

      question.occurrences.length === 0 ||

      question.occurrenceCount !==
        question.occurrences.length ||

      question.occurrenceCount !==
        candidate.occurrenceCount

    ) {

      throw new Error(
        "An invalid ranked question was detected."
      );
    }

    questionIds.add(question.id);

    if (

      question.importanceScore !== null &&

      !isValidScore(
        question.importanceScore
      )

    ) {

      throw new Error(
        "A question contains an invalid importance score."
      );
    }

    if (

      question.importanceScore !==
        question.scoreBreakdown.finalScore ||

      question.priority !==
        question.scoreBreakdown.priority

    ) {

      throw new Error(
        "Question scoring information is inconsistent."
      );
    }

    if (

      (question.importanceScore === null) !==
      (question.priority === null)

    ) {

      throw new Error(
        "Question priority does not match its scoring status."
      );
    }

    const candidateOccurrenceIds =
      new Set(
        candidate.occurrences.map(
          (occurrence) => occurrence.id
        )
      );

    const paperIds =
      new Set<string>();

    for (const occurrence of question.occurrences) {

      const original =
        sourceQuestions.get(
          occurrence.id
        );

      if (

        !original ||

        !candidateOccurrenceIds.has(
          occurrence.id
        ) ||

        occurrenceIds.has(occurrence.id) ||

        occurrence.subjectId !==
          preparation.subjectId ||

        occurrence.paperId !==
          original.paperId ||

        occurrence.questionText !==
          original.questionText ||

        occurrence.marks !== original.marks ||

        occurrence.year !== original.year ||

        occurrence.moduleId !== original.moduleId ||

        occurrence.topicId !== original.topicId ||

        occurrence.extractionRunId !==
          original.extractionRunId ||

        occurrence.mappingRunId !==
          original.mappingRunId

      ) {

        throw new Error(
          "An invalid or duplicate question occurrence was detected."
        );
      }

      occurrenceIds.add(
        occurrence.id
      );

      paperIds.add(
        occurrence.paperId
      );
    }

    if (

      paperIds.size !==
      question.uniquePaperCount

    ) {

      throw new Error(
        "Historical paper counts are inconsistent."
      );
    }
  }

  if (

    occurrenceIds.size !==
    preparation.questions.length

  ) {

    throw new Error(
      "Some source questions are missing from the analytics."
    );
  }
}

// ========================================
// CALCULATE SCORE SUMMARY
// ========================================

function calculateScoreSummary(

  questions: ImportantQuestion[]

): {

  averageImportanceScore: number | null;

  highestImportanceScore: number | null;

} {

  const scores =
    questions
      .map(
        (question) =>
          question.importanceScore
      )
      .filter(isValidScore);

  if (scores.length === 0) {

    return {

      averageImportanceScore: null,

      highestImportanceScore: null,
    };
  }

  return {

    averageImportanceScore:

      roundNumber(

        scores.reduce(

          (total, score) =>
            total + score,

          0

        ) / scores.length
      ),

    highestImportanceScore:

      Math.max(...scores),
  };
}

// ========================================
// CALCULATE PRIORITY COUNTS
// ========================================

function calculatePriorityCounts(

  questions: ImportantQuestion[]

) {

  return {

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

    unscoredQuestions:
      questions.filter(
        (question) =>
          question.importanceScore === null
      ).length,
  };
}

// ========================================
// CALCULATE YEAR RANGE
// ========================================

function calculateYearRange(

  questions: QuestionOccurrence[]

) {

  const years =
    questions
      .map(
        (question) => question.year
      )
      .filter(isValidYear);

  return {

    earliestYear:

      years.length > 0

        ? Math.min(...years)

        : null,

    latestYear:

      years.length > 0

        ? Math.max(...years)

        : null,
  };
}

// ========================================
// CALCULATE OVERALL STATISTICS
// ========================================

function calculateOverallStatistics(

  sourceQuestions: QuestionOccurrence[],

  questions: ImportantQuestion[]

): ImportantQuestionStatistics {

  const paperIds =
    new Set(
      sourceQuestions.map(
        (question) => question.paperId
      )
    );

  const priorityCounts =
    calculatePriorityCounts(
      questions
    );

  const scoreSummary =
    calculateScoreSummary(
      questions
    );

  const yearRange =
    calculateYearRange(
      sourceQuestions
    );

  return {

    totalPapers:
      paperIds.size,

    totalSourceQuestions:
      sourceQuestions.length,

    totalImportantQuestions:
      questions.length,

    repeatedImportantQuestions:
      questions.filter(
        (question) =>
          question.source === "repeated"
      ).length,

    individualImportantQuestions:
      questions.filter(
        (question) =>
          question.source === "individual"
      ).length,

    ...priorityCounts,

    shortAnswerQuestions:
      questions.filter(
        (question) =>
          question.marksCategory ===
          "short-answer"
      ).length,

    mediumAnswerQuestions:
      questions.filter(
        (question) =>
          question.marksCategory ===
          "medium-answer"
      ).length,

    longAnswerQuestions:
      questions.filter(
        (question) =>
          question.marksCategory ===
          "long-answer"
      ).length,

    unknownMarksQuestions:
      questions.filter(
        (question) =>
          question.marksCategory === "unknown"
      ).length,

    ...scoreSummary,

    questionsRequiringReview:
      questions.filter(
        (question) =>
          question.requiresReview
      ).length,

    ...yearRange,
  };
}

// ========================================
// CREATE ANALYTICS BUCKET
// ========================================

function createBucket(

  moduleId: string | null,

  moduleName: string,

  topicId: string | null,

  topicName: string

): QuestionBucket {

  return {

    moduleId,

    moduleName,

    topicId,

    topicName,

    questions: [],

    paperIds: new Set<string>(),

    totalKnownMarks: 0,
  };
}

// ========================================
// ADD QUESTION TO BUCKET
// ========================================

function addQuestionToBucket(

  bucket: QuestionBucket,

  question: ImportantQuestion

): void {

  bucket.questions.push(
    question
  );

  for (const occurrence of question.occurrences) {

    bucket.paperIds.add(
      occurrence.paperId
    );

    if (
      isValidMarks(
        occurrence.marks
      )
    ) {

      bucket.totalKnownMarks +=
        occurrence.marks;
    }
  }
}

// ========================================
// BUILD MODULE BUCKETS
// ========================================

function buildModuleBuckets(

  questions: ImportantQuestion[]

): QuestionBucket[] {

  const buckets =
    new Map<string, QuestionBucket>();

  for (const question of questions) {

    const moduleId =
      question.moduleId || null;

    const moduleName =
      moduleId

        ? question.moduleName ||
          "Unnamed module"

        : "Unmapped / Requires review";

    const key =
      JSON.stringify(moduleId);

    let bucket =
      buckets.get(key);

    if (!bucket) {

      bucket =
        createBucket(

          moduleId,

          moduleName,

          null,

          ""
        );

      buckets.set(
        key,
        bucket
      );
    }

    addQuestionToBucket(

      bucket,

      question
    );
  }

  return [...buckets.values()];
}

// ========================================
// BUILD TOPIC BUCKETS
// ========================================

function buildTopicBuckets(

  questions: ImportantQuestion[]

): QuestionBucket[] {

  const buckets =
    new Map<string, QuestionBucket>();

  for (const question of questions) {

    const moduleId =
      question.moduleId || null;

    const topicId =
      moduleId

        ? question.topicId || null

        : null;

    const moduleName =
      moduleId

        ? question.moduleName ||
          "Unnamed module"

        : "Unmapped module";

    const topicName =
      topicId

        ? question.topicName ||
          "Unnamed topic"

        : moduleId

          ? "Unmapped topic"

          : "Unmapped module and topic";

    // Topic identifiers are scoped
    // to their parent module.

    const key =
      JSON.stringify([

        moduleId,

        topicId,
      ]);

    let bucket =
      buckets.get(key);

    if (!bucket) {

      bucket =
        createBucket(

          moduleId,

          moduleName,

          topicId,

          topicName
        );

      buckets.set(
        key,
        bucket
      );
    }

    addQuestionToBucket(

      bucket,

      question
    );
  }

  return [...buckets.values()];
}

// ========================================
// MODULE INTELLIGENCE STATISTICS
// ========================================

function calculateModuleStatistics(

  questions: ImportantQuestion[]

): ImportantModuleStatistics[] {

  const buckets =
    buildModuleBuckets(
      questions
    );

  return buckets

    .map((bucket) => {

      const priorityCounts =
        calculatePriorityCounts(
          bucket.questions
        );

      const scoreSummary =
        calculateScoreSummary(
          bucket.questions
        );

      const statistics:
        ImportantModuleStatistics = {

          moduleId:
            bucket.moduleId,

          moduleName:
            bucket.moduleName,

          totalQuestions:
            bucket.questions.length,

          ...priorityCounts,

          ...scoreSummary,

          totalKnownMarks:
            roundNumber(
              bucket.totalKnownMarks
            ),

          uniquePaperCount:
            bucket.paperIds.size,

          questionsRequiringReview:

            bucket.questions.filter(
              (question) =>
                question.requiresReview
            ).length,
        };

      return statistics;

    })

    .sort((first, second) => {

      // Unmapped questions appear last.

      if (
        (first.moduleId === null) !==
        (second.moduleId === null)
      ) {

        return (

          Number(first.moduleId === null) -

          Number(second.moduleId === null)
        );
      }

      return (

        second.veryHighPriorityQuestions -
        first.veryHighPriorityQuestions ||

        second.highPriorityQuestions -
        first.highPriorityQuestions ||

        (second.averageImportanceScore ?? -1) -
        (first.averageImportanceScore ?? -1) ||

        second.uniquePaperCount -
        first.uniquePaperCount ||

        first.moduleName.localeCompare(
          second.moduleName
        )
      );
    });
}

// ========================================
// TOPIC INTELLIGENCE STATISTICS
// ========================================

function calculateTopicStatistics(

  questions: ImportantQuestion[]

): ImportantTopicStatistics[] {

  const buckets =
    buildTopicBuckets(
      questions
    );

  return buckets

    .map((bucket) => {

      const scoreSummary =
        calculateScoreSummary(
          bucket.questions
        );

      const highPriorityQuestions =
        bucket.questions.filter(
          (question) =>

            question.priority === "very-high" ||

            question.priority === "high"
        ).length;

      const statistics:
        ImportantTopicStatistics = {

          moduleId:
            bucket.moduleId,

          topicId:
            bucket.topicId,

          topicName:
            bucket.topicName,

          totalQuestions:
            bucket.questions.length,

          uniquePaperCount:
            bucket.paperIds.size,

          ...scoreSummary,

          highPriorityQuestions,
        };

      return statistics;

    })

    .sort((first, second) => {

      // Topics without valid mappings
      // appear after mapped topics.

      if (
        (first.topicId === null) !==
        (second.topicId === null)
      ) {

        return (

          Number(first.topicId === null) -

          Number(second.topicId === null)
        );
      }

      return (

        second.highPriorityQuestions -
        first.highPriorityQuestions ||

        (second.averageImportanceScore ?? -1) -
        (first.averageImportanceScore ?? -1) ||

        second.uniquePaperCount -
        first.uniquePaperCount ||

        first.topicName.localeCompare(
          second.topicName
        )
      );
    });
}

// ========================================
// VALIDATE ANALYTICS TOTALS
// ========================================

function validateAnalyticsTotals(

  statistics: ImportantQuestionStatistics,

  moduleStatistics: ImportantModuleStatistics[],

  topicStatistics: ImportantTopicStatistics[]

): void {

  const priorityTotal =

    statistics.veryHighPriorityQuestions +

    statistics.highPriorityQuestions +

    statistics.mediumPriorityQuestions +

    statistics.lowPriorityQuestions +

    statistics.unscoredQuestions;

  const marksTotal =

    statistics.shortAnswerQuestions +

    statistics.mediumAnswerQuestions +

    statistics.longAnswerQuestions +

    statistics.unknownMarksQuestions;

  const moduleTotal =
    moduleStatistics.reduce(

      (total, module) =>
        total + module.totalQuestions,

      0
    );

  const topicTotal =
    topicStatistics.reduce(

      (total, topic) =>
        total + topic.totalQuestions,

      0
    );

  if (

    priorityTotal !==
      statistics.totalImportantQuestions ||

    marksTotal !==
      statistics.totalImportantQuestions ||

    moduleTotal !==
      statistics.totalImportantQuestions ||

    topicTotal !==
      statistics.totalImportantQuestions ||

    statistics.repeatedImportantQuestions +
      statistics.individualImportantQuestions !==
      statistics.totalImportantQuestions

  ) {

    throw new Error(
      "Calculated analytics totals are inconsistent."
    );
  }
}

// ========================================
// GENERATE ANALYTICS WARNINGS
// ========================================

function generateAnalyticsWarnings(

  sourceQuestions: QuestionOccurrence[],

  questions: ImportantQuestion[]

): string[] {

  const warnings: string[] = [];

  const unmappedQuestions =
    questions.filter(
      (question) =>
        !question.moduleId
    ).length;

  const unmappedTopics =
    questions.filter(
      (question) =>
        !question.moduleId ||
        !question.topicId
    ).length;

  const missingMarks =
    sourceQuestions.filter(
      (question) =>
        !isValidMarks(
          question.marks
        )
    ).length;

  const reviewQuestions =
    questions.filter(
      (question) =>
        question.requiresReview
    ).length;

  const optionalQuestions =
    sourceQuestions.filter(
      (question) =>
        question.isOptional
    ).length;

  if (unmappedQuestions > 0) {

    warnings.push(

      `${unmappedQuestions} ranked question(s) ` +

      "do not have a consistent syllabus module."
    );
  }

  if (unmappedTopics > 0) {

    warnings.push(

      `${unmappedTopics} ranked question(s) ` +

      "do not have a consistent syllabus topic."
    );
  }

  if (missingMarks > 0) {

    warnings.push(

      `${missingMarks} source question(s) ` +

      "have missing or invalid marks. " +

      "Marks totals include known marks only."
    );
  }

  if (reviewQuestions > 0) {

    warnings.push(

      `${reviewQuestions} ranked question(s) ` +

      "require manual review and remain included " +

      "in overall analytics."
    );
  }

  if (optionalQuestions > 0) {

    warnings.push(

      `${optionalQuestions} source question(s) ` +

      "are optional. Historical marks totals " +

      "do not represent compulsory examination marks."
    );
  }

  if (
    sourceQuestions.some(
      (question) =>
        !question.examinationSetId
    )
  ) {

    warnings.push(
      "Uploaded paper counts may differ from " +
      "individual examination counts."
    );
  }

  warnings.push(
    "Module and topic statistics include only " +
    "the available historical question candidates."
  );

  warnings.push(
    "Modules and topics absent from these statistics " +
    "may still be part of the current syllabus."
  );

  warnings.push(
    "Average importance scores exclude unscored questions."
  );

  warnings.push(
    "Topic high-priority counts combine high and " +
    "very-high priority questions."
  );

  warnings.push(
    "Marks totals represent historical question " +
    "occurrences, not predicted examination weightage."
  );

  warnings.push(
    "Historical importance analytics should support, " +
    "not replace, complete syllabus preparation."
  );

  return warnings;
}

// ========================================
// MAIN ANALYTICS ENGINE
// ========================================

export function calculateImportantQuestionAnalytics(

  preparation: ImportantQuestionPreparationResult,

  questions: ImportantQuestion[],

  options: ImportantQuestionAnalyticsOptions = {}

): ImportantQuestionAnalyticsResult {

  const {
    signal,
    onProgress,
  } = options;

  checkCancellation(signal);

  const totalQuestions =
    questions.length;

  // ======================================
  // STAGE 1: VALIDATE SOURCE INFORMATION
  // ======================================

  onProgress?.({

    stage: "validating",

    percentage: 0,

    processedQuestions: 0,

    totalQuestions,

    message:
      "Validating ranked examination questions...",
  });

  validateAnalyticsInput(

    preparation,

    questions
  );

  checkCancellation(signal);

  // ======================================
  // STAGE 2: OVERALL STATISTICS
  // ======================================

  onProgress?.({

    stage: "calculating-statistics",

    percentage: 20,

    processedQuestions:
      totalQuestions,

    totalQuestions,

    message:
      "Calculating overall importance statistics...",
  });

  const statistics =
    calculateOverallStatistics(

      preparation.questions,

      questions
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 3: MODULE STATISTICS
  // ======================================

  onProgress?.({

    stage: "calculating-statistics",

    percentage: 45,

    processedQuestions:
      totalQuestions,

    totalQuestions,

    message:
      "Calculating module intelligence...",
  });

  const moduleStatistics =
    calculateModuleStatistics(
      questions
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 4: TOPIC STATISTICS
  // ======================================

  onProgress?.({

    stage: "calculating-statistics",

    percentage: 70,

    processedQuestions:
      totalQuestions,

    totalQuestions,

    message:
      "Calculating topic intelligence...",
  });

  const topicStatistics =
    calculateTopicStatistics(
      questions
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 5: VALIDATE STATISTICS
  // ======================================

  onProgress?.({

    stage: "calculating-statistics",

    percentage: 90,

    processedQuestions:
      totalQuestions,

    totalQuestions,

    message:
      "Checking analytics consistency...",
  });

  validateAnalyticsTotals(

    statistics,

    moduleStatistics,

    topicStatistics
  );

  const warnings =
    generateAnalyticsWarnings(

      preparation.questions,

      questions
    );

  checkCancellation(signal);

  // ======================================
  // STAGE 6: FINAL RESULT
  // ======================================

  const result:
    ImportantQuestionAnalyticsResult = {

      statistics,

      moduleStatistics,

      topicStatistics,

      warnings:
        [...new Set(warnings)],

      algorithmVersion:
        IMPORTANCE_ANALYTICS_VERSION,
    };

  onProgress?.({

    stage: "completed",

    percentage: 100,

    processedQuestions:
      totalQuestions,

    totalQuestions,

    message:
      "Important question analytics completed.",
  });

  return result;
}
