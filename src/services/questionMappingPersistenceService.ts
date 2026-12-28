
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  mapQuestionPaper,
  normalizeSyllabus,
  calculateMappingAnalytics,
  areSyllabusesEqual,
} from "./questionMappingService";

import type {
  QuestionMapping,
  MappingConfidence,
  MappingSyllabus,
  MappingStatistics,
  QuestionMappingProgress,
  QuestionMappingResult,
} from "./questionMappingService";

import {
  getExtractedQuestions,
} from "./questionPaperPersistenceService";

import type {
  QuestionPaper,
  ExtractedQuestion,
  ModuleMarksDistribution,
} from "../types/questionPaper";

import type {
  Subject,
} from "../types/subject";

// ========================================
// CONFIGURATION
// ========================================

const LOCK_DURATION = 10 * 60 * 1000;

const MAX_QUESTIONS = 400;

const MAX_SUMMARY_BYTES = 700_000;

// ========================================
// TYPES
// ========================================

export type MappingStatus =
  | "pending"
  | "mapping"
  | "completed"
  | "failed";

interface MappingLock {

  runId: string;

  expiresAt: number;
}

interface StoredPaper extends QuestionPaper {

  mappingStatus?: MappingStatus;

  mappingLock?: MappingLock | null;

  mappingError?: string | null;

  mappingRunId?: string;

  extractionRunId?: string;

  mappedAt?: string | null;
}

export interface MappedQuestion
  extends ExtractedQuestion {

  mappingConfidence?: MappingConfidence;

  mappingExplanation?: string;

  requiresReview?: boolean;

  mappingSource?: "ai" | "manual";

  mappingRunId?: string;

  mappedAt?: string;
}

export interface SavedMappingSummary {

  paperId: string;

  subjectId: string;

  syllabus: MappingSyllabus;

  statistics: MappingStatistics;

  moduleDistribution:
    ModuleMarksDistribution[];

  warnings: string[];

  mappedAt: string;

  runId: string;

  extractionRunId: string;
}

interface MappingPersistenceOptions {

