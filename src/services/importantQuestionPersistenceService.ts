
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  analyzeImportantQuestions,
  checkImportantAnalysisFreshness,
} from "./importantQuestionAnalysisService";

import type {
  ImportantQuestionAnalysisOptions,
} from "./importantQuestionAnalysisService";

import {
  sortImportantQuestions,
} from "./importantQuestionRankingService";

import type {
  ImportantQuestion,
  ImportantQuestionAnalysisResult,
  ImportantQuestionAnalysisProgress,
} from "../types/importantQuestion";

import type {
  QuestionOccurrence,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

const COLLECTION_NAME =
  "importantQuestionAnalyses";

const MAX_BATCH_WRITES = 100;

const MAX_BATCH_BYTES = 3_000_000;

const MAX_DOCUMENT_BYTES = 700_000;

const LOCK_DURATION =
  10 * 60 * 1000;

const HEARTBEAT_INTERVAL =
  60 * 1000;

// ========================================
// TYPE DEFINITIONS
// ========================================

interface AnalysisLock {

  runId: string;

  expiresAt: number;
}

export interface SavedImportantAnalysisMetadata {

  subjectId: string;

  latestAnalysisId: string | null;

  status:
    | "pending"
    | "analyzing"
    | "completed"
    | "failed";

  lock: AnalysisLock | null;

  error: string | null;

  updatedAt: string;
}

interface StoredImportantAnalysisSummary
  extends Omit<
    ImportantQuestionAnalysisResult,
    "questions"
  > {

  questionCount: number;

  status:
    | "saving"
    | "completed";
}

type StoredImportantQuestion =
  Omit<ImportantQuestion, "occurrences">;

type StoredOccurrence =
  QuestionOccurrence & {
    sortOrder: number;
  };

export type ImportantQuestionPersistenceOptions =
  ImportantQuestionAnalysisOptions;

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId =
    auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in to access important questions."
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
      "Your account changed during the operation."
    );
  }
}

// ========================================
// SUBJECT VALIDATION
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
      "A valid subject identifier is required."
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
// FIRESTORE REFERENCES
// ========================================

function getAnalysisReference(

  userId: string,

  subjectId: string

) {

  validateSubjectId(subjectId);

  return doc(

    db,

    "users",

    userId,

    COLLECTION_NAME,

    subjectId
  );
}

function getRunReference(

  userId: string,

  subjectId: string,

  analysisId: string

) {

  return doc(

    getAnalysisReference(
      userId,
      subjectId
    ),

    "runs",

    analysisId
  );
}

// ========================================
// DOCUMENT SIZE VALIDATION
// ========================================

function validateDocumentSize(
  data: unknown
): number {

  const size =
    new TextEncoder()
      .encode(
        JSON.stringify(data)
      )
      .byteLength;

  if (size > MAX_DOCUMENT_BYTES) {

    throw new Error(
      "An important question document exceeds " +
      "the supported storage size."
    );
  }

  return size;
}

// ========================================
// SAFE PROGRESS REPORTING
// ========================================

function reportProgress(

  callback:
    ImportantQuestionPersistenceOptions["onProgress"],

  progress: ImportantQuestionAnalysisProgress

): void {

  try {

    callback?.(progress);

  } catch (error) {

    console.warn(
      "Important question progress callback failed:",
      error
    );
  }
}

// ========================================
// GET SAVED ANALYSIS METADATA
// ========================================

export async function getImportantAnalysisMetadata(

  subjectId: string

): Promise<
  SavedImportantAnalysisMetadata | null
> {

  const userId =
    requireUserId();

  const reference =
    getAnalysisReference(
      userId,
      subjectId
    );

  const snapshot =
    await getDoc(reference);

  checkAccount(userId);

  if (!snapshot.exists()) {

    return null;
  }

  const metadata =
    snapshot.data() as
      SavedImportantAnalysisMetadata;

  if (
    metadata.subjectId !== subjectId
  ) {

    throw new Error(
      "Invalid important question metadata."
    );
  }

  return metadata;
}

// ========================================
// ACQUIRE PROCESSING LOCK
// ========================================

