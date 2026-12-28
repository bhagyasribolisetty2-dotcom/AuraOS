
import { auth } from "./firebase";

import {
  prepareRepeatedQuestionAnalysis,
} from "./repeatedQuestionService";

import {
  verifySimilarityCandidates,
} from "./questionSemanticVerificationService";

import {
  groupRepeatedQuestions,
} from "./repeatedQuestionGroupingService";

import {
  calculateRepeatedQuestionAnalytics,
} from "./repeatedQuestionAnalyticsService";

import {
  getQuestionPaper,
  getQuestionPapersBySubject,
} from "./questionPaperService";

import {
  getSubject,
} from "./subjectService";

import type {
  RepeatedAnalysisProgress,
  RepeatedAnalysisSource,
  RepeatedQuestionAnalysisResult,
  SemanticVerification,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const REPEATED_ANALYSIS_VERSION =
  "1.0.0";

const DEFAULT_VERIFICATION_BUDGET = 100;

const MAX_VERIFICATION_BUDGET = 200;

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface RepeatedQuestionAnalysisOptions {

  consentToAI: boolean;

  enableSemanticVerification?: boolean;

  maxVerificationPairs?: number;

  similarityThreshold?: number;

  signal?: AbortSignal;

  onProgress?: (
    progress: RepeatedAnalysisProgress
  ) => void;
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId =
    auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before analysing repeated questions."
    );
  }

  return userId;
}