  consentToAI: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionMappingProgress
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

function checkAccount(userId: string) {

  if (auth.currentUser?.uid !== userId) {

    throw new Error(
      "Your account has changed."
    );
  }
}

function checkCancellation(
  signal?: AbortSignal
) {

  if (signal?.aborted) {

    throw new DOMException(
      "Syllabus mapping cancelled.",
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

function mappingReference(
  userId: string,
  paperId: string
) {

  return doc(
    paperReference(userId, paperId),
    "analysis",
    "mapping"
  );
}

function questionReference(
  userId: string,
  paperId: string,
  questionId: string
) {

  return doc(
    paperReference(userId, paperId),
    "questions",
    questionId
  );
}

// ========================================
// ACQUIRE MAPPING SESSION
// ========================================

async function acquireMappingLock(

  userId: string,

  paperId: string,

  runId: string

): Promise<string> {

  const reference =
    paperReference(userId, paperId);

  return runTransaction(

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

        throw new Error("Access denied.");
      }

      if (
        paper.analysisStatus !== "completed" ||
        !paper.extractionRunId
      ) {

        throw new Error(
          "Complete question extraction first."
        );
      }

      if (
        paper.mappingStatus === "completed"
      ) {

        throw new Error(
          "This paper already has saved syllabus mappings."
        );
      }

      if (
        paper.mappingLock &&
        paper.mappingLock.expiresAt > Date.now()
      ) {

        throw new Error(
          "Another mapping session is already active."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        mappingStatus: "mapping",

        mappingError: null,

        mappingLock: {

          runId,

          expiresAt:
            Date.now() + LOCK_DURATION,
        },

        serverUpdatedAt:
          serverTimestamp(),
      });

      return paper.extractionRunId;
    }
  );
}

// ========================================
// RENEW MAPPING LOCK
// ========================================

async function renewMappingLock(

  userId: string,

  paperId: string,

  runId: string

) {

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
        paper.mappingStatus !== "mapping" ||
        paper.mappingLock?.runId !== runId ||
        paper.mappingLock.expiresAt <= Date.now()
      ) {

        throw new Error(
          "The mapping session has expired."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        mappingLock: {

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
// MARK MAPPING FAILED
// ========================================

async function markMappingFailed(

  userId: string,

  paperId: string,

  runId: string,

  message: string

) {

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
        paper.mappingLock?.runId !== runId
      ) {
        return;
      }

      checkAccount(userId);

      transaction.update(reference, {

        mappingStatus: "failed",

        mappingLock: null,

        mappingError:
          message.slice(0, 1000),

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// VERIFY MAPPING AGAINST SYLLABUS
// ========================================

function normalizeMapping(

  mapping: QuestionMapping,

  syllabus: MappingSyllabus

): QuestionMapping {

  const module = syllabus.modules.find(

    (item) =>
      item.id === mapping.moduleId
  );

  const topic = module?.topics.find(

    (item) =>
      item.id === mapping.topicId
  );

  if (
    mapping.moduleId !== null &&
    !module
  ) {

    throw new Error(
      "The mapped module no longer exists."
    );
  }

  if (
    mapping.topicId !== null &&
    !topic
  ) {

    throw new Error(
      "The mapped topic no longer exists."
    );
  }

  return {

    ...mapping,

    moduleId: module?.id ?? null,

    moduleName: module?.name ?? null,

    topicId: topic?.id ?? null,

    topicName: topic?.name ?? null,
  };
}

// ========================================
// SAVE MAPPING RESULTS ATOMICALLY
// ========================================

async function saveMappingResult(

  userId: string,

  runId: string,

  extractionRunId: string,

  result: QuestionMappingResult,

  originalQuestions: ExtractedQuestion[]

): Promise<SavedMappingSummary> {

  checkAccount(userId);

  if (
    result.mappings.length === 0 ||
    result.mappings.length > MAX_QUESTIONS
  ) {

    throw new Error(
      "Invalid mapping result size."
    );
  }

  const reference =
    paperReference(userId, result.paperId);

  const summaryReference =
    mappingReference(
      userId,
      result.paperId
    );

  const subjectReference = doc(

    db,

    "users",

    userId,

    "subjects",

    result.subjectId
  );

  const originalQuestionsById =
    new Map(

      originalQuestions.map(

        (question) => [
          question.id,
          question,
        ]
      )
    );

  const normalizedMappings =
    result.mappings.map(

      (mapping) =>
        normalizeMapping(
          mapping,
          result.syllabus
        )
    );

  const mappingById = new Map(

    normalizedMappings.map(

      (mapping) => [
        mapping.questionId,
        mapping,
      ]
    )
  );

  if (
    originalQuestions.length !==
      normalizedMappings.length ||

    mappingById.size !==
      originalQuestions.length ||

    originalQuestions.some(

      (question) =>
        !mappingById.has(question.id)
    )
  ) {

    throw new Error(
      "Mapping results are incomplete."
    );
  }

  const questionReferences =
    normalizedMappings.map(

      (mapping) =>

        questionReference(

          userId,

          result.paperId,

          mapping.questionId
        )
    );

  return runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      // ALL READS MUST OCCUR BEFORE WRITES

      const paperSnapshot =
        await transaction.get(reference);

      const subjectSnapshot =
        await transaction.get(subjectReference);

      if (
        !paperSnapshot.exists() ||
        !subjectSnapshot.exists()
      ) {

        throw new Error(
          "The question paper or subject was deleted."
        );
      }

      const paper =
        paperSnapshot.data() as StoredPaper;

      if (

        paper.userId !== userId ||

        paper.subjectId !== result.subjectId ||

        paper.analysisStatus !== "completed" ||

        paper.extractionRunId !== extractionRunId ||

        paper.questionCount !==
          normalizedMappings.length ||

        paper.mappingStatus !== "mapping" ||

        paper.mappingLock?.runId !== runId ||

        paper.mappingLock.expiresAt <= Date.now()

      ) {

        throw new Error(
          "The mapping session or question paper changed."
        );
      }

      const currentSubject = {

        ...subjectSnapshot.data(),

        id: subjectSnapshot.id,

      } as Subject;

      const currentSyllabus =
        normalizeSyllabus(currentSubject);

      if (
  !areSyllabusesEqual(
    currentSyllabus,
    result.syllabus
  )
) {

        throw new Error(
          "The academic syllabus changed. " +
          "Please run mapping again."
        );
      }

      const questionSnapshots =
        await Promise.all(

          questionReferences.map(

            (questionRef) =>
              transaction.get(questionRef)
          )
        );

      const currentQuestions:
        ExtractedQuestion[] = [];

      for (const snapshot of questionSnapshots) {

        if (!snapshot.exists()) {

          throw new Error(
            "An extracted question was deleted."
          );
        }

        const question = {

          ...snapshot.data(),

          id: snapshot.id,

        } as ExtractedQuestion & {

          runId: string;
        };

        const original =
          originalQuestionsById.get(question.id);

        if (

          !original ||

          question.runId !== extractionRunId ||

          question.paperId !== result.paperId ||

          question.questionText !==
            original.questionText ||

          question.marks !== original.marks

        ) {

          throw new Error(
            "An extracted question changed during mapping."
          );
        }

        currentQuestions.push(question);
      }

      const analytics =
        calculateMappingAnalytics(

          currentQuestions,

          normalizedMappings,

          currentSyllabus
        );

      const summary: SavedMappingSummary = {

        paperId: result.paperId,

        subjectId: result.subjectId,

        syllabus: currentSyllabus,

        statistics: analytics.statistics,

        moduleDistribution:
          analytics.moduleDistribution,

        warnings:
          result.warnings.slice(0, 100),

        mappedAt: result.mappedAt,

        runId,

        extractionRunId,
      };

      const summaryBytes =
        new TextEncoder().encode(

          JSON.stringify(summary)

        ).byteLength;

      if (summaryBytes > MAX_SUMMARY_BYTES) {

        throw new Error(
          "The mapping summary is too large."
        );
      }

      checkAccount(userId);

      // UPDATE QUESTION MAPPING FIELDS ONLY

      normalizedMappings.forEach(

        (mapping, index) => {

          transaction.update(

            questionReferences[index],

            {

              moduleId: mapping.moduleId,

              moduleName: mapping.moduleName,

              topicId: mapping.topicId,

              topicName: mapping.topicName,

              mappingConfidence:
                mapping.confidence,

              mappingExplanation:
                mapping.explanation,

              requiresReview:
                mapping.requiresReview,

              mappingSource: "ai",

              mappingRunId: runId,

              mappedAt: result.mappedAt,
            }
          );
        }
      );

      // SAVE MAPPING SUMMARY

      transaction.set(

        summaryReference,

        {

          ...summary,

          serverUpdatedAt:
            serverTimestamp(),
        }
      );

      // COMPLETE MAPPING SESSION

      transaction.update(reference, {

        mappingStatus: "completed",

        mappingLock: null,

        mappingError: null,

        mappingRunId: runId,

        mappedAt: result.mappedAt,

        mappingCoverage:
          analytics.statistics.mappingCoverage,

        syllabusCoverage:
          analytics.statistics.syllabusCoverage,

        updatedAt:
          new Date().toISOString(),

        serverUpdatedAt:
          serverTimestamp(),
      });

      return summary;
    }
  );
}

// ========================================
// LOAD SAVED MAPPING SUMMARY
// ========================================

export async function getSavedMappingSummary(

  paperId: string

): Promise<SavedMappingSummary | null> {

  const userId = requireUserId();

  const [paperSnapshot, summarySnapshot] =
    await Promise.all([

      getDoc(
        paperReference(userId, paperId)
      ),

      getDoc(
        mappingReference(userId, paperId)
      ),
    ]);

  checkAccount(userId);

  if (
    !paperSnapshot.exists() ||
    !summarySnapshot.exists()
  ) {

    return null;
  }

  const paper =
    paperSnapshot.data() as StoredPaper;

  const summary =
    summarySnapshot.data() as SavedMappingSummary;

  if (

    paper.mappingStatus !== "completed" ||

    paper.mappingRunId !== summary.runId ||

    paper.extractionRunId !==
      summary.extractionRunId

  ) {

    return null;
  }

  return summary;
}

// ========================================
// LOAD SAVED MAPPED QUESTIONS
// ========================================

export async function getMappedQuestions(

  paperId: string

): Promise<MappedQuestion[]> {

  const userId = requireUserId();

  const summary =
    await getSavedMappingSummary(paperId);

  checkAccount(userId);

  if (!summary) {
    return [];
  }

  const questions =
    await getExtractedQuestions(paperId);

  checkAccount(userId);

  const mappedQuestions =
    (questions as MappedQuestion[]).filter(

      (question) =>

        question.mappingRunId === summary.runId
    );

  if (

    mappedQuestions.length !==

    summary.statistics.totalQuestions

  ) {

    throw new Error(
      "Saved mapping results are incomplete."
    );
  }

  return mappedQuestions;
}

// ========================================
// MAIN MAPPING PERSISTENCE CONTROLLER
// ========================================

export async function mapAndSaveQuestionPaper(

  paperId: string,

  options: MappingPersistenceOptions

): Promise<SavedMappingSummary> {

  if (options.consentToAI !== true) {

    throw new Error(
      "Consent is required for AI syllabus mapping."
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

  const extractionRunId =
    await acquireMappingLock(

      userId,

      paperId,

      runId
    );

  let heartbeatRunning = false;

  let heartbeatError: Error | null = null;

  const heartbeat = window.setInterval(

    () => {

      if (
        heartbeatRunning ||
        signal.aborted
      ) {

        return;
      }

      heartbeatRunning = true;

      void renewMappingLock(

        userId,

        paperId,

        runId
      )

        .catch((error) => {

          heartbeatError =

            error instanceof Error

              ? error

              : new Error(
                  "Unable to renew mapping session."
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

    const originalQuestions =
      await getExtractedQuestions(paperId);

    checkAccount(userId);

    checkCancellation(signal);

    const result = await mapQuestionPaper(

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

                ? "Preparing syllabus mappings for storage..."

                : progress.message,
          });
        },
      }
    );

    checkAccount(userId);

    checkCancellation(signal);

    await renewMappingLock(

      userId,

      paperId,

      runId
    );

    options.onProgress?.({

      stage: "validating",

      percentage: 97,

      currentBatch: 0,

      totalBatches: 0,

      processedQuestions:
        result.mappings.length,

      totalQuestions:
        result.mappings.length,

      message:
        "Saving syllabus mappings to Firestore...",
    });

    checkCancellation(signal);

    window.clearInterval(heartbeat);

    const summary =
      await saveMappingResult(

        userId,

        runId,

        extractionRunId,

        result,

        originalQuestions
      );

    options.onProgress?.({

      stage: "completed",

      percentage: 100,

      currentBatch: 0,

      totalBatches: 0,

      processedQuestions:
        summary.statistics.totalQuestions,

      totalQuestions:
        summary.statistics.totalQuestions,

      message:
        "Syllabus mapping saved successfully.",
    });

    return summary;

  } catch (error) {

    const finalError =
      heartbeatError ?? error;

    const message =

      finalError instanceof Error

        ? finalError.message

        : "Syllabus mapping failed.";

    if (
      auth.currentUser?.uid === userId
    ) {

      try {

        await markMappingFailed(

          userId,

          paperId,

          runId,

          message
        );

      } catch (saveError) {

        console.error(

          "Unable to update mapping status:",

          saveError
        );
      }
    }

    throw finalError;

  } finally {

    window.clearInterval(heartbeat);
  }
}

// ========================================
// MANUAL MAPPING CORRECTION
// ========================================

export interface ManualMappingInput {
  moduleId: string | null;
  topicId: string | null;
}

export async function correctQuestionMapping(

  paperId: string,

  questionId: string,

  input: ManualMappingInput

): Promise<SavedMappingSummary> {

  const userId = requireUserId();

  const savedSummary =
    await getSavedMappingSummary(paperId);

  const savedQuestions =
    await getMappedQuestions(paperId);

  checkAccount(userId);

  if (!savedSummary) {
    throw new Error(
      "Complete syllabus mapping first."
    );
  }

  if (
    savedQuestions.length === 0 ||
    savedQuestions.length > MAX_QUESTIONS
  ) {
    throw new Error(
      "Invalid saved question collection."
    );
  }

  if (
    !savedQuestions.some(
      (question) => question.id === questionId
    )
  ) {
    throw new Error(
      "The selected question could not be found."
    );
  }

  const reference =
    paperReference(userId, paperId);

  const summaryReference =
    mappingReference(userId, paperId);

  const subjectReference = doc(
    db,
    "users",
    userId,
    "subjects",
    savedSummary.subjectId
  );

  const questionReferences =
    savedQuestions.map((question) =>
      questionReference(
        userId,
        paperId,
        question.id
      )
    );

  return runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      // READ CURRENT DATABASE STATE

      const paperSnapshot =
        await transaction.get(reference);

      const summarySnapshot =
        await transaction.get(summaryReference);

      const subjectSnapshot =
        await transaction.get(subjectReference);

      if (
        !paperSnapshot.exists() ||
        !summarySnapshot.exists() ||
        !subjectSnapshot.exists()
      ) {
        throw new Error(
          "Question paper, mapping or syllabus no longer exists."
        );
      }

      const paper =
        paperSnapshot.data() as StoredPaper;

      const currentSummary =
        summarySnapshot.data() as SavedMappingSummary;
        if (
  paper.remappingLock &&
  paper.remappingLock.expiresAt > Date.now()
) {
  throw new Error(
    "Mapping corrections are temporarily unavailable " +
    "while syllabus remapping is running."
  );
}

      if (
        paper.userId !== userId ||
        paper.analysisStatus !== "completed" ||
        paper.mappingStatus !== "completed" ||
        paper.mappingRunId !== currentSummary.runId ||
        currentSummary.runId !== savedSummary.runId ||
        paper.extractionRunId !==
          currentSummary.extractionRunId ||
        paper.subjectId !== currentSummary.subjectId ||
        paper.questionCount !== savedQuestions.length ||
        currentSummary.statistics.totalQuestions !==
          savedQuestions.length
      ) {
        throw new Error(
          "The mapping results have changed. Refresh and try again."
        );
      }

      // VERIFY THE CURRENT SYLLABUS

      const subject = {
        ...subjectSnapshot.data(),
        id: subjectSnapshot.id,
      } as Subject;

      const syllabus =
        normalizeSyllabus(subject);

      if (
  !areSyllabusesEqual(
    syllabus,
    currentSummary.syllabus
  )
) {
        throw new Error(
          "The syllabus has changed. " +
          "Remapping is required before making corrections."
        );
      }

      // VALIDATE SELECTED MODULE AND TOPIC

      const selectedModule =
        syllabus.modules.find(
          (module) =>
            module.id === input.moduleId
        );

      if (
        input.moduleId !== null &&
        !selectedModule
      ) {
        throw new Error(
          "Please select a valid syllabus module."
        );
      }

      const selectedTopic =
        selectedModule?.topics.find(
          (topic) =>
            topic.id === input.topicId
        );

      if (
        input.topicId !== null &&
        !selectedTopic
      ) {
        throw new Error(
          "The selected topic does not belong to this module."
        );
      }

      // READ EVERY MAPPED QUESTION

      const snapshots = await Promise.all(
        questionReferences.map(
          (questionRef) =>
            transaction.get(questionRef)
        )
      );

      const currentQuestions:
        MappedQuestion[] = [];

      for (const snapshot of snapshots) {

        if (!snapshot.exists()) {
          throw new Error(
            "An extracted question was deleted."
          );
        }

        const question = {
          ...snapshot.data(),
          id: snapshot.id,
        } as MappedQuestion & {
          runId: string;
        };

        if (
          question.paperId !== paperId ||
          question.runId !==
            currentSummary.extractionRunId ||
          question.mappingRunId !==
            currentSummary.runId
        ) {
          throw new Error(
            "The question mapping session has changed."
          );
        }

        currentQuestions.push(question);
      }

      const originalQuestion =
        savedQuestions.find(
          (question) => question.id === questionId
        );

      const currentQuestion =
        currentQuestions.find(
          (question) => question.id === questionId
        );

      if (
        !originalQuestion ||
        !currentQuestion ||
        originalQuestion.moduleId !==
          currentQuestion.moduleId ||
        originalQuestion.topicId !==
          currentQuestion.topicId ||
        originalQuestion.mappedAt !==
          currentQuestion.mappedAt
      ) {
        throw new Error(
          "This question was recently updated. Refresh and try again."
        );
      }

      const now = new Date().toISOString();

      const fullyMapped =
        Boolean(selectedModule && selectedTopic);

      const correction = {

        moduleId:
          selectedModule?.id ?? null,

        moduleName:
          selectedModule?.name ?? null,

        topicId:
          selectedTopic?.id ?? null,

        topicName:
          selectedTopic?.name ?? null,

        mappingConfidence:
          (
            fullyMapped
              ? "high"
              : selectedModule
                ? "medium"
                : "unmapped"
          ) as MappingConfidence,

        mappingExplanation:
          fullyMapped

            ? "Mapping manually verified by the student."

            : selectedModule

              ? "Module manually assigned. Topic requires review."

              : "Question manually classified as unmapped.",

        requiresReview: !fullyMapped,

        mappingSource: "manual" as const,

        mappingRunId: currentSummary.runId,

        mappedAt: now,
      };

      // APPLY CORRECTION TO IN-MEMORY RESULTS

      const updatedQuestions =
        currentQuestions.map(
          (question) =>

            question.id === questionId

              ? {
                  ...question,
                  ...correction,
                }

              : question
        );

      // REBUILD MAPPING ANALYTICS

      const mappings: QuestionMapping[] =
        updatedQuestions.map(
          (question) => ({

            questionId: question.id,

            moduleId: question.moduleId,

            moduleName: question.moduleName,

            topicId: question.topicId,

            topicName: question.topicName,

            confidence:
              question.mappingConfidence ??
              "unmapped",

            explanation:
              question.mappingExplanation ?? "",

            requiresReview:
              question.requiresReview ??
              !question.topicId,
          })
        );

      const analytics =
        calculateMappingAnalytics(
          updatedQuestions,
          mappings,
          syllabus
        );

      const updatedSummary:
        SavedMappingSummary = {

          ...currentSummary,

          statistics: analytics.statistics,

          moduleDistribution:
            analytics.moduleDistribution,
        };

      checkAccount(userId);

      // ALL DATABASE READS ARE COMPLETE

      transaction.update(

        questionReference(
          userId,
          paperId,
          questionId
        ),

        correction
      );

      transaction.update(

        summaryReference,

        {
          statistics:
            updatedSummary.statistics,

          moduleDistribution:
            updatedSummary.moduleDistribution,

          lastCorrectedAt: now,

          serverUpdatedAt:
            serverTimestamp(),
        }
      );

      transaction.update(

        reference,

        {
          mappingCoverage:
            analytics.statistics.mappingCoverage,

          syllabusCoverage:
            analytics.statistics.syllabusCoverage,

          updatedAt: now,

          serverUpdatedAt:
            serverTimestamp(),
        }
      );

      return updatedSummary;
    }
  );
}
