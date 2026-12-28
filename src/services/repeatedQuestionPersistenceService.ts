
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  writeBatch,
} from "firebase/firestore";

import {
  auth,
  db,
} from "./firebase";

import {
  analyzeRepeatedQuestions,
} from "./repeatedQuestionAnalysisService";

import type {
  RepeatedQuestionAnalysisOptions,
} from "./repeatedQuestionAnalysisService";

import {
  getQuestionPapersBySubject,
} from "./questionPaperService";

import type {
  QuestionOccurrence,
  RepeatedQuestionGroup,
  RepeatedQuestionAnalysisResult,
  RepeatedAnalysisSource,
  RepeatedAnalysisProgress,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

const COLLECTION_NAME =
  "repeatedQuestionAnalyses";

const MAX_BATCH_WRITES = 100;

const MAX_BATCH_BYTES = 3_000_000;

const MAX_DOCUMENT_BYTES = 700_000;

const ANALYSIS_LOCK_DURATION =
  10 * 60 * 1000;

const HEARTBEAT_INTERVAL =
  60 * 1000;

// ========================================
// TYPE DEFINITIONS
// ========================================

type AnalysisStorageStatus =
  | "saving"
  | "completed"
  | "failed";

interface AnalysisLock {
  runId: string;

  expiresAt: number;
}

interface StoredAnalysisGroup
  extends Omit<
    RepeatedQuestionGroup,
    "occurrences"
  > {}

interface StoredAnalysisSummary
  extends Omit<
    RepeatedQuestionAnalysisResult,
    "groups"
  > {

  groupCount: number;

  status: AnalysisStorageStatus;
}

export interface SavedRepeatedAnalysisMetadata {

  subjectId: string;

  latestAnalysisId: string | null;

  status:
    | "pending"
    | "analyzing"
    | "completed"
    | "failed";

  lock: AnalysisLock | null;

  updatedAt: string;

  error?: string | null;
}

export interface AnalysisFreshnessResult {

  isFresh: boolean;

  reasons: string[];
}

interface PersistenceOptions
  extends RepeatedQuestionAnalysisOptions {}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId =
    auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before accessing repeated question analyses."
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
// FIRESTORE REFERENCES
// ========================================

function getAnalysisReference(

  userId: string,

  subjectId: string

) {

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
// VALIDATE DOCUMENT SIZE
// ========================================

function getDocumentSize(
  data: unknown
): number {

  return new TextEncoder()
    .encode(
      JSON.stringify(data)
    )
    .byteLength;
}

function validateDocumentSize(
  data: unknown
): number {

  const size =
    getDocumentSize(data);

  if (
    size > MAX_DOCUMENT_BYTES
  ) {

    throw new Error(
      "An analysis document exceeds the supported storage size."
    );
  }

  return size;
}

// ========================================
// GET SAVED ANALYSIS METADATA
// ========================================

export async function getRepeatedAnalysisMetadata(

  subjectId: string

): Promise<
  SavedRepeatedAnalysisMetadata | null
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

  return snapshot.data() as
    SavedRepeatedAnalysisMetadata;
}

// ========================================
// ACQUIRE ANALYSIS LOCK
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
        await transaction.get(
          reference
        );

      const existing =
        snapshot.exists()

          ? snapshot.data() as
              SavedRepeatedAnalysisMetadata

          : null;

      if (

        existing?.lock &&

        existing.lock.expiresAt >
          Date.now()

      ) {

        throw new Error(
          "Another repeated question analysis is already running."
        );
      }

      transaction.set(

        reference,

        {

          subjectId,

          latestAnalysisId:
            existing?.latestAnalysisId ??
            null,

          status: "analyzing",

          lock: {

            runId,

            expiresAt:
              Date.now() +
              ANALYSIS_LOCK_DURATION,
          },

          updatedAt:
            new Date().toISOString(),

          error: null,
        },

        {
          merge: true,
        }
      );
    }
  );
}

// ========================================
// REFRESH ANALYSIS LOCK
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
        await transaction.get(
          reference
        );

      const metadata =
        snapshot.data() as
          SavedRepeatedAnalysisMetadata
          | undefined;

      if (

        !metadata?.lock ||

        metadata.lock.runId !== runId ||

        metadata.lock.expiresAt <= Date.now()

      ) {

        throw new Error(
          "The analysis lock is no longer valid."
        );
      }

      transaction.update(

        reference,

        {

          lock: {

            runId,

            expiresAt:
              Date.now() +
              ANALYSIS_LOCK_DURATION,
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

  errorMessage: string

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
        await transaction.get(
          reference
        );

      if (!snapshot.exists()) {

        return;
      }

      const metadata =
        snapshot.data() as
          SavedRepeatedAnalysisMetadata;

      if (
        metadata.lock?.runId !== runId
      ) {

        return;
      }

      transaction.update(

        reference,

        {

          status:
            metadata.latestAnalysisId

              ? "completed"

              : "failed",

          lock: null,

          error:
            errorMessage.slice(
              0,
              1000
            ),

          updatedAt:
            new Date().toISOString(),
        }
      );
    }
  );
}