async function acquireAnalysisLock(

  userId: string,

  subjectId: string,

  runId: string

): Promise<void> {

  const reference =
    getAnalysisReference(
      userId,
      subjectId
    );

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      const existing =
        snapshot.exists()

          ? snapshot.data() as
              SavedImportantAnalysisMetadata

          : null;

      checkAccount(userId);

      if (

        existing?.lock &&

        existing.lock.expiresAt > Date.now()

      ) {

        throw new Error(
          "Another important question analysis " +
          "is already running."
        );
      }

      const metadata:
        SavedImportantAnalysisMetadata = {

          subjectId,

          latestAnalysisId:
            existing?.latestAnalysisId ?? null,

          status: "analyzing",

          lock: {

            runId,

            expiresAt:
              Date.now() + LOCK_DURATION,
          },

          error: null,

          updatedAt:
            new Date().toISOString(),
        };

      transaction.set(
        reference,
        metadata,
        { merge: true }
      );
    }
  );
}

// ========================================
// REFRESH PROCESSING LOCK
// ========================================

async function refreshAnalysisLock(

  userId: string,

  subjectId: string,

  runId: string

): Promise<void> {

  const reference =
    getAnalysisReference(
      userId,
      subjectId
    );

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      const metadata =
        snapshot.data() as
          SavedImportantAnalysisMetadata
          | undefined;

      if (

        !metadata?.lock ||

        metadata.lock.runId !== runId ||

        metadata.lock.expiresAt <= Date.now()

      ) {

        throw new Error(
          "The important question analysis lock expired."
        );
      }

      checkAccount(userId);

      transaction.update(

        reference,

        {

          lock: {

            runId,

            expiresAt:
              Date.now() + LOCK_DURATION,
          },
        }
      );
    }
  );
}

// ========================================
// RELEASE FAILED ANALYSIS LOCK
// ========================================

async function releaseFailedAnalysis(

  userId: string,

  subjectId: string,

  runId: string,

  message: string

): Promise<void> {

  const reference =
    getAnalysisReference(
      userId,
      subjectId
    );

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      const snapshot =
        await transaction.get(reference);

      if (!snapshot.exists()) {

        return;
      }

      const metadata =
        snapshot.data() as
          SavedImportantAnalysisMetadata;

      if (
        metadata.lock?.runId !== runId
      ) {

        return;
      }

      checkAccount(userId);

      transaction.update(

        reference,

        {

          status:
            metadata.latestAnalysisId

              ? "completed"

              : "failed",

          lock: null,

          error:
            message.slice(0, 1000),

          updatedAt:
            new Date().toISOString(),
        }
      );
    }
  );
}

// ========================================
// VALIDATE RESULT BEFORE STORAGE
// ========================================