function checkAccount(
  userId: string
): void {

  if (
    auth.currentUser?.uid !==
    userId
  ) {

    throw new Error(
      "Your account changed during the analysis."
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
      "Repeated question analysis cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// VALIDATE ANALYSIS OPTIONS
// ========================================

function validateOptions(
  options: RepeatedQuestionAnalysisOptions
): void {

  const budget =
    options.maxVerificationPairs ??
    DEFAULT_VERIFICATION_BUDGET;

  if (
    !Number.isInteger(budget) ||
    budget < 0 ||
    budget > MAX_VERIFICATION_BUDGET
  ) {

    throw new Error(
      `Verification budget must be between ` +
      `0 and ${MAX_VERIFICATION_BUDGET}.`
    );
  }

  if (
    options.similarityThreshold !==
    undefined
  ) {

    const threshold =
      options.similarityThreshold;

    if (
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 1
    ) {

      throw new Error(
        "Similarity threshold must be between 0 and 1."
      );
    }
  }

  if (
    options.enableSemanticVerification !== false &&
    budget > 0 &&
    options.consentToAI !== true
  ) {

    throw new Error(
      "Consent is required to enable AI semantic verification."
    );
  }
}

// ========================================
// PROGRESS MANAGEMENT
// ========================================

function createProgressReporter(
  callback?: (
    progress: RepeatedAnalysisProgress
  ) => void
) {

  let previousPercentage = 0;

  return (
    progress: RepeatedAnalysisProgress
  ) => {

    const percentage =
      Math.max(
        previousPercentage,
        Math.min(
          100,
          Math.max(
            0,
            Math.round(progress.percentage)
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
// VERIFY SOURCE CONSISTENCY
// ========================================

async function validateAnalysisSources(

  subjectId: string,

  userId: string,

  sources: RepeatedAnalysisSource[],

  signal?: AbortSignal

): Promise<void> {

  checkAccount(userId);

  checkCancellation(signal);

  const sourceIds =
    new Set(
      sources.map(
        (source) => source.paperId
      )
    );

  if (
    sourceIds.size !== sources.length
  ) {

    throw new Error(
      "Duplicate analysis source detected."
    );
  }

  for (const source of sources) {

    checkAccount(userId);

    checkCancellation(signal);

    const paper =
      await getQuestionPaper(
        source.paperId
      );

    checkAccount(userId);

    checkCancellation(signal);

    if (!paper) {

      throw new Error(
        "An examination paper was deleted during analysis."
      );
    }

    if (
      paper.userId !== userId ||

      paper.subjectId !== subjectId ||

      paper.analysisStatus !== "completed" ||

      paper.extractionRunId !==
        source.extractionRunId ||

      paper.questionCount !==
        source.questionCount ||

      paper.updatedAt !==
        source.paperUpdatedAt
    ) {

      throw new Error(
        "An examination paper changed during analysis. " +
        "Please run the analysis again."
      );
    }

    const currentMappingRunId =
      paper.mappingStatus === "completed"

        ? paper.mappingRunId ?? null

        : null;

    if (
      currentMappingRunId !==
      source.mappingRunId
    ) {

      throw new Error(
        "Question syllabus mappings changed during analysis. " +
        "Please run the analysis again."
      );
    }

    if (
      paper.mappingStatus === "mapping" ||

      (
        paper.remappingStatus === "remapping" &&

        (
          !paper.remappingLock ||

          paper.remappingLock.expiresAt >
            Date.now()
        )
      )
    ) {

      throw new Error(
        "An examination paper is currently being processed."
      );
    }
  }

  // Detect newly available papers
  // that were not included in analysis.

  const currentPapers =
    await getQuestionPapersBySubject(
      subjectId
    );

  checkAccount(userId);

  checkCancellation(signal);

  const newAvailablePapers =
    currentPapers.filter(
      (paper) =>

        paper.userId === userId &&

        paper.subjectId === subjectId &&

        paper.analysisStatus === "completed" &&

        paper.questionCount > 0 &&

        paper.mappingStatus !== "mapping" &&

        !(
          paper.remappingStatus === "remapping" &&

          (
            !paper.remappingLock ||

            paper.remappingLock.expiresAt >
              Date.now()
          )
        ) &&

        !sourceIds.has(paper.id)
    );

  if (newAvailablePapers.length > 0) {

    throw new Error(
      "Additional examination papers are available. " +
      "Please run the analysis again."
    );
  }
}

// ========================================
// PREVENT DUPLICATE ANALYSIS
// ========================================

const activeAnalyses =
  new Set<string>();

// ========================================
// MAIN ANALYSIS ORCHESTRATION
// ========================================

export async function analyzeRepeatedQuestions(

  subjectId: string,

  options: RepeatedQuestionAnalysisOptions

): Promise<RepeatedQuestionAnalysisResult> {

  const userId =
    requireUserId();

  if (
    typeof subjectId !== "string" ||

    !subjectId.trim()
  ) {

    throw new Error(
      "A valid subject is required."
    );
  }

  validateOptions(options);

  const {
    signal,

    onProgress,

    similarityThreshold,

    enableSemanticVerification = true,

    maxVerificationPairs =
      DEFAULT_VERIFICATION_BUDGET,
  } = options;

  checkCancellation(signal);

  const analysisKey =
    userId;

  if (
    activeAnalyses.has(
      analysisKey
    )
  ) {

    throw new Error(
      "A repeated question analysis is already running."
    );
  }

  activeAnalyses.add(
    analysisKey
  );

  const reportProgress =
    createProgressReporter(
      onProgress
    );

  try {

    const warnings: string[] = [];

    // ====================================
    // STAGE 1: LOAD AND PREPARE QUESTIONS
    // ====================================

    reportProgress({

      stage: "loading",

      percentage: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Loading examination papers...",
    });

    const preparation =
      await prepareRepeatedQuestionAnalysis(

        subjectId,

        {
          signal,

          similarityThreshold,

          onProgress: (progress) => {

            reportProgress({

              ...progress,

              stage:
                progress.stage === "completed"

                  ? "similarity-matching"

                  : progress.stage,

              percentage:
                progress.percentage * 0.45,
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    warnings.push(
      ...preparation.warnings
    );

    const questions =
      preparation.questions;

    const totalQuestions =
      questions.length;

    if (totalQuestions === 0) {

      throw new Error(
        "No extracted questions are available. " +
        "Please upload and analyse examination papers first."
      );
    }

    if (
      preparation.sources.length < 2
    ) {

      warnings.push(
        "Fewer than two uploaded papers are available. " +
        "Cross-paper repetition analysis is limited."
      );
    }

    // ====================================
    // STAGE 2: AI SEMANTIC VERIFICATION
    // ====================================

    let verifications:
      SemanticVerification[] = [];

    let semanticVersion =
      "disabled";

    const candidates =
      preparation.similarityCandidates;

    const shouldVerify =

      enableSemanticVerification &&

      maxVerificationPairs > 0 &&

      candidates.length > 0;

    if (shouldVerify) {

      reportProgress({

        stage: "ai-verification",

        percentage: 45,

        processedQuestions: 0,

        totalQuestions:
          Math.min(
            candidates.length,
            maxVerificationPairs
          ),

        message:
          "Starting AI semantic verification...",
      });

      const semanticResult =
        await verifySimilarityCandidates(

          candidates,

          {
            consentToAI:
              options.consentToAI,

            maxPairs:
              maxVerificationPairs,

            signal,

            onProgress: (progress) => {

              reportProgress({

                ...progress,

                stage:
                  "ai-verification",

                percentage:
                  45 +
                  progress.percentage * 0.30,
              });
            },
          }
        );

      checkAccount(userId);

      checkCancellation(signal);

      verifications =
        semanticResult.verifications;

      semanticVersion =
        semanticResult.algorithmVersion;

      warnings.push(
        ...semanticResult.warnings
      );

      if (
        semanticResult.statistics.unverifiedPairs > 0
      ) {

        warnings.push(
          `${semanticResult.statistics.unverifiedPairs} ` +
          "candidate pairs remain unverified and were not " +
          "automatically merged."
        );
      }

    } else {

      if (candidates.length > 0) {

        warnings.push(
          "AI semantic verification was skipped. " +
          "Only exact textual repetitions are confirmed."
        );

      } else {

        semanticVersion =
          "not-required";
      }
    }

    // ====================================
    // STAGE 3: INTELLIGENT GROUPING
    // ====================================

    checkAccount(userId);

    checkCancellation(signal);

    reportProgress({

      stage: "grouping",

      percentage: 75,

      processedQuestions: 0,

      totalQuestions,

      message:
        "Grouping repeated examination questions...",
    });

    const groupingResult =
      groupRepeatedQuestions({

        subjectId,

        questions,

        verifications,
      });

    warnings.push(
      ...groupingResult.warnings
    );

    reportProgress({

      stage: "grouping",

      percentage: 85,

      processedQuestions:
        totalQuestions,

      totalQuestions,

      message:
        `${groupingResult.groups.length} ` +
        "repeated question groups identified.",
    });

    checkCancellation(signal);

    // ====================================
    // STAGE 4: CALCULATE ANALYTICS
    // ====================================

    reportProgress({

      stage: "calculating",

      percentage: 88,

      processedQuestions:
        totalQuestions,

      totalQuestions,

      message:
        "Calculating frequency, marks and priority statistics...",
    });

    const analyticsResult =
      calculateRepeatedQuestionAnalytics({

        subjectId,

        questions,

        groups:
          groupingResult.groups,
      });

    warnings.push(
      ...analyticsResult.warnings
    );

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 5: VALIDATE DATA CONSISTENCY
    // ====================================

    reportProgress({

      stage: "calculating",

      percentage: 95,

      processedQuestions:
        totalQuestions,

      totalQuestions,

      message:
        "Checking examination paper consistency...",
    });

    await validateAnalysisSources(

      subjectId,

      userId,

      preparation.sources,

      signal
    );

    const currentSubject =
      await getSubject(subjectId);

    checkAccount(userId);

    checkCancellation(signal);

    if (!currentSubject) {

      throw new Error(
        "The subject was deleted during analysis."
      );
    }

    if (
      currentSubject.name !==
      preparation.subjectName
    ) {

      throw new Error(
        "The subject changed during analysis. " +
        "Please run the analysis again."
      );
    }

    // ====================================
    // STAGE 6: CREATE FINAL RESULT
    // ====================================

    const algorithmVersion = [

      `pipeline:${REPEATED_ANALYSIS_VERSION}`,

      `similarity:${preparation.algorithmVersion}`,

      `semantic:${semanticVersion}`,

      `grouping:${groupingResult.algorithmVersion}`,

      `analytics:${analyticsResult.algorithmVersion}`,

    ].join("|");

    const result:
      RepeatedQuestionAnalysisResult = {

        id:
          crypto.randomUUID(),

        subjectId,

        subjectName:
          preparation.subjectName,

        groups:
          groupingResult.groups,

        statistics:
          analyticsResult.statistics,

        moduleStatistics:
          analyticsResult.moduleStatistics,

        sources:
          preparation.sources,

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
        totalQuestions,

      totalQuestions,

      message:
        "Repeated question analysis completed successfully.",
    });

    return result;

  } finally {

    activeAnalyses.delete(
      analysisKey
    );
  }
}