// ========================================
// CHECK ANALYSIS FRESHNESS
// ========================================

export async function checkRepeatedAnalysisFreshness(

  subjectId: string,

  sources: RepeatedAnalysisSource[]

): Promise<AnalysisFreshnessResult> {

  const userId =
    requireUserId();

  const reasons: string[] = [];

  const papers =
    await getQuestionPapersBySubject(
      subjectId
    );

  checkAccount(userId);

  const paperMap =
    new Map(

      papers

        .filter(
          (paper) =>
            paper.userId === userId &&
            paper.subjectId === subjectId
        )

        .map(
          (paper) => [
            paper.id,
            paper,
          ] as const
        )
    );

  const savedSourceIds =
    new Set(
      sources.map(
        (source) => source.paperId
      )
    );

  for (const source of sources) {

    const paper =
      paperMap.get(
        source.paperId
      );

    if (!paper) {

      reasons.push(
        "An analysed examination paper was deleted."
      );

      continue;
    }

    if (
      paper.analysisStatus !== "completed"
    ) {

      reasons.push(
        `${paper.title} is no longer fully analysed.`
      );

      continue;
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

      reasons.push(
        `${paper.title} is currently being processed.`
      );

      continue;
    }

    const currentMappingRunId =
      paper.mappingStatus === "completed"

        ? paper.mappingRunId ?? null

        : null;

    if (

      paper.extractionRunId !==
        source.extractionRunId ||

      currentMappingRunId !==
        source.mappingRunId ||

      paper.questionCount !==
        source.questionCount ||

      paper.updatedAt !==
        source.paperUpdatedAt

    ) {

      reasons.push(
        `${paper.title} has changed since the previous analysis.`
      );
    }
  }

  for (const paper of paperMap.values()) {

    const isAvailable =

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
      );

    if (

      isAvailable &&

      !savedSourceIds.has(paper.id)

    ) {

      reasons.push(
        `${paper.title} is newly available for analysis.`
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
// SAVE ANALYSIS DOCUMENTS
// ========================================

async function saveAnalysisDocuments(

  userId: string,

  result: RepeatedQuestionAnalysisResult,

  signal?: AbortSignal,

  onProgress?: (
    progress: RepeatedAnalysisProgress
  ) => void

): Promise<void> {

  const runReference =
    getRunReference(

      userId,

      result.subjectId,

      result.id
    );

  const {

    groups,

    ...summary

  } = result;

  const storedSummary:
    StoredAnalysisSummary = {

      ...summary,

      groupCount:
        groups.length,

      status: "saving",
    };

  validateDocumentSize(
    storedSummary
  );

  let batch =
    writeBatch(db);

  let writeCount = 0;

  let batchBytes = 0;

  const totalDocuments =
    1 +

    groups.length +

    groups.reduce(

      (total, group) =>
        total +
        group.occurrences.length,

      0
    );

  let savedDocuments = 0;

  async function commitCurrentBatch() {

    if (writeCount === 0) {

      return;
    }

    checkAccount(userId);

    checkCancellation(signal);

    await batch.commit();

    savedDocuments += writeCount;

    batch =
      writeBatch(db);

    writeCount = 0;

    batchBytes = 0;

    onProgress?.({

      stage: "saving",

      percentage:
        95 +

        Math.round(

          savedDocuments /
          totalDocuments *
          4
        ),

      processedQuestions:
        result.statistics.totalQuestions,

      totalQuestions:
        result.statistics.totalQuestions,

      message:
        `Saving analysis documents: ` +
        `${savedDocuments}/${totalDocuments}`,
    });
  }

  batch.set(
    runReference,
    storedSummary
  );

  writeCount++;

  batchBytes +=
    getDocumentSize(
      storedSummary
    );

  for (const group of groups) {

    checkAccount(userId);

    checkCancellation(signal);

    const {

      occurrences,

      ...groupMetadata

    } = group;

    const storedGroup:
      StoredAnalysisGroup =
        groupMetadata;

    const groupReference =
      doc(

        runReference,

        "groups",

        group.id
      );

    const groupBytes =
      validateDocumentSize(
        storedGroup
      );

    if (

      writeCount >= MAX_BATCH_WRITES ||

      batchBytes + groupBytes >
        MAX_BATCH_BYTES

    ) {

      await commitCurrentBatch();
    }

    batch.set(
      groupReference,
      storedGroup
    );

    writeCount++;

    batchBytes += groupBytes;

    for (

      let index = 0;

      index < occurrences.length;

      index++

    ) {

      checkAccount(userId);

      checkCancellation(signal);

      const occurrence =
        occurrences[index];

      const occurrenceData = {

        ...occurrence,

        sortOrder: index,
      };

      const occurrenceBytes =
        validateDocumentSize(
          occurrenceData
        );

      if (

        writeCount >= MAX_BATCH_WRITES ||

        batchBytes + occurrenceBytes >
          MAX_BATCH_BYTES

      ) {

        await commitCurrentBatch();
      }

      const occurrenceReference =
        doc(

          groupReference,

          "occurrences",

          String(index)
        );

      batch.set(

        occurrenceReference,

        occurrenceData
      );

      writeCount++;

      batchBytes +=
        occurrenceBytes;
    }
  }

  await commitCurrentBatch();
}

// ========================================
// PUBLISH COMPLETED ANALYSIS
// ========================================

async function publishCompletedAnalysis(

  userId: string,

  result: RepeatedQuestionAnalysisResult,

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
          SavedRepeatedAnalysisMetadata
          | undefined;

      if (

        metadata?.lock?.runId !== lockRunId ||

        metadata.lock.expiresAt <= Date.now()

      ) {

        throw new Error(
          "The analysis lock expired before completion."
        );
      }

      if (

        !runSnapshot.exists() ||

        runSnapshot.data().status !== "saving"

      ) {

        throw new Error(
          "The stored analysis run is invalid."
        );
      }

      // Recheck the source papers within
      // the publication transaction.

      for (const source of result.sources) {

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
            "A source paper was deleted before saving."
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

          paper.extractionRunId !== source.extractionRunId ||

          mappingRunId !== source.mappingRunId ||

          paper.questionCount !== source.questionCount ||

          paper.updatedAt !== source.paperUpdatedAt ||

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
            "A source paper changed before the analysis could be saved."
          );
        }
      }

      checkAccount(userId);

      checkCancellation(signal);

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
// LOAD SAVED ANALYSIS
// ========================================

export async function getSavedRepeatedQuestionAnalysis(

  subjectId: string

): Promise<
  RepeatedQuestionAnalysisResult | null
> {

  const userId =
    requireUserId();

  const metadata =
    await getRepeatedAnalysisMetadata(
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
    await getDoc(
      runReference
    );

  checkAccount(userId);

  if (!runSnapshot.exists()) {

    throw new Error(
      "The saved analysis could not be found."
    );
  }

  const storedSummary =
    runSnapshot.data() as
      StoredAnalysisSummary;

  if (

    storedSummary.status !== "completed" ||

    storedSummary.subjectId !== subjectId ||

    storedSummary.id !== metadata.latestAnalysisId

  ) {

    throw new Error(
      "The saved analysis is incomplete or invalid."
    );
  }

  const groupsSnapshot =
    await getDocs(

      collection(

        runReference,

        "groups"
      )
    );

  checkAccount(userId);

  if (

    groupsSnapshot.size !==
      storedSummary.groupCount

  ) {

    throw new Error(
      "The saved question groups are incomplete."
    );
  }

  const groups:
    RepeatedQuestionGroup[] = [];

  const seenOccurrenceIds =
    new Set<string>();

  for (

    const groupDocument of groupsSnapshot.docs

  ) {

    checkAccount(userId);

    const group =
      groupDocument.data() as
        StoredAnalysisGroup;

    if (

      group.id !== groupDocument.id ||

      group.subjectId !== subjectId

    ) {

      throw new Error(
        "An invalid saved question group was detected."
      );
    }

    const occurrenceSnapshot =
      await getDocs(

        collection(

          groupDocument.ref,

          "occurrences"
        )
      );

    checkAccount(userId);

    if (

      occurrenceSnapshot.size !==
        group.occurrenceCount

    ) {

      throw new Error(
        "A saved question group contains incomplete occurrences."
      );
    }

    const storedOccurrences =
      occurrenceSnapshot.docs

        .map(

          (document) =>
            document.data() as

              QuestionOccurrence & {

                sortOrder: number;
              }
        )

        .sort(

          (first, second) =>
            first.sortOrder -
            second.sortOrder
        );

    const occurrences =
      storedOccurrences.map(

        (storedOccurrence) => {

          const {

            sortOrder,

            ...occurrence

          } = storedOccurrence;

          if (

            !Number.isInteger(sortOrder) ||

            occurrence.subjectId !== subjectId ||

            !occurrence.id ||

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

    groups.push({

      ...group,

      occurrences,
    });
  }

  const priorities = {

    high: 3,

    medium: 2,

    low: 1,
  };

  groups.sort(

    (first, second) =>

      Number(first.requiresReview) -
      Number(second.requiresReview) ||

      priorities[second.priority] -
      priorities[first.priority] ||

      second.uniquePaperCount -
      first.uniquePaperCount ||

      second.occurrenceCount -
      first.occurrenceCount ||

      (second.averageMarks ?? 0) -
      (first.averageMarks ?? 0)
  );

  checkAccount(userId);

  return {

    id:
      storedSummary.id,

    subjectId:
      storedSummary.subjectId,

    subjectName:
      storedSummary.subjectName,

    statistics:
      storedSummary.statistics,

    moduleStatistics:
      storedSummary.moduleStatistics,

    sources:
      storedSummary.sources,

    warnings:
      storedSummary.warnings,

    analyzedAt:
      storedSummary.analyzedAt,

    algorithmVersion:
      storedSummary.algorithmVersion,

    groups,
  };
}

// ========================================
// MAIN ANALYZE AND SAVE CONTROLLER
// ========================================

export async function analyzeAndSaveRepeatedQuestions(

  subjectId: string,

  options: PersistenceOptions

): Promise<RepeatedQuestionAnalysisResult> {

  const userId =
    requireUserId();

  if (

    !subjectId.trim() ||

    subjectId.includes("/")

  ) {

    throw new Error(
      "A valid subject is required."
    );
  }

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

  let heartbeatError:
    Error | null = null;

  const heartbeat =
    setInterval(

      async () => {

        if (heartbeatRunning) {

          return;
        }

        heartbeatRunning = true;

        try {

          await refreshAnalysisLock(

            userId,

            subjectId,

            lockRunId
          );

        } catch (error) {

          heartbeatError =
            error instanceof Error

              ? error

              : new Error(
                  "Analysis lock refresh failed."
                );

          controller.abort(
            heartbeatError
          );

        } finally {

          heartbeatRunning = false;
        }
      },

      HEARTBEAT_INTERVAL
    );

  try {

    checkAccount(userId);

    checkCancellation(signal);

    // RUN THE COMPLETE ANALYSIS ENGINE

    const result =
      await analyzeRepeatedQuestions(

        subjectId,

        {

          ...options,

          signal,

          onProgress: (progress) => {

            options.onProgress?.({

              ...progress,

              stage:
                progress.stage === "completed"

                  ? "calculating"

                  : progress.stage,

              percentage:
                Math.round(
                  progress.percentage * 0.94
                ),
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    // VALIDATE SOURCE FRESHNESS

    const freshness =
      await checkRepeatedAnalysisFreshness(

        subjectId,

        result.sources
      );

    if (!freshness.isFresh) {

      throw new Error(
        freshness.reasons.join(" ")
      );
    }

    // SAVE THE NEW ANALYSIS RUN

    options.onProgress?.({

      stage: "saving",

      percentage: 95,

      processedQuestions:
        result.statistics.totalQuestions,

      totalQuestions:
        result.statistics.totalQuestions,

      message:
        "Saving repeated question analysis...",
    });

    await saveAnalysisDocuments(

      userId,

      result,

      signal,

      options.onProgress
    );

    checkAccount(userId);

    checkCancellation(signal);

    // CHECK FOR NEW OR CHANGED PAPERS

    const finalFreshness =
      await checkRepeatedAnalysisFreshness(

        subjectId,

        result.sources
      );

    if (!finalFreshness.isFresh) {

      throw new Error(
        finalFreshness.reasons.join(" ")
      );
    }

    // MAKE THE NEW ANALYSIS VISIBLE

    await publishCompletedAnalysis(

      userId,

      result,

      lockRunId,

      signal
    );

    options.onProgress?.({

      stage: "completed",

      percentage: 100,

      processedQuestions:
        result.statistics.totalQuestions,

      totalQuestions:
        result.statistics.totalQuestions,

      message:
        "Repeated question analysis saved successfully.",
    });

    return result;

  } catch (error) {

    const failure =
      heartbeatError ?? error;

    const message =
      failure instanceof Error

        ? failure.message

        : "Repeated question analysis failed.";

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

          "Unable to release analysis lock:",

          releaseError
        );
      }
    }

    throw failure;

  } finally {

    clearInterval(
      heartbeat
    );
  }
}