function validateAnalysisResult(

  result: ImportantQuestionAnalysisResult

): void {

  validateSubjectId(result.subjectId);

  if (

    !result.id ||

    result.id.includes("/") ||

    result.questions.length === 0 ||

    result.questions.length > 1000 ||

    result.statistics.totalImportantQuestions !==
      result.questions.length

  ) {

    throw new Error(
      "Invalid important question analysis result."
    );
  }

  const questionIds =
    new Set<string>();

  const occurrenceIds =
    new Set<string>();

  const sourcePapers =
    new Map(
      result.source.papers.map(
        (source) => [
          source.paperId,
          source,
        ]
      )
    );

  if (
    sourcePapers.size !==
    result.source.papers.length
  ) {

    throw new Error(
      "Duplicate analysis source papers detected."
    );
  }

  for (const question of result.questions) {

    if (

      !question.id ||

      question.id.includes("/") ||

      questionIds.has(question.id) ||

      question.subjectId !== result.subjectId ||

      !question.questionText.trim() ||

      question.occurrences.length === 0 ||

      question.occurrenceCount !==
        question.occurrences.length

    ) {

      throw new Error(
        "An invalid important question was detected."
      );
    }

    questionIds.add(question.id);

    if (

      question.importanceScore !== null &&

      (
        !Number.isFinite(
          question.importanceScore
        ) ||

        question.importanceScore < 0 ||

        question.importanceScore > 100
      )

    ) {

      throw new Error(
        "An invalid importance score was detected."
      );
    }

    if (

      question.importanceScore !==
        question.scoreBreakdown.finalScore ||

      question.priority !==
        question.scoreBreakdown.priority

    ) {

      throw new Error(
        "Important question scoring information is inconsistent."
      );
    }

    const paperIds =
      new Set<string>();

    for (const occurrence of question.occurrences) {

      const source =
        sourcePapers.get(
          occurrence.paperId
        );

      if (

        !occurrence.id ||

        occurrenceIds.has(occurrence.id) ||

        occurrence.subjectId !== result.subjectId ||

        !source ||

        occurrence.extractionRunId !==
          source.extractionRunId ||

        occurrence.mappingRunId !==
          source.mappingRunId

      ) {

        throw new Error(
          "Invalid or duplicate question occurrence detected."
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
      paperIds.size !== question.uniquePaperCount
    ) {

      throw new Error(
        "Important question paper counts are inconsistent."
      );
    }
  }

  if (

    occurrenceIds.size !==
      result.statistics.totalSourceQuestions ||

    sourcePapers.size !==
      result.statistics.totalPapers

  ) {

    throw new Error(
      "Important question source totals are inconsistent."
    );
  }
}

// ========================================
// SAVE ANALYSIS DOCUMENTS
// ========================================

async function saveAnalysisDocuments(

  userId: string,

  result: ImportantQuestionAnalysisResult,

  lockRunId: string,

  signal?: AbortSignal,

  onProgress?:
    ImportantQuestionPersistenceOptions["onProgress"]

): Promise<void> {

  validateAnalysisResult(result);

  const runReference =
    getRunReference(

      userId,

      result.subjectId,

      result.id
    );

  const {
    questions,
    ...summary
  } = result;

  const storedSummary:
    StoredImportantAnalysisSummary = {

      ...summary,

      questionCount:
        questions.length,

      status: "saving",
    };

  const totalDocuments =

    1 +

    questions.length +

    questions.reduce(

      (total, question) =>
        total + question.occurrences.length,

      0
    );

  let batch = writeBatch(db);

  let batchCount = 0;

  let batchBytes = 0;

  let savedDocuments = 0;

  async function commitBatch() {

    if (batchCount === 0) {

      return;
    }

    checkAccount(userId);

    checkCancellation(signal);

    // Confirm ownership of the processing
    // lock before committing each batch.

    await refreshAnalysisLock(

      userId,

      result.subjectId,

      lockRunId
    );

    checkAccount(userId);

    checkCancellation(signal);

    await batch.commit();

    savedDocuments += batchCount;

    batch = writeBatch(db);

    batchCount = 0;

    batchBytes = 0;

    reportProgress(

      onProgress,

      {

        stage: "saving",

        percentage:

          90 +

          Math.round(

            savedDocuments /
            totalDocuments *
            8
          ),

        processedQuestions:
          questions.length,

        totalQuestions:
          questions.length,

        message:

          `Saving important question documents: ` +

          `${savedDocuments}/${totalDocuments}`,
      }
    );
  }

  const summaryBytes =
    validateDocumentSize(
      storedSummary
    );

  batch.set(
    runReference,
    storedSummary
  );

  batchCount++;

  batchBytes += summaryBytes;

  for (const question of questions) {

    checkAccount(userId);

    checkCancellation(signal);

    const {

      occurrences,

      ...questionMetadata

    } = question;

    const storedQuestion:
      StoredImportantQuestion =
        questionMetadata;

    const questionReference =
      doc(

        runReference,

        "questions",

        question.id
      );

    const questionBytes =
      validateDocumentSize(
        storedQuestion
      );

    if (

      batchCount >= MAX_BATCH_WRITES ||

      batchBytes + questionBytes >
        MAX_BATCH_BYTES

    ) {

      await commitBatch();
    }

    batch.set(

      questionReference,

      storedQuestion
    );

    batchCount++;

    batchBytes += questionBytes;

    for (

      let index = 0;

      index < occurrences.length;

      index++

    ) {

      checkCancellation(signal);

      const occurrenceData:
        StoredOccurrence = {

          ...occurrences[index],

          sortOrder: index,
        };

      const occurrenceBytes =
        validateDocumentSize(
          occurrenceData
        );

      if (

        batchCount >= MAX_BATCH_WRITES ||

        batchBytes + occurrenceBytes >
          MAX_BATCH_BYTES

      ) {

        await commitBatch();
      }

      const occurrenceReference =
        doc(

          questionReference,

          "occurrences",

          String(index)
        );

      batch.set(

        occurrenceReference,

        occurrenceData
      );

      batchCount++;

      batchBytes += occurrenceBytes;
    }
  }

  await commitBatch();
}

// ========================================
// PUBLISH COMPLETED ANALYSIS
// ========================================

async function publishCompletedAnalysis(

  userId: string,

  result: ImportantQuestionAnalysisResult,

  lockRunId: string,

  signal?: AbortSignal

): Promise<void> {

  const metadataReference =
    getAnalysisReference(

      userId,

      result.subjectId
    );

  const runReference =
    getRunReference(

      userId,

      result.subjectId,

      result.id
    );

  await runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      checkCancellation(signal);

      const metadataSnapshot =
        await transaction.get(
          metadataReference
        );

      const runSnapshot =
        await transaction.get(
          runReference
        );

      const metadata =
        metadataSnapshot.data() as

          SavedImportantAnalysisMetadata
          | undefined;

      if (

        !metadata?.lock ||

        metadata.lock.runId !== lockRunId ||

        metadata.lock.expiresAt <= Date.now()

      ) {

        throw new Error(
          "The important question analysis lock " +
          "is no longer valid."
        );
      }

      if (

        !runSnapshot.exists() ||

        runSnapshot.data().status !== "saving" ||

        runSnapshot.data().id !== result.id ||

        runSnapshot.data().questionCount !==
          result.questions.length

      ) {

        throw new Error(
          "The saved important question run is invalid."
        );
      }

      // ==================================
      // VALIDATE SOURCE PAPERS
      // ==================================

      for (const source of result.source.papers) {

        const paperReference =
          doc(

            db,

            "users",

            userId,

            "questionPapers",

            source.paperId
          );

        const paperSnapshot =
          await transaction.get(
            paperReference
          );

        if (!paperSnapshot.exists()) {

          throw new Error(
            "A source examination paper was deleted."
          );
        }

        const paper =
          paperSnapshot.data();

        const mappingRunId =

          paper.mappingStatus === "completed"

            ? paper.mappingRunId ?? null

            : null;

        if (

          paper.userId !== userId ||

          paper.subjectId !== result.subjectId ||

          paper.analysisStatus !== "completed" ||

          paper.extractionRunId !==
            source.extractionRunId ||

          mappingRunId !==
            source.mappingRunId ||

          paper.questionCount !==
            source.questionCount ||

          paper.updatedAt !==
            source.paperUpdatedAt ||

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
            "An examination source changed " +
            "before analysis publication."
          );
        }
      }

      // ==================================
      // VALIDATE CURRENT SUBJECT
      // ==================================

      const subjectReference =
        doc(

          db,

          "users",

          userId,

          "subjects",

          result.subjectId
        );

      const subjectSnapshot =
        await transaction.get(
          subjectReference
        );

      if (

        !subjectSnapshot.exists() ||

        (subjectSnapshot.data().updatedAt ?? null) !==
          result.source.syllabusUpdatedAt ||

        subjectSnapshot.data().name !==
          result.subjectName

      ) {

        throw new Error(
          "The subject or syllabus changed " +
          "before analysis publication."
        );
      }

      // ==================================
      // VALIDATE REPEATED ANALYSIS
      // ==================================

      if (result.source.repeatedAnalysisId) {

        const repeatedReference =
          doc(

            db,

            "users",

            userId,

            "repeatedQuestionAnalyses",

            result.subjectId
          );

        const repeatedSnapshot =
          await transaction.get(
            repeatedReference
          );

        if (

          !repeatedSnapshot.exists() ||

          repeatedSnapshot.data().latestAnalysisId !==
            result.source.repeatedAnalysisId

        ) {

          throw new Error(
            "The source repeated question analysis changed."
          );
        }
      }

      checkAccount(userId);

      checkCancellation(signal);

      // All transaction reads are completed.
      // Publish the new result atomically.

      transaction.update(

        runReference,

        {
          status: "completed",
        }
      );

      transaction.update(

        metadataReference,

        {

          latestAnalysisId:
            result.id,

          status: "completed",

          lock: null,

          error: null,

          updatedAt:
            new Date().toISOString(),
        }
      );
    }
  );
}

