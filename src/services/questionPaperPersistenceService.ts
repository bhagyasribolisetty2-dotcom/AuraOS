
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  analyzeQuestionPaper,
} from "./questionPaperAnalysisService";

import type {
  QuestionPaperAnalysisProgress,
  QuestionPaperExtractionResult,
} from "./questionPaperAnalysisService";

import type {
  ExtractedQuestion,
  QuestionPaper,
} from "../types/questionPaper";

// ========================================
// CONFIGURATION
// ========================================

const LOCK_DURATION = 10 * 60 * 1000;

const MAX_QUESTIONS = 400;

const MAX_RESULT_BYTES = 3 * 1024 * 1024;

// ========================================
// TYPES
// ========================================

interface AnalysisLock {

  runId: string;

  expiresAt: number;
}

interface StoredPaper extends QuestionPaper {

  analysisLock?: AnalysisLock | null;

  analysisError?: string | null;
}

export type SavedExtractionSummary = Omit<
  QuestionPaperExtractionResult,
  "questions"
> & {

  questionCount: number;

  runId: string;
};

interface PersistenceOptions {

  consentToAI: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionPaperAnalysisProgress
  ) => void;
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in first."
    );
  }

  return userId;
}

function checkAccount(
  userId: string
): void {

  if (auth.currentUser?.uid !== userId) {

    throw new Error(
      "Your account has changed."
    );
  }
}

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Question paper analysis cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// FIRESTORE REFERENCES
// ========================================

function paperReference(
  userId: string,
  paperId: string
) {

  return doc(
    db,
    "users",
    userId,
    "questionPapers",
    paperId
  );
}

function questionsReference(
  userId: string,
  paperId: string
) {

  return collection(
    paperReference(userId, paperId),
    "questions"
  );
}

function extractionReference(
  userId: string,
  paperId: string
) {

  return doc(
    paperReference(userId, paperId),
    "analysis",
    "extraction"
  );
}

// ========================================
// ACQUIRE ANALYSIS LOCK
// ========================================

