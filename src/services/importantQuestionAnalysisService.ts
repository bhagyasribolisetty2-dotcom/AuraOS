
import { auth } from "./firebase";

import { getSubject } from "./subjectService";

import {
  prepareImportantQuestionAnalysis,
} from "./importantQuestionService";

import {
  rankImportantQuestions,
} from "./importantQuestionRankingService";

import {
  calculateImportantQuestionAnalytics,
} from "./importantQuestionAnalyticsService";

import {
  validateImportanceConfig,
  IMPORTANCE_SCORING_VERSION,
} from "./importantQuestionScoringService";

import {
  checkRepeatedAnalysisFreshness,
  getRepeatedAnalysisMetadata,
} from "./repeatedQuestionPersistenceService";

import {
  DEFAULT_IMPORTANCE_CONFIG,
} from "../types/importantQuestion";

import type {
  ImportantQuestionAnalysisResult,
  ImportantQuestionAnalysisProgress,
  ImportantQuestionAnalysisSource,
  ImportanceScoringConfig,
} from "../types/importantQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const IMPORTANT_ANALYSIS_VERSION =
  "1.0.0";

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface ImportantQuestionAnalysisOptions {

  configuration?: ImportanceScoringConfig;

  useSavedRepeatedAnalysis?: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void;
}

export interface ImportantAnalysisFreshnessResult {

  isFresh: boolean;

  reasons: string[];
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId =
    auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before generating important questions."
    );
  }

  return userId;
}

function checkAccount(
  userId: string
): void {

  if (
    auth.currentUser?.uid !== userId
  ) {

    throw new Error(
      "Your account changed during important question analysis."
    );
  }
}

// ========================================
// CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Important question analysis cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// VALIDATE SUBJECT IDENTIFIER
// ========================================