// ========================================
// LOAD PREVIOUSLY SAVED ANALYSIS
// ========================================

export async function getSavedImportantQuestionAnalysis(

  subjectId: string

): Promise<
  ImportantQuestionAnalysisResult | null
> {

  const userId =
    requireUserId();

  const metadata =
    await getImportantAnalysisMetadata(
      subjectId
    );

  checkAccount(userId);

  if (!metadata?.latestAnalysisId) {

    return null;
  }

  const runReference =
    getRunReference(

      userId,

      subjectId,

      metadata.latestAnalysisId
    );

  const runSnapshot =
    await getDoc(runReference);

  checkAccount(userId);

  if (!runSnapshot.exists()) {

    throw new Error(
      "The saved important question analysis " +
      "could not be found."
    );
  }

  const storedSummary =
    runSnapshot.data() as
      StoredImportantAnalysisSummary;

  if (

    storedSummary.status !== "completed" ||

    storedSummary.subjectId !== subjectId ||

    storedSummary.id !==
      metadata.latestAnalysisId ||

    !Number.isInteger(
      storedSummary.questionCount
    ) ||

    storedSummary.questionCount < 1 ||

    storedSummary.questionCount > 1000

  ) {

    throw new Error(
      "The saved important question analysis is invalid."
    );
  }

  const questionSnapshot =
    await getDocs(

      collection(

        runReference,

        "questions"
      )
    );

  checkAccount(userId);

  if (

    questionSnapshot.size !==
      storedSummary.questionCount

  ) {

    throw new Error(
      "The saved important questions are incomplete."
    );
  }

  const questions:
    ImportantQuestion[] = [];

  const seenOccurrenceIds =
    new Set<string>();

  // Load occurrences in small parallel
  // batches to reduce sequential latency.

  const READ_BATCH_SIZE = 8;

  for (

    let start = 0;

    start < questionSnapshot.docs.length;

    start += READ_BATCH_SIZE

  ) {

    checkAccount(userId);

    const documents =
      questionSnapshot.docs.slice(

        start,

        start + READ_BATCH_SIZE
      );

    const loadedQuestions =
      await Promise.all(

        documents.map(
          async (questionDocument) => {

            const question =
              questionDocument.data() as
                StoredImportantQuestion;

            if (

              question.id !== questionDocument.id ||

              question.subjectId !== subjectId

            ) {

              throw new Error(
                "An invalid saved question was detected."
              );
            }

            const occurrenceSnapshot =
              await getDocs(

                collection(

                  questionDocument.ref,

                  "occurrences"
                )
              );

            checkAccount(userId);

            if (

              occurrenceSnapshot.size !==
                question.occurrenceCount

            ) {

              throw new Error(
                "A saved question contains incomplete occurrences."
              );
            }

            const storedOccurrences =
              occurrenceSnapshot.docs

                .map(
                  (document) =>
                    document.data() as StoredOccurrence
                )

                .sort(
                  (first, second) =>
                    first.sortOrder -
                    second.sortOrder
                );

            const occurrences =
              storedOccurrences.map(

                (storedOccurrence, index) => {

                  const {

                    sortOrder,

                    ...occurrence

                  } = storedOccurrence;

                  if (

                    sortOrder !== index ||

                    !occurrence.id ||

                    occurrence.subjectId !== subjectId ||

                    seenOccurrenceIds.has(
                      occurrence.id
                    )

                  ) {

                    throw new Error(
                      "An invalid or duplicate saved occurrence was detected."
                    );
                  }

                  seenOccurrenceIds.add(
                    occurrence.id
                  );

                  return occurrence;
                }
              );

            return {

              ...question,

              occurrences,

            } satisfies ImportantQuestion;
          }
        )
      );

    questions.push(
      ...loadedQuestions
    );
  }

  checkAccount(userId);

  const {

    questionCount,

    status,

    ...summary

  } = storedSummary;

  if (

    questionCount !== questions.length ||

    status !== "completed"

  ) {

    throw new Error(
      "Saved analysis metadata is inconsistent."
    );
  }

  const result:
    ImportantQuestionAnalysisResult = {

      ...summary,

      questions:
        sortImportantQuestions(
          questions
        ),
    };

  validateAnalysisResult(result);

  return result;
}