async function acquireAnalysisLock(

  userId: string,

  paperId: string,

  runId: string

): Promise<void> {

  const reference =
    paperReference(userId, paperId);

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {

        throw new Error(
          "Question paper not found."
        );
      }

      const paper =
        snapshot.data() as StoredPaper;

      if (paper.userId !== userId) {

        throw new Error(
          "Access denied."
        );
      }

      if (
        paper.analysisStatus === "completed"
      ) {

        throw new Error(
          "This paper already has saved analysis results."
        );
      }

      const currentLock =
        paper.analysisLock;

      if (
        currentLock &&
        currentLock.expiresAt > Date.now()
      ) {

        throw new Error(
          "This question paper is already being analyzed."
        );
      }

      // Do not automatically recover a lockless
      // active status from an older implementation.

      if (
        !currentLock &&
        (
          paper.analysisStatus === "extracting" ||
          paper.analysisStatus === "analyzing"
        )
      ) {

        throw new Error(
          "An unfinished analysis requires recovery."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        analysisStatus: "extracting",

        analysisError: null,

        analysisLock: {

          runId,

          expiresAt:
            Date.now() + LOCK_DURATION,
        },

        updatedAt:
          new Date().toISOString(),

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// RENEW ANALYSIS LOCK
// ========================================

async function renewAnalysisLock(

  userId: string,

  paperId: string,

  runId: string

): Promise<void> {

  const reference =
    paperReference(userId, paperId);

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {

        throw new Error(
          "Question paper no longer exists."
        );
      }

      const paper =
        snapshot.data() as StoredPaper;

      if (
        paper.analysisLock?.runId !== runId ||
        paper.analysisLock.expiresAt <= Date.now()
      ) {

        throw new Error(
          "The analysis session has expired."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        analysisLock: {

          runId,

          expiresAt:
            Date.now() + LOCK_DURATION,
        },

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// MARK ANALYSIS FAILURE
// ========================================

async function markAnalysisFailed(

  userId: string,

  paperId: string,

  runId: string,

  message: string

): Promise<void> {

  checkAccount(userId);

  const reference =
    paperReference(userId, paperId);

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {
        return;
      }

      const paper =
        snapshot.data() as StoredPaper;

      if (
        paper.analysisLock?.runId !== runId
      ) {
        return;
      }

      checkAccount(userId);

      transaction.update(reference, {

        analysisStatus: "failed",

        analysisLock: null,

        analysisError:
          message.slice(0, 1000),

        updatedAt:
          new Date().toISOString(),

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// SAVE COMPLETE EXTRACTION
// ========================================

async function saveExtractionResult(

  userId: string,

  runId: string,

  result: QuestionPaperExtractionResult

): Promise<void> {

  checkAccount(userId);

  if (
    result.questions.length === 0
  ) {

    throw new Error(
      "No examination questions were detected."
    );
  }

  if (
    result.questions.length > MAX_QUESTIONS
  ) {

    throw new Error(
      `A maximum of ${MAX_QUESTIONS} questions ` +
      "can currently be saved per paper."
    );
  }

  const resultBytes =
    new TextEncoder().encode(
      JSON.stringify(result)
    ).byteLength;

  if (
    resultBytes > MAX_RESULT_BYTES
  ) {

    throw new Error(
      "The extracted result is too large to save."
    );
  }

  const reference =
    paperReference(userId, result.paperId);

  const questionsCollection =
    questionsReference(
      userId,
      result.paperId
    );

  const summaryReference =
    extractionReference(
      userId,
      result.paperId
    );

  const summary: SavedExtractionSummary = {

    paperId: result.paperId,

    subjectId: result.subjectId,

    documentType: result.documentType,

    totalPages: result.totalPages,

    textPages: result.textPages,

    scannedPages: result.scannedPages,

    warnings: result.warnings.slice(0, 100),

    extractedAt: result.extractedAt,

    questionCount:
      result.questions.length,

    runId,
  };

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {

        throw new Error(
          "Question paper no longer exists."
        );
      }

      const paper =
        snapshot.data() as StoredPaper;

      if (
        paper.analysisLock?.runId !== runId ||
        paper.analysisLock.expiresAt <= Date.now()
      ) {

        throw new Error(
          "The analysis session has expired."
        );
      }

      if (
        paper.subjectId !== result.subjectId
      ) {

        throw new Error(
          "The academic subject has changed."
        );
      }

      if (
        paper.analysisStatus === "completed"
      ) {

        throw new Error(
          "This paper has already been analyzed."
        );
      }

      checkAccount(userId);

      // SAVE INDIVIDUAL QUESTIONS

      result.questions.forEach(
        (question, index) => {

          transaction.set(

            doc(
              questionsCollection,
              question.id
            ),

            {

              ...question,

              runId,

              sortOrder: index,
            }
          );
        }
      );

      // SAVE EXTRACTION SUMMARY

      transaction.set(

        summaryReference,

        {

          ...summary,

          serverCreatedAt:
            serverTimestamp(),
        }
      );

      // MARK QUESTION PAPER COMPLETED

      transaction.update(reference, {

        analysisStatus: "completed",

        questionCount:
          result.questions.length,

        analyzedAt:
          result.extractedAt,

        analysisLock: null,

        analysisError: null,

        extractionRunId: runId,

        updatedAt:
          new Date().toISOString(),

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// GET SAVED EXTRACTION SUMMARY
// ========================================

export async function getSavedExtractionSummary(

  paperId: string

): Promise<SavedExtractionSummary | null> {

  const userId = requireUserId();

  const snapshot = await getDoc(

    extractionReference(
      userId,
      paperId
    )
  );

  checkAccount(userId);

  if (!snapshot.exists()) {
    return null;
  }

 return snapshot.data() as SavedExtractionSummary;
}

// ========================================
// GET SAVED QUESTIONS
// ========================================

export async function getExtractedQuestions(

  paperId: string

): Promise<ExtractedQuestion[]> {

  const userId = requireUserId();

  const summary =
    await getSavedExtractionSummary(paperId);

  checkAccount(userId);

  if (!summary) {
    return [];
  }

  const snapshot = await getDocs(

    questionsReference(
      userId,
      paperId
    )
  );

  checkAccount(userId);

  return snapshot.docs

    .map((item) => ({

      ...item.data(),

      id: item.id,

    }) as ExtractedQuestion & {

      runId: string;

      sortOrder: number;
    })

    .filter(
      (item) =>
        item.runId === summary.runId
    )

    .sort(
      (first, second) =>
        first.sortOrder -
        second.sortOrder
    );
}

// ========================================
// MAIN ANALYSIS AND PERSISTENCE CONTROLLER
// ========================================

export async function analyzeAndSaveQuestionPaper(

  paperId: string,

  options: PersistenceOptions

): Promise<QuestionPaperExtractionResult> {

  if (options.consentToAI !== true) {

    throw new Error(
      "Consent is required before AI processing."
    );
  }

  const userId = requireUserId();

  const runId = crypto.randomUUID();

  checkCancellation(options.signal);

  const internalController =
    new AbortController();

  const signal = options.signal

    ? AbortSignal.any([
        options.signal,
        internalController.signal,
      ])

    : internalController.signal;

  await acquireAnalysisLock(
    userId,
    paperId,
    runId
  );

  let heartbeatRunning = false;

  let heartbeatError: Error | null = null;

  // Keep the lock alive during long analysis.

  const heartbeat = window.setInterval(

    () => {

      if (
        heartbeatRunning ||
        signal.aborted
      ) {
        return;
      }

      heartbeatRunning = true;

      void renewAnalysisLock(
        userId,
        paperId,
        runId
      )

        .catch((error) => {

          heartbeatError =
            error instanceof Error

              ? error

              : new Error(
                  "Unable to renew analysis session."
                );

          internalController.abort();
        })

        .finally(() => {

          heartbeatRunning = false;
        });
    },

    60_000
  );

  try {

    checkCancellation(signal);

    const result =
      await analyzeQuestionPaper(

        paperId,

        {

          consentToAI: true,

          signal,

          onProgress: (progress) => {

            options.onProgress?.({

              ...progress,

              stage:
                progress.stage === "completed"
                  ? "validating"
                  : progress.stage,

              percentage:
                Math.round(
                  progress.percentage * 0.95
                ),

              message:
                progress.stage === "completed"

                  ? "Preparing questions for storage..."

                  : progress.message,
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    // VERIFY AND EXTEND SESSION BEFORE SAVING

    await renewAnalysisLock(
      userId,
      paperId,
      runId
    );

    const reference =
      paperReference(userId, paperId);

    await runTransaction(

      db,

      async (transaction) => {

        checkAccount(userId);

        const snapshot =
          await transaction.get(reference);

        const paper =
          snapshot.data() as
            StoredPaper | undefined;

        if (
          !paper ||
          paper.analysisLock?.runId !== runId ||
          paper.analysisLock.expiresAt <= Date.now()
        ) {

          throw new Error(
            "Analysis session expired."
          );
        }

        checkAccount(userId);

        transaction.update(reference, {

          analysisStatus: "analyzing",

          updatedAt:
            new Date().toISOString(),

          serverUpdatedAt:
            serverTimestamp(),
        });
      }
    );

    options.onProgress?.({

      stage: "validating",

      percentage: 97,

      currentPage: result.totalPages,

      totalPages: result.totalPages,

      currentBatch:
        Math.ceil(result.totalPages / 3),

      totalBatches:
        Math.ceil(result.totalPages / 3),

      extractedQuestions:
        result.questions.length,

      message:
        "Saving extracted questions to Firestore...",
    });

    checkCancellation(signal);

    // STOP HEARTBEAT BEFORE FINAL COMMIT

    window.clearInterval(heartbeat);

    await saveExtractionResult(

      userId,

      runId,

      result
    );

    options.onProgress?.({

      stage: "completed",

      percentage: 100,

      currentPage: result.totalPages,

      totalPages: result.totalPages,

      currentBatch:
        Math.ceil(result.totalPages / 3),

      totalBatches:
        Math.ceil(result.totalPages / 3),

      extractedQuestions:
        result.questions.length,

      message:
        `${result.questions.length} questions saved successfully.`,
    });

    return result;

  } catch (error) {

    const finalError =
      heartbeatError ?? error;

    const message =
      finalError instanceof Error

        ? finalError.message

        : "Question paper analysis failed.";

    if (
      auth.currentUser?.uid === userId
    ) {

      try {

        await markAnalysisFailed(

          userId,

          paperId,

          runId,

          message
        );

      } catch (saveError) {

        console.error(

          "Unable to update analysis status:",

          saveError
        );
      }
    }

    throw finalError;

  } finally {

    window.clearInterval(heartbeat);
  }
}
