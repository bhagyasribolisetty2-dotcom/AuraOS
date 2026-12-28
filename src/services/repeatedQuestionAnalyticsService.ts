
import type {
  QuestionOccurrence,
  RepeatedQuestionGroup,
  RepeatedQuestionStatistics,
  ModuleRepetitionStatistics,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const REPETITION_ANALYTICS_VERSION =
  "1.0.0";

// ========================================
// TYPE DEFINITIONS
// ========================================

interface AnalyticsInput {
  subjectId: string;

  questions: QuestionOccurrence[];

  groups: RepeatedQuestionGroup[];
}

export interface RepeatedQuestionAnalyticsResult {
  statistics: RepeatedQuestionStatistics;

  moduleStatistics: ModuleRepetitionStatistics[];

  warnings: string[];

  algorithmVersion: string;
}

// ========================================
// NUMBER FORMATTING
// ========================================

function roundNumber(
  value: number
): number {
  return Math.round(value * 100) / 100;
}

// ========================================
// VALIDATE ANALYTICS INPUT
// ========================================

function validateAnalyticsInput(
  input: AnalyticsInput
): void {

  if (!input.subjectId.trim()) {
    throw new Error(
      "A valid subject is required."
    );
  }

  const questionMap =
    new Map<string, QuestionOccurrence>();

  for (const question of input.questions) {

    if (
      !question.id ||
      questionMap.has(question.id)
    ) {
      throw new Error(
        "Duplicate or invalid question identifier."
      );
    }

    if (
      question.subjectId !==
      input.subjectId
    ) {
      throw new Error(
        "Questions from different subjects cannot be analysed together."
      );
    }

    questionMap.set(
      question.id,
      question
    );
  }

  const groupedQuestionIds =
    new Set<string>();

  const groupIds =
    new Set<string>();

  for (const group of input.groups) {

    if (
      !group.id ||
      groupIds.has(group.id)
    ) {
      throw new Error(
        "Duplicate or invalid repeated question group."
      );
    }

    groupIds.add(group.id);

    if (
      group.subjectId !==
      input.subjectId
    ) {
      throw new Error(
        "A question group belongs to another subject."
      );
    }

    if (
      group.occurrences.length < 2
    ) {
      throw new Error(
        "A repeated question group must contain at least two occurrences."
      );
    }

    if (
      group.occurrenceCount !==
      group.occurrences.length
    ) {
      throw new Error(
        "The group occurrence count is inconsistent."
      );
    }

    for (
      const occurrence of group.occurrences
    ) {

      const sourceQuestion =
        questionMap.get(
          occurrence.id
        );

      if (!sourceQuestion) {
        throw new Error(
          "A repeated question references an unknown occurrence."
        );
      }

      if (
        occurrence.subjectId !== input.subjectId ||

        occurrence.paperId !== sourceQuestion.paperId ||

        occurrence.questionText !== sourceQuestion.questionText ||

        occurrence.marks !== sourceQuestion.marks ||

        occurrence.moduleId !== sourceQuestion.moduleId ||

        occurrence.topicId !== sourceQuestion.topicId
      ) {
        throw new Error(
          "A repeated question contains inconsistent source information."
        );
      }

      if (
        groupedQuestionIds.has(
          occurrence.id
        )
      ) {
        throw new Error(
          "A question occurs in more than one repeated group."
        );
      }

      groupedQuestionIds.add(
        occurrence.id
      );
    }

    const uniquePaperCount =
      new Set(
        group.occurrences.map(
          (question) => question.paperId
        )
      ).size;

    if (
      group.uniquePaperCount !==
      uniquePaperCount
    ) {
      throw new Error(
        "The group's unique paper count is inconsistent."
      );
    }
  }
}

// ========================================
// CALCULATE VALID MARKS
// ========================================

function getKnownMarks(
  questions: QuestionOccurrence[]
): number[] {

  return questions
    .map(
      (question) => question.marks
    )
    .filter(
      (marks): marks is number =>
        typeof marks === "number" &&
        Number.isFinite(marks) &&
        marks >= 0
    );
}

// ========================================
// CALCULATE TOTAL KNOWN MARKS
// ========================================

function calculateTotalKnownMarks(
  questions: QuestionOccurrence[]
): number {

  return roundNumber(
    getKnownMarks(questions)
      .reduce(
        (total, marks) =>
          total + marks,
        0
      )
  );
}

// ========================================
// CALCULATE EXAMINATION YEAR RANGE
// ========================================

function calculateYearRange(
  questions: QuestionOccurrence[]
): {
  earliestYear: number | null;
  latestYear: number | null;
} {

  const years =
    questions
      .map(
        (question) => question.year
      )
      .filter(
        (year) =>
          Number.isInteger(year) &&
          year > 0
      );

  if (years.length === 0) {
    return {
      earliestYear: null,

      latestYear: null,
    };
  }

  return {
    earliestYear:
      Math.min(...years),

    latestYear:
      Math.max(...years),
  };
}

// ========================================
// CALCULATE OVERALL STATISTICS
// ========================================

function calculateOverallStatistics(
  questions: QuestionOccurrence[],

  groups: RepeatedQuestionGroup[]

): RepeatedQuestionStatistics {

  const totalPapers =
    new Set(
      questions.map(
        (question) => question.paperId
      )
    ).size;

  const totalQuestions =
    questions.length;

  const exactGroups =
    groups.filter(
      (group) =>
        group.repetitionType === "exact"
    ).length;

  const semanticGroups =
    groups.filter(
      (group) =>
        group.repetitionType === "semantic"
    ).length;

  const numericalPatternGroups =
    groups.filter(
      (group) =>
        group.repetitionType ===
        "numerical-pattern"
    ).length;

  const repeatedQuestionIds =
    new Set<string>();

  for (const group of groups) {

    for (
      const occurrence of group.occurrences
    ) {

      repeatedQuestionIds.add(
        occurrence.id
      );
    }
  }

  const repeatedQuestions =
    repeatedQuestionIds.size;

  // "Unique" means not assigned
  // to a repeated group.

  const uniqueQuestions =
    totalQuestions -
    repeatedQuestions;

  const repetitionRate =
    totalQuestions > 0

      ? roundNumber(
          repeatedQuestions /
          totalQuestions *
          100
        )

      : 0;

  const highPriorityGroups =
    groups.filter(
      (group) =>
        group.priority === "high"
    ).length;

  const mediumPriorityGroups =
    groups.filter(
      (group) =>
        group.priority === "medium"
    ).length;

  const lowPriorityGroups =
    groups.filter(
      (group) =>
        group.priority === "low"
    ).length;

  const groupsRequiringReview =
    groups.filter(
      (group) =>
        group.requiresReview
    ).length;

  const {
    earliestYear,

    latestYear,
  } = calculateYearRange(
    questions
  );

  return {
    totalPapers,

    totalQuestions,

    exactGroups,

    semanticGroups,

    numericalPatternGroups,

    totalRepeatedGroups:
      groups.length,

    repeatedQuestions,

    uniqueQuestions,

    repetitionRate,

    highPriorityGroups,

    mediumPriorityGroups,

    lowPriorityGroups,

    groupsRequiringReview,

    earliestYear,

    latestYear,
  };
}

// ========================================
// CALCULATE MODULE STATISTICS
// ========================================

function calculateModuleStatistics(
  groups: RepeatedQuestionGroup[]

): ModuleRepetitionStatistics[] {

  const moduleMap =
    new Map<
      string,
      ModuleRepetitionStatistics
    >();

  for (const group of groups) {

    const hasModule =
      typeof group.moduleId === "string" &&
      group.moduleId.trim().length > 0;

    const moduleId =
      hasModule
        ? group.moduleId
        : null;

    const moduleName =
      hasModule
        ? group.moduleName || "Unnamed module"
        : "Unmapped / Requires review";

    const key =
      JSON.stringify(moduleId);

    let statistics =
      moduleMap.get(key);

    if (!statistics) {

      statistics = {
        moduleId,

        moduleName,

        repeatedQuestionGroups: 0,

        totalOccurrences: 0,

        numericalPatterns: 0,

        totalKnownMarks: 0,
      };

      moduleMap.set(
        key,
        statistics
      );
    }

    statistics.repeatedQuestionGroups++;

    statistics.totalOccurrences +=
      group.occurrences.length;

    statistics.totalKnownMarks +=
      calculateTotalKnownMarks(
        group.occurrences
      );

    if (
      group.repetitionType ===
      "numerical-pattern"
    ) {
      statistics.numericalPatterns++;
    }
  }

  return [...moduleMap.values()]
    .map(
      (statistics) => ({
        ...statistics,

        totalKnownMarks:
          roundNumber(
            statistics.totalKnownMarks
          ),
      })
    )
    .sort(
      (first, second) => {

        if (
          first.moduleId === null &&
          second.moduleId !== null
        ) {
          return 1;
        }

        if (
          first.moduleId !== null &&
          second.moduleId === null
        ) {
          return -1;
        }

        if (
          first.repeatedQuestionGroups !==
          second.repeatedQuestionGroups
        ) {
          return (
            second.repeatedQuestionGroups -
            first.repeatedQuestionGroups
          );
        }

        return (
          second.totalKnownMarks -
          first.totalKnownMarks
        );
      }
    );
}

// ========================================
// GENERATE ANALYTICS WARNINGS
// ========================================

function generateWarnings(
  questions: QuestionOccurrence[],

  groups: RepeatedQuestionGroup[]
): string[] {

  const warnings: string[] = [];

  if (questions.length === 0) {

    warnings.push(
      "No extracted examination questions are available."
    );

    return warnings;
  }

  const missingMarks =
    questions.filter(
      (question) =>
        typeof question.marks !== "number" ||
        !Number.isFinite(question.marks) ||
        question.marks < 0
    ).length;

  if (missingMarks > 0) {

    warnings.push(
      `${missingMarks} question(s) have missing or invalid marks. ` +
      "Marks analytics include known marks only."
    );
  }

  const unmappedGroups =
    groups.filter(
      (group) =>
        !group.moduleId
    ).length;

  if (unmappedGroups > 0) {

    warnings.push(
      `${unmappedGroups} repeated question group(s) ` +
      "do not have a consistent syllabus module."
    );
  }

  const reviewGroups =
    groups.filter(
      (group) =>
        group.requiresReview
    ).length;

  if (reviewGroups > 0) {

    warnings.push(
      `${reviewGroups} repeated question group(s) ` +
      "require manual review. Overall statistics include these groups."
    );
  }

  const singlePaperGroups =
    groups.filter(
      (group) =>
        group.uniquePaperCount === 1
    ).length;

  if (singlePaperGroups > 0) {

    warnings.push(
      `${singlePaperGroups} group(s) contain repeated occurrences ` +
      "within a single uploaded paper."
    );
  }

  const optionalQuestions =
    questions.filter(
      (question) =>
        question.isOptional
    ).length;

  if (optionalQuestions > 0) {

    warnings.push(
      `${optionalQuestions} question(s) are optional. ` +
      "Aggregated marks do not represent the compulsory examination total."
    );
  }

  if (
    questions.some(
      (question) =>
        !question.examinationSetId
    )
  ) {

    warnings.push(
      "Uploaded paper counts are not necessarily equal to " +
      "individual examination counts."
    );
  }

  warnings.push(
    "Questions outside repeated groups may still have " +
    "unverified semantic relationships."
  );

  warnings.push(
    "Historical repetition frequency is a study-priority indicator, " +
    "not a prediction of future examination questions."
  );

  return warnings;
}

// ========================================
// MAIN ANALYTICS ENGINE
// ========================================

export function calculateRepeatedQuestionAnalytics(
  input: AnalyticsInput

): RepeatedQuestionAnalyticsResult {

  validateAnalyticsInput(
    input
  );

  const {
    questions,

    groups,
  } = input;

  const statistics =
    calculateOverallStatistics(
      questions,

      groups
    );

  const moduleStatistics =
    calculateModuleStatistics(
      groups
    );

  const warnings =
    generateWarnings(
      questions,

      groups
    );

  return {
    statistics,

    moduleStatistics,

    warnings,

    algorithmVersion:
      REPETITION_ANALYTICS_VERSION,
  };
}