// ========================================
// MAIN ANALYZE AND SAVE CONTROLLER
// ========================================

export async function analyzeAndSaveImportantQuestions(

  subjectId: string,

  options: ImportantQuestionPersistenceOptions = {}

): Promise<ImportantQuestionAnalysisResult> {

  const userId =
    requireUserId();

  validateSubjectId(subjectId);

  checkCancellation(
    options.signal
  );

  const lockRunId =
    crypto.randomUUID();

  await acquireAnalysisLock(

    userId,

    subjectId,

    lockRunId
  );

  const controller =
    new AbortController();

  const signal =

    options.signal

      ? AbortSignal.any([

          options.signal,

          controller.signal,
        ])

      : controller.signal;

  let heartbeatRunning = false;

  let heartbeatError: Error | null = null;

  let publishing = false;

  let heartbeatTask:
    Promise<void> | null = null;

  const heartbeat =
    setInterval(() => {

      if (
        heartbeatRunning ||
        publishing
      ) {

        return;
      }

      heartbeatRunning = true;

      heartbeatTask =
        refreshAnalysisLock(

          userId,

          subjectId,

          lockRunId

        ).catch((error: unknown) => {

          heartbeatError =

            error instanceof Error

              ? error

              : new Error(
                  "Unable to refresh the important question analysis lock."
                );

          controller.abort(
            heartbeatError
          );

        }).finally(() => {

          heartbeatRunning = false;
        });

    }, HEARTBEAT_INTERVAL);

  try {

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 1: RUN IMPORTANT QUESTION ENGINE
    // ====================================

    const result =
      await analyzeImportantQuestions(

        subjectId,

        {

          ...options,

          signal,

          onProgress: (progress) => {

            reportProgress(

              options.onProgress,

              {

                ...progress,

                stage:

                  progress.stage === "completed"

                    ? "validating"

                    : progress.stage,

                percentage:

                  Math.round(
                    progress.percentage * 0.89
                  ),
              }
            );
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    validateAnalysisResult(result);

    // ====================================
    // STAGE 2: VALIDATE FRESHNESS
    // ====================================

    const freshness =
      await checkImportantAnalysisFreshness(

        subjectId,

        result.source,

        signal
      );

    if (!freshness.isFresh) {

      throw new Error(
        freshness.reasons.join(" ")
      );
    }

    // ====================================
    // STAGE 3: SAVE ANALYSIS DOCUMENTS
    // ====================================

    reportProgress(

      options.onProgress,

      {

        stage: "saving",

        percentage: 90,

        processedQuestions:
          result.questions.length,

        totalQuestions:
          result.questions.length,

        message:
          "Saving important question analysis...",
      }
    );

    await saveAnalysisDocuments(

      userId,

      result,

      lockRunId,

      signal,

      options.onProgress
    );

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 4: FINAL FRESHNESS CHECK
    // ====================================

    const finalFreshness =
      await checkImportantAnalysisFreshness(

        subjectId,

        result.source,

        signal
      );

    if (!finalFreshness.isFresh) {

      throw new Error(
        finalFreshness.reasons.join(" ")
      );
    }

    // Stop heartbeat before publication
    // to avoid refreshing a released lock.

    publishing = true;

    clearInterval(heartbeat);

    if (heartbeatTask) {

      await heartbeatTask;
    }

    checkAccount(userId);

    checkCancellation(signal);

    await refreshAnalysisLock(

      userId,

      subjectId,

      lockRunId
    );

    reportProgress(

      options.onProgress,

      {

        stage: "saving",

        percentage: 99,

        processedQuestions:
          result.questions.length,

        totalQuestions:
          result.questions.length,

        message:
          "Publishing completed important question analysis...",
      }
    );

    // ====================================
    // STAGE 5: ATOMIC PUBLICATION
    // ====================================

    await publishCompletedAnalysis(

      userId,

      result,

      lockRunId,

      signal
    );

    reportProgress(

      options.onProgress,

      {

        stage: "completed",

        percentage: 100,

        processedQuestions:
          result.questions.length,

        totalQuestions:
          result.questions.length,

        message:
          "Important question analysis saved successfully.",
      }
    );

    return result;

  } catch (error) {

    publishing = true;

    clearInterval(heartbeat);

    if (heartbeatTask) {

      await heartbeatTask;
    }

    const failure =
      heartbeatError ?? error;

    const message =

      failure instanceof Error

        ? failure.message

        : "Important question analysis failed.";

    if (
      auth.currentUser?.uid === userId
    ) {

      try {

        await releaseFailedAnalysis(

          userId,

          subjectId,

          lockRunId,

          message
        );

      } catch (releaseError) {

        console.error(

          "Unable to release important question analysis lock:",

          releaseError
        );
      }
    }

    throw failure;

  } finally {

    publishing = true;

    clearInterval(heartbeat);
  }
}

// ========================================
// RE-EXPORT FRESHNESS CHECK
// ========================================

export {
  checkImportantAnalysisFreshness,
};