function validateSubjectId(
  subjectId: string
): void {

  if (

    typeof subjectId !== "string" ||

    !subjectId.trim() ||

    subjectId.includes("/")

  ) {

    throw new Error(
      "A valid examination subject is required."
    );
  }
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
// PROGRESS MANAGEMENT
// ========================================

function createProgressReporter(

  callback?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void

) {

  let previousPercentage = 0;

  return (

    progress: ImportantQuestionAnalysisProgress

  ): void => {

    const requestedPercentage =

      Number.isFinite(progress.percentage)

        ? progress.percentage

        : previousPercentage;

    const percentage = Math.max(

      previousPercentage,

      Math.min(

        100,

        Math.max(

          0,

          Math.round(requestedPercentage)
        )
      )
    );

    previousPercentage =
      percentage;

    callback?.({

      ...progress,

      percentage,
    });
  };
}

// ========================================
// CHECK SAVED ANALYSIS FRESHNESS
// ========================================

export async function checkImportantAnalysisFreshness(

  subjectId: string,

  source: ImportantQuestionAnalysisSource,

  signal?: AbortSignal

): Promise<ImportantAnalysisFreshnessResult> {

  validateSubjectId(subjectId);

  const userId =
    requireUserId();

  checkCancellation(signal);

  const reasons: string[] = [];

  // ======================================
  // CHECK SOURCE EXAMINATION PAPERS
  // ======================================

  const paperFreshness =
    await checkRepeatedAnalysisFreshness(

      subjectId,

      source.papers
    );

  checkAccount(userId);

  checkCancellation(signal);

  if (!paperFreshness.isFresh) {

    reasons.push(
      ...paperFreshness.reasons
    );
  }

  // ======================================
  // CHECK CURRENT SYLLABUS
  // ======================================

  const currentSubject =
    await getSubject(subjectId);

  checkAccount(userId);

  checkCancellation(signal);

  if (!currentSubject) {

    reasons.push(
      "The subject is no longer available."
    );

  } else {

    if (

      (currentSubject.updatedAt ?? null) !==

      source.syllabusUpdatedAt

    ) {

      reasons.push(
        "The subject or syllabus has changed."
      );
    }
  }

  // ======================================
  // CHECK REPEATED QUESTION ANALYSIS
  // ======================================

  if (source.repeatedAnalysisId !== null) {

    const repeatedMetadata =
      await getRepeatedAnalysisMetadata(
        subjectId
      );

    checkAccount(userId);

    checkCancellation(signal);

    if (!repeatedMetadata?.latestAnalysisId) {

      reasons.push(
        "The source repeated question analysis is no longer available."
      );

    } else if (

      repeatedMetadata.latestAnalysisId !==
      source.repeatedAnalysisId

    ) {

      reasons.push(
        "A different repeated question analysis is now available."
      );
    }
  }

  return {

    isFresh:
      reasons.length === 0,

    reasons:
      [...new Set(reasons)],
  };
}

// ========================================
// CHECK FOR NEW REPEATED QUESTION RESULTS
// ========================================

async function checkRepeatedAnalysisAvailability(

  subjectId: string,

  source: ImportantQuestionAnalysisSource,

  userId: string,

  signal?: AbortSignal

): Promise<boolean> {

  if (source.repeatedAnalysisId !== null) {

    return false;
  }

  const metadata =
    await getRepeatedAnalysisMetadata(
      subjectId
    );

  checkAccount(userId);

  checkCancellation(signal);

  return Boolean(
    metadata?.latestAnalysisId
  );
}

// ========================================
// PREVENT DUPLICATE ANALYSIS
// ========================================

const activeAnalyses =
  new Set<string>();

// ========================================
// MAIN IMPORTANT QUESTION ANALYSIS
// ========================================

export async function analyzeImportantQuestions(

  subjectId: string,

  options: ImportantQuestionAnalysisOptions = {}

): Promise<ImportantQuestionAnalysisResult> {

  const userId =
    requireUserId();

  validateSubjectId(subjectId);

  const {

    signal,

    onProgress,

    useSavedRepeatedAnalysis = true,

    configuration:
      requestedConfiguration =
        DEFAULT_IMPORTANCE_CONFIG,

  } = options;

  const configuration =
    copyConfiguration(
      requestedConfiguration
    );

  validateImportanceConfig(
    configuration
  );

  checkCancellation(signal);

  if (activeAnalyses.has(userId)) {

    throw new Error(
      "An important question analysis is already running."
    );
  }

  activeAnalyses.add(userId);

  const reportProgress =
    createProgressReporter(
      onProgress
    );

  try {

    const warnings: string[] = [];

    // ====================================
    // STAGE 1: PREPARE SOURCE QUESTIONS
    // ====================================

    reportProgress({

      stage: "loading",

      percentage: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Preparing important question analysis...",
    });

    const preparation =
      await prepareImportantQuestionAnalysis(

        subjectId,

        {

          useSavedRepeatedAnalysis,

          signal,

          onProgress: (progress) => {

            reportProgress({

              ...progress,

              stage:

                progress.stage === "completed"

                  ? "preparing"

                  : progress.stage,

              percentage:

                Math.round(

                  progress.percentage * 0.50
                ),
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    warnings.push(
      ...preparation.warnings
    );

    if (

      preparation.questions.length === 0 ||

      preparation.candidates.length === 0

    ) {

      throw new Error(
        "No examination questions are available for importance analysis."
      );
    }

    const totalCandidates =
      preparation.candidates.length;

    // ====================================
    // STAGE 2: SCORE AND RANK QUESTIONS
    // ====================================

    reportProgress({

      stage: "scoring",

      percentage: 50,

      processedQuestions: 0,

      totalQuestions:
        totalCandidates,

      message:
        "Calculating weighted importance scores...",
    });

    const ranking =
      rankImportantQuestions(

        preparation,

        {

          configuration,

          signal,

          onProgress: (progress) => {

            reportProgress({

              ...progress,

              stage:

                progress.stage === "completed"

                  ? "ranking"

                  : progress.stage,

              percentage:

                50 +

                Math.round(

                  progress.percentage * 0.25
                ),
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    warnings.push(
      ...ranking.warnings
    );

    // ====================================
    // STAGE 3: GENERATE ANALYTICS
    // ====================================

    reportProgress({

      stage: "calculating-statistics",

      percentage: 75,

      processedQuestions:
        totalCandidates,

      totalQuestions:
        totalCandidates,

      message:
        "Generating examination intelligence analytics...",
    });

    const analytics =
      calculateImportantQuestionAnalytics(

        preparation,

        ranking.questions,

        {

          signal,

          onProgress: (progress) => {

            reportProgress({

              ...progress,

              stage:

                "calculating-statistics",

              percentage:

                75 +

                Math.round(

                  progress.percentage * 0.20
                ),
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    warnings.push(
      ...analytics.warnings
    );

    // ====================================
    // STAGE 4: VALIDATE FINAL TOTALS
    // ====================================

    if (

      ranking.questions.length !==
        totalCandidates ||

      analytics.statistics.totalImportantQuestions !==
        totalCandidates ||

      analytics.statistics.totalSourceQuestions !==
        preparation.questions.length ||

      analytics.statistics.totalPapers !==
        preparation.evidence.totalPapers

    ) {

      throw new Error(
        "The completed important question analysis contains inconsistent totals."
      );
    }

    // ====================================
    // STAGE 5: VALIDATE SOURCE FRESHNESS
    // ====================================

    reportProgress({

      stage: "validating",

      percentage: 96,

      processedQuestions:
        totalCandidates,

      totalQuestions:
        totalCandidates,

      message:
        "Checking final examination source consistency...",
    });

    const freshness =
      await checkImportantAnalysisFreshness(

        subjectId,

        preparation.source,

        signal
      );

    checkAccount(userId);

    checkCancellation(signal);

    if (!freshness.isFresh) {

      throw new Error(

        "The examination sources changed during analysis. " +

        freshness.reasons.join(" ") +

        " Please generate the analysis again."
      );
    }

    // ====================================
    // STAGE 6: CHECK ANALYSIS AVAILABILITY
    // ====================================

    if (

      useSavedRepeatedAnalysis &&

      preparation.source.repeatedAnalysisId === null

    ) {

      const repeatedAvailable =
        await checkRepeatedAnalysisAvailability(

          subjectId,

          preparation.source,

          userId,

          signal
        );

      if (repeatedAvailable) {

        warnings.push(
          "A saved repeated question analysis exists, " +
          "but was not reused by this run. " +
          "This analysis uses local exact-text grouping."
        );
      }
    }

    // ====================================
    // STAGE 7: BUILD ALGORITHM VERSION
    // ====================================

    const algorithmVersion = [

      `pipeline:${IMPORTANT_ANALYSIS_VERSION}`,

      `preparation:${preparation.algorithmVersion}`,

      `scoring:${IMPORTANCE_SCORING_VERSION}`,

      `ranking:${ranking.algorithmVersion}`,

      `analytics:${analytics.algorithmVersion}`,

    ].join("|");

    // ====================================
    // STAGE 8: CREATE COMPLETE RESULT
    // ====================================

    const result:
      ImportantQuestionAnalysisResult = {

        id:
          crypto.randomUUID(),

        subjectId,

        subjectName:
          preparation.subjectName,

        questions:
          ranking.questions,

        statistics:
          analytics.statistics,

        moduleStatistics:
          analytics.moduleStatistics,

        topicStatistics:
          analytics.topicStatistics,

        configuration:
          ranking.configuration,

        source:
          preparation.source,

        warnings:
          [...new Set(warnings)],

        analyzedAt:
          new Date().toISOString(),

        algorithmVersion,
      };

    checkAccount(userId);

    checkCancellation(signal);

    reportProgress({

      stage: "completed",

      percentage: 100,

      processedQuestions:
        totalCandidates,

      totalQuestions:
        totalCandidates,

      message:
        "Important question analysis completed successfully.",
    });

    return result;

  } finally {

    activeAnalyses.delete(userId);
  }
}
