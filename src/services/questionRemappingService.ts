
import {
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type {
  QuestionPaper,
} from "../types/questionPaper";

import type {
  Subject,
} from "../types/subject";

import type {
  SavedMappingSummary,
} from "./questionMappingPersistenceService";

import {
  getQuestionPaper,
} from "./questionPaperService";

import {
  getMappingSyllabus,
  areSyllabusesEqual,
  createBatches,
  mapBatch,
  calculateMappingAnalytics,
  normalizeSyllabus,
} from "./questionMappingService";

import type {
  MappingSyllabus,
  QuestionMapping,
  QuestionMappingProgress,
  QuestionMappingResult,
} from "./questionMappingService";

import {
  getSavedMappingSummary,
  getMappedQuestions,
} from "./questionMappingPersistenceService";

import type {
  MappedQuestion,
} from "./questionMappingPersistenceService";

// ========================================
// TYPES
// ========================================

export interface RemappingOptions {

  consentToAI: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionMappingProgress
  ) => void;
}

export interface RemappingPlan {

  paperId: string;

  previousMappingRunId: string;

  extractionRunId: string;

  originalQuestions: MappedQuestion[];

  previousSyllabus: MappingSyllabus;

  currentSyllabus: MappingSyllabus;

  preservedMappings: QuestionMapping[];

  questionsToRemap: MappedQuestion[];

  invalidatedManualQuestionIds: string[];

  syllabusChanged: boolean;

  statistics: {

    totalQuestions: number;

    preservedQuestions: number;

    questionsToRemap: number;

    invalidatedManualMappings: number;
  };
}

export interface RemappingResult
  extends QuestionMappingResult {

  previousMappingRunId: string;

  extractionRunId: string;

  preservedQuestionIds: string[];

  invalidatedManualQuestionIds: string[];

  originalQuestions: MappedQuestion[];

  remappingStatistics: {

    preservedQuestions: number;

    remappedQuestions: number;

    invalidatedManualMappings: number;

    aiRequests: number;
  };
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before remapping questions."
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

// ========================================
// CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
) {

  if (signal?.aborted) {

    throw new DOMException(

      "Syllabus remapping cancelled.",

      "AbortError"
    );
  }
}

// ========================================
// VERIFY EXISTING MANUAL MAPPING
// ========================================

function preserveManualMapping(

  question: MappedQuestion,

  previousSyllabus: MappingSyllabus,

  currentSyllabus: MappingSyllabus

): QuestionMapping | null {

  // ONLY PRESERVE VERIFIED MANUAL MAPPINGS

  if (

    question.mappingSource !== "manual" ||

    question.requiresReview !== false ||

    !question.moduleId ||

    !question.topicId

  ) {

    return null;
  }

  // FIND ORIGINAL MODULE AND TOPIC

  const previousModule =
    previousSyllabus.modules.find(

      (module) =>
        module.id === question.moduleId
    );

  const previousTopic =
    previousModule?.topics.find(

      (topic) =>
        topic.id === question.topicId
    );

  // FIND CURRENT MODULE AND TOPIC

  const currentModule =
    currentSyllabus.modules.find(

      (module) =>
        module.id === question.moduleId
    );

  const currentTopic =
    currentModule?.topics.find(

      (topic) =>
        topic.id === question.topicId
    );

  // REJECT REMOVED OR INVALID TOPICS

  if (

    !previousModule ||

    !previousTopic ||

    !currentModule ||

    !currentTopic

  ) {

    return null;
  }

  // RENAMED MODULES OR TOPICS
  // REQUIRE ANOTHER REVIEW

  if (

    previousModule.name !==
      currentModule.name ||

    previousTopic.name !==
      currentTopic.name

  ) {

    return null;
  }

  // PRESERVE VERIFIED MANUAL MAPPING

  return {

    questionId: question.id,

    moduleId: currentModule.id,

    moduleName: currentModule.name,

    topicId: currentTopic.id,

    topicName: currentTopic.name,

    confidence: "high",

    explanation:

      question.mappingExplanation ||

      "Previously verified manually by the student.",

    requiresReview: false,
  };
}

// ========================================
// PREPARE REMAPPING PLAN
// ========================================

export async function prepareRemappingPlan(

  paperId: string,

  signal?: AbortSignal

): Promise<RemappingPlan> {

  const userId = requireUserId();

  checkCancellation(signal);

  const [paper, summary] =
    await Promise.all([

      getQuestionPaper(paperId),

      getSavedMappingSummary(paperId),
    ]);

  checkAccount(userId);

  checkCancellation(signal);

  if (paper.userId !== userId) {

    throw new Error("Access denied.");
  }

  if (paper.analysisStatus !== "completed") {

    throw new Error(
      "Complete question extraction first."
    );
  }

  if (

    paper.mappingStatus !== "completed" ||

    !summary

  ) {

    throw new Error(
      "Complete the initial syllabus mapping first."
    );
  }

  if (

    paper.mappingRunId !== summary.runId ||

    paper.extractionRunId !==
      summary.extractionRunId ||

    paper.subjectId !== summary.subjectId

  ) {

    throw new Error(
      "Saved mapping information is inconsistent."
    );
  }

  const [questions, currentSyllabus] =
    await Promise.all([

      getMappedQuestions(paperId),

      getMappingSyllabus(paper.subjectId),
    ]);

  checkAccount(userId);

  checkCancellation(signal);

  if (

    questions.length === 0 ||

    questions.length > 400 ||

    questions.length !== paper.questionCount ||

    questions.length !==
      summary.statistics.totalQuestions ||

    new Set(
      questions.map((question) => question.id)
    ).size !== questions.length ||

    questions.some(

      (question) =>
        question.mappingRunId !== summary.runId
    )

  ) {

    throw new Error(
      "Saved question mappings are incomplete or invalid."
    );
  }

  const preservedMappings:
    QuestionMapping[] = [];

  const questionsToRemap:
    MappedQuestion[] = [];

  const invalidatedManualQuestionIds:
    string[] = [];

  for (const question of questions) {

    const preserved =
      preserveManualMapping(

        question,

        summary.syllabus,

        currentSyllabus
      );

    if (preserved) {

      preservedMappings.push(preserved);

    } else {

      questionsToRemap.push(question);

      if (
        question.mappingSource === "manual"
      ) {

        invalidatedManualQuestionIds.push(
          question.id
        );
      }
    }
  }

  return {

    paperId,

    previousMappingRunId: summary.runId,

    extractionRunId:
      summary.extractionRunId,

    originalQuestions: questions,

    previousSyllabus: summary.syllabus,

    currentSyllabus,

    preservedMappings,

    questionsToRemap,

    invalidatedManualQuestionIds,

    syllabusChanged:

      !areSyllabusesEqual(

        summary.syllabus,

        currentSyllabus
      ),

    statistics: {

      totalQuestions: questions.length,

      preservedQuestions:
        preservedMappings.length,

      questionsToRemap:
        questionsToRemap.length,

      invalidatedManualMappings:
        invalidatedManualQuestionIds.length,
    },
  };
}

// ========================================
// PREVENT DUPLICATE LOCAL SESSIONS
// ========================================

const activeRemappings =
  new Set<string>();

// ========================================
// MAIN REMAPPING ENGINE
// ========================================

export async function remapQuestionPaper(

  paperId: string,

  options: RemappingOptions

): Promise<RemappingResult> {

  const userId = requireUserId();

  const { signal, onProgress } = options;

  const sessionKey =
    `${userId}:${paperId}`;

  checkCancellation(signal);

  if (
    activeRemappings.has(sessionKey)
  ) {

    throw new Error(
      "This question paper is already being remapped."
    );
  }

  activeRemappings.add(sessionKey);

  try {

    // LOAD PREVIOUS MAPPING RESULTS

    onProgress?.({

      stage: "loading",

      percentage: 0,

      currentBatch: 0,

      totalBatches: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Checking existing syllabus mappings...",
    });

    const plan =
      await prepareRemappingPlan(

        paperId,

        signal
      );

    checkAccount(userId);

    checkCancellation(signal);

    // REQUIRE CONSENT IF AI IS NEEDED

    if (

      plan.questionsToRemap.length > 0 &&

      options.consentToAI !== true

    ) {

      throw new Error(
        "Consent is required before sending " +
        "questions and syllabus topics to Gemini."
      );
    }

    // PREPARE QUESTION BATCHES

    const batches = createBatches(

      plan.currentSyllabus,

      plan.questionsToRemap
    );

    const mappings: QuestionMapping[] = [

      ...plan.preservedMappings,
    ];

    const warnings: string[] = [];

    const invalidatedManualIds =
      new Set(

        plan.invalidatedManualQuestionIds
      );

    // ONLY REMAP REQUIRED QUESTIONS

    for (

      let index = 0;

      index < batches.length;

      index++

    ) {

      checkAccount(userId);

      checkCancellation(signal);

      onProgress?.({

        stage: "mapping",

        percentage:

          10 + Math.round(

            (
              index /
              batches.length
            ) * 80
          ),

        currentBatch: index + 1,

        totalBatches: batches.length,

        processedQuestions:
          mappings.length,

        totalQuestions:
          plan.originalQuestions.length,

        message:

          `Remapping batch ${index + 1} ` +

          `of ${batches.length}...`,
      });

      const response = await mapBatch(

        plan.currentSyllabus,

        batches[index],

        userId,

        signal
      );

      checkAccount(userId);

      checkCancellation(signal);

      for (const mapping of response.mappings) {

        if (

          invalidatedManualIds.has(
            mapping.questionId
          )

        ) {

          mappings.push({

            ...mapping,

            requiresReview: true,

            explanation:

              (
                "Previous manual mapping " +

                "requires re-verification. " +

                mapping.explanation
              ).slice(0, 1000),
          });

        } else {

          mappings.push(mapping);
        }
      }

      warnings.push(

        ...response.warnings.map(

          (warning) =>

            `Batch ${index + 1}: ${warning}`
        )
      );
    }

    // ADD REMAPPING WARNINGS

    if (

      plan.invalidatedManualQuestionIds.length > 0

    ) {

      warnings.push(

        `${plan.invalidatedManualQuestionIds.length} ` +

        "previous manual mapping(s) require review."
      );
    }

    onProgress?.({

      stage: "validating",

      percentage: 95,

      currentBatch: batches.length,

      totalBatches: batches.length,

      processedQuestions: mappings.length,

      totalQuestions:
        plan.originalQuestions.length,

      message:
        "Validating updated syllabus mappings...",
    });

    // VERIFY EVERY QUESTION HAS ONE MAPPING

    const mappingById = new Map(

      mappings.map(

        (mapping) => [

          mapping.questionId,

          mapping,
        ]
      )
    );

    if (

      mappings.length !==
        plan.originalQuestions.length ||

      mappingById.size !==
        plan.originalQuestions.length

    ) {

      throw new Error(
        "Remapping returned incomplete results."
      );
    }

    // RESTORE ORIGINAL QUESTION ORDER

    const orderedMappings =
      plan.originalQuestions.map(

        (question) => {

          const mapping =
            mappingById.get(question.id);

          if (!mapping) {

            throw new Error(
              "A question mapping is missing."
            );
          }

          return mapping;
        }
      );

    // RECHECK DATABASE STATE

    const [

      latestPaper,

      latestSummary,

      latestSyllabus,

      latestQuestions,

    ] = await Promise.all([

      getQuestionPaper(paperId),

      getSavedMappingSummary(paperId),

      getMappingSyllabus(
        plan.currentSyllabus.subjectId
      ),

      getMappedQuestions(paperId),
    ]);

    checkAccount(userId);

    checkCancellation(signal);

    if (

      latestPaper.analysisStatus !== "completed" ||

      latestPaper.mappingStatus !== "completed" ||

      latestPaper.subjectId !==
        plan.currentSyllabus.subjectId ||

      latestPaper.mappingRunId !==
        plan.previousMappingRunId ||

      latestPaper.extractionRunId !==
        plan.extractionRunId ||

      !latestSummary ||

      latestSummary.runId !==
        plan.previousMappingRunId

    ) {

      throw new Error(
        "The question paper changed during remapping."
      );
    }

    // VERIFY SYLLABUS HAS NOT CHANGED AGAIN

    if (

      !areSyllabusesEqual(

        latestSyllabus,

        plan.currentSyllabus
      )

    ) {

      throw new Error(
        "The syllabus changed during remapping. " +
        "Please try again."
      );
    }

    // VERIFY QUESTIONS AND MANUAL CORRECTIONS
    // HAVE NOT CHANGED DURING PROCESSING

    const latestQuestionsById =
      new Map(

        latestQuestions.map(

          (question) => [

            question.id,

            question,
          ]
        )
      );

    if (

      latestQuestions.length !==
        plan.originalQuestions.length ||

      latestQuestionsById.size !==
        plan.originalQuestions.length

    ) {

      throw new Error(
        "The saved question collection has changed."
      );
    }

    for (const original of plan.originalQuestions) {

      const latest =
        latestQuestionsById.get(original.id);

      if (

        !latest ||

        latest.questionText !==
          original.questionText ||

        latest.marks !== original.marks ||

        latest.moduleId !==
          original.moduleId ||

        latest.topicId !==
          original.topicId ||

        latest.mappingSource !==
          original.mappingSource ||

        latest.mappingConfidence !==
          original.mappingConfidence ||

        latest.mappingExplanation !==
          original.mappingExplanation ||

        latest.requiresReview !==
          original.requiresReview ||

        latest.mappedAt !==
          original.mappedAt

      ) {

        throw new Error(
          "A question was updated during remapping. " +
          "Refresh and try again."
        );
      }
    }

    // RECALCULATE ACADEMIC ANALYTICS

    const analytics =
      calculateMappingAnalytics(

        plan.originalQuestions,

        orderedMappings,

        plan.currentSyllabus
      );

    checkCancellation(signal);

    const result: RemappingResult = {

      paperId,

      subjectId:
        plan.currentSyllabus.subjectId,

      syllabus: plan.currentSyllabus,

      mappings: orderedMappings,

      statistics: analytics.statistics,

      moduleDistribution:
        analytics.moduleDistribution,

      warnings: [

        ...new Set(warnings),

      ].slice(0, 100),

      mappedAt:
        new Date().toISOString(),

      previousMappingRunId:
        plan.previousMappingRunId,

      extractionRunId:
        plan.extractionRunId,

      originalQuestions:
        plan.originalQuestions,

      preservedQuestionIds:

        plan.preservedMappings.map(

          (mapping) =>
            mapping.questionId
        ),

      invalidatedManualQuestionIds:
        plan.invalidatedManualQuestionIds,

      remappingStatistics: {

        preservedQuestions:
          plan.preservedMappings.length,

        remappedQuestions:
          plan.questionsToRemap.length,

        invalidatedManualMappings:
          plan.invalidatedManualQuestionIds.length,

        aiRequests: batches.length,
      },
    };

    onProgress?.({

      stage: "completed",

      percentage: 100,

      currentBatch: batches.length,

      totalBatches: batches.length,

      processedQuestions:
        orderedMappings.length,

      totalQuestions:
        plan.originalQuestions.length,

      message:

        "Updated mappings are ready for saving.",
    });

    return result;

  } finally {

    activeRemappings.delete(sessionKey);
  }
}

// ========================================
// REMAPPING PERSISTENCE CONFIGURATION
// ========================================

const REMAPPING_LOCK_DURATION =
  10 * 60 * 1000;

const MAX_REMAPPING_QUESTIONS = 400;

const MAX_REMAPPING_SUMMARY_BYTES =
  700_000;

// ========================================
// FIRESTORE REFERENCES
// ========================================

function remappingPaperReference(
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

function remappingSummaryReference(
  userId: string,
  paperId: string
) {
  return doc(
    remappingPaperReference(
      userId,
      paperId
    ),
    "analysis",
    "mapping"
  );
}

function remappingQuestionReference(
  userId: string,
  paperId: string,
  questionId: string
) {
  return doc(
    remappingPaperReference(
      userId,
      paperId
    ),
    "questions",
    questionId
  );
}

// ========================================
// ACQUIRE REMAPPING LOCK
// ========================================

async function acquireRemappingLock(
  userId: string,
  paperId: string,
  runId: string
): Promise<void> {

  const reference =
    remappingPaperReference(
      userId,
      paperId
    );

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
        snapshot.data() as QuestionPaper;

      if (paper.userId !== userId) {
        throw new Error("Access denied.");
      }

      if (
        paper.analysisStatus !== "completed" ||
        paper.mappingStatus !== "completed" ||
        !paper.mappingRunId ||
        !paper.extractionRunId
      ) {
        throw new Error(
          "Complete the initial syllabus mapping first."
        );
      }

      if (
        paper.mappingLock &&
        paper.mappingLock.expiresAt > Date.now()
      ) {
        throw new Error(
          "Another mapping session is active."
        );
      }

      if (
        paper.remappingLock &&
        paper.remappingLock.expiresAt > Date.now()
      ) {
        throw new Error(
          "Another remapping session is already active."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        remappingStatus: "remapping",

        remappingError: null,

        remappingLock: {
          runId,
          expiresAt:
            Date.now() +
            REMAPPING_LOCK_DURATION,
        },

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// RENEW REMAPPING LOCK
// ========================================

async function renewRemappingLock(
  userId: string,
  paperId: string,
  runId: string
): Promise<void> {

  const reference =
    remappingPaperReference(
      userId,
      paperId
    );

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
        snapshot.data() as QuestionPaper;

      if (
        paper.userId !== userId ||
        paper.remappingStatus !== "remapping" ||
        paper.remappingLock?.runId !== runId ||
        paper.remappingLock.expiresAt <= Date.now()
      ) {
        throw new Error(
          "The remapping session has expired."
        );
      }

      checkAccount(userId);

      transaction.update(reference, {

        remappingLock: {
          runId,
          expiresAt:
            Date.now() +
            REMAPPING_LOCK_DURATION,
        },

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// HANDLE FAILURE OR CANCELLATION
// ========================================

async function markRemappingFailed(
  userId: string,
  paperId: string,
  runId: string,
  message: string
): Promise<void> {

  const reference =
    remappingPaperReference(
      userId,
      paperId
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

      const paper =
        snapshot.data() as QuestionPaper;

      if (
        paper.userId !== userId ||
        paper.remappingLock?.runId !== runId
      ) {
        return;
      }

      checkAccount(userId);

      // ONLY UPDATE REMAPPING STATUS.
      // KEEP PREVIOUS MAPPINGS AVAILABLE.

      transaction.update(reference, {

        remappingStatus: "failed",

        remappingLock: null,

        remappingError:
          message.slice(0, 1000),

        serverUpdatedAt:
          serverTimestamp(),
      });
    }
  );
}

// ========================================
// COMPARE ORIGINAL AND CURRENT QUESTIONS
// ========================================

function isQuestionUnchanged(
  original: MappedQuestion,
  current: MappedQuestion
): boolean {

  return (
    original.id === current.id &&
    original.paperId === current.paperId &&
    original.questionText === current.questionText &&
    original.marks === current.marks &&
    original.moduleId === current.moduleId &&
    original.moduleName === current.moduleName &&
    original.topicId === current.topicId &&
    original.topicName === current.topicName &&
    original.mappingSource === current.mappingSource &&
    original.mappingConfidence ===
      current.mappingConfidence &&
    original.mappingExplanation ===
      current.mappingExplanation &&
    original.requiresReview === current.requiresReview &&
    original.mappingRunId === current.mappingRunId &&
    original.mappedAt === current.mappedAt
  );
}

// ========================================
// SAVE REMAPPING RESULTS ATOMICALLY
// ========================================

async function saveRemappingResult(
  userId: string,
  runId: string,
  result: RemappingResult,
  signal?: AbortSignal
): Promise<SavedMappingSummary> {

  checkAccount(userId);
  checkCancellation(signal);

  if (
    result.mappings.length === 0 ||
    result.mappings.length >
      MAX_REMAPPING_QUESTIONS ||
    result.originalQuestions.length !==
      result.mappings.length
  ) {
    throw new Error(
      "Invalid remapping result size."
    );
  }

  const paperRef =
    remappingPaperReference(
      userId,
      result.paperId
    );

  const summaryRef =
    remappingSummaryReference(
      userId,
      result.paperId
    );

  const subjectRef = doc(
    db,
    "users",
    userId,
    "subjects",
    result.subjectId
  );

  const originalById = new Map(
    result.originalQuestions.map(
      (question) => [
        question.id,
        question,
      ]
    )
  );

  const mappingById = new Map(
    result.mappings.map(
      (mapping) => [
        mapping.questionId,
        mapping,
      ]
    )
  );

  if (
    originalById.size !==
      result.originalQuestions.length ||
    mappingById.size !==
      result.mappings.length ||
    result.originalQuestions.some(
      (question) =>
        !mappingById.has(question.id)
    )
  ) {
    throw new Error(
      "Incomplete or duplicate remapping results."
    );
  }

  const preservedIds = new Set(
    result.preservedQuestionIds
  );

  const questionRefs =
    result.originalQuestions.map(
      (question) =>
        remappingQuestionReference(
          userId,
          result.paperId,
          question.id
        )
    );

  return runTransaction(
    db,
    async (transaction) => {

      checkAccount(userId);
      checkCancellation(signal);

      // ==================================
      // READ DATABASE STATE
      // ==================================

      const [
        paperSnapshot,
        summarySnapshot,
        subjectSnapshot,
      ] = await Promise.all([

        transaction.get(paperRef),

        transaction.get(summaryRef),

        transaction.get(subjectRef),
      ]);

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
        paperSnapshot.data() as QuestionPaper;

      const previousSummary =
        summarySnapshot.data() as SavedMappingSummary;

      // ==================================
      // VALIDATE SESSION OWNERSHIP
      // ==================================

      if (
        paper.userId !== userId ||
        paper.subjectId !== result.subjectId ||
        paper.analysisStatus !== "completed" ||
        paper.mappingStatus !== "completed" ||
        paper.mappingRunId !==
          result.previousMappingRunId ||
        previousSummary.runId !==
          result.previousMappingRunId ||
        paper.extractionRunId !==
          result.extractionRunId ||
        previousSummary.extractionRunId !==
          result.extractionRunId ||
        paper.questionCount !==
          result.originalQuestions.length ||
        paper.remappingStatus !== "remapping" ||
        paper.remappingLock?.runId !== runId ||
        paper.remappingLock.expiresAt <= Date.now()
      ) {
        throw new Error(
          "The remapping session or question paper changed."
        );
      }

      // ==================================
      // VERIFY CURRENT SYLLABUS
      // ==================================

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
          "The syllabus changed during remapping. Please try again."
        );
      }

      // ==================================
      // READ ALL QUESTION DOCUMENTS
      // ==================================

      const questionSnapshots =
        await Promise.all(

          questionRefs.map(
            (reference) =>
              transaction.get(reference)
          )
        );

      const currentQuestions:
        MappedQuestion[] = [];

      for (const snapshot of questionSnapshots) {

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

        const original =
          originalById.get(question.id);

        if (
          !original ||
          question.runId !==
            result.extractionRunId ||
          !isQuestionUnchanged(
            original,
            question
          )
        ) {
          throw new Error(
            "A question or manual correction changed during remapping."
          );
        }

        currentQuestions.push(question);
      }

      // ==================================
      // VALIDATE NEW MAPPING RESULTS
      // ==================================

      const validatedMappings:
        QuestionMapping[] = [];

      for (const question of currentQuestions) {

        const mapping =
          mappingById.get(question.id);

        if (!mapping) {
          throw new Error(
            "A question mapping is missing."
          );
        }

        const module =
          currentSyllabus.modules.find(
            (item) =>
              item.id === mapping.moduleId
          );

        const topic =
          module?.topics.find(
            (item) =>
              item.id === mapping.topicId
          );

        if (
          mapping.moduleId !== null &&
          !module
        ) {
          throw new Error(
            "An assigned module no longer exists."
          );
        }

        if (
          mapping.topicId !== null &&
          !topic
        ) {
          throw new Error(
            "An assigned topic no longer exists."
          );
        }

        // REVERIFY PRESERVED MANUAL MAPPINGS

        if (preservedIds.has(question.id)) {

          const preserved =
            preserveManualMapping(
              question,
              previousSummary.syllabus,
              currentSyllabus
            );

          if (
            !preserved ||
            preserved.moduleId !== mapping.moduleId ||
            preserved.topicId !== mapping.topicId
          ) {
            throw new Error(
              "A preserved manual mapping is no longer valid."
            );
          }

          validatedMappings.push(preserved);

        } else {

          validatedMappings.push({

            ...mapping,

            moduleId: module?.id ?? null,

            moduleName: module?.name ?? null,

            topicId: topic?.id ?? null,

            topicName: topic?.name ?? null,
          });
        }
      }

      // ==================================
      // RECALCULATE ANALYTICS
      // ==================================

      const analytics =
        calculateMappingAnalytics(
          currentQuestions,
          validatedMappings,
          currentSyllabus
        );

      const now =
        new Date().toISOString();

      const summary: SavedMappingSummary = {

        paperId: result.paperId,

        subjectId: result.subjectId,

        syllabus: currentSyllabus,

        statistics: analytics.statistics,

        moduleDistribution:
          analytics.moduleDistribution,

        warnings:
          result.warnings.slice(0, 100),

        mappedAt: now,

        runId,

        extractionRunId:
          result.extractionRunId,
      };

      const summaryBytes =
        new TextEncoder().encode(
          JSON.stringify(summary)
        ).byteLength;

      if (
        summaryBytes >
          MAX_REMAPPING_SUMMARY_BYTES
      ) {
        throw new Error(
          "The remapping summary is too large."
        );
      }

      checkAccount(userId);
      checkCancellation(signal);

      // ==================================
      // ALL READS ARE COMPLETE.
      // BEGIN ATOMIC DATABASE WRITES.
      // ==================================

      validatedMappings.forEach(
        (mapping, index) => {

          const question =
            currentQuestions[index];

          const preserved =
            preservedIds.has(
              question.id
            );

          transaction.update(
            questionRefs[index],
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

              mappingSource:
                preserved ? "manual" : "ai",

              mappingRunId: runId,

              mappedAt:
                preserved
                  ? question.mappedAt ?? now
                  : now,
            }
          );
        }
      );

      // UPDATE EXISTING MAPPING SUMMARY

      transaction.set(
        summaryRef,
        {

          ...summary,

          previousMappingRunId:
            result.previousMappingRunId,

          remappingStatistics:
            result.remappingStatistics,

          lastRemappedAt: now,

          serverUpdatedAt:
            serverTimestamp(),
        }
      );

      // UPDATE QUESTION PAPER METADATA

      transaction.update(
        paperRef,
        {

          mappingStatus: "completed",

          mappingRunId: runId,

          mappingError: null,

          mappedAt: now,

          mappingCoverage:
            analytics.statistics.mappingCoverage,

          syllabusCoverage:
            analytics.statistics.syllabusCoverage,

          remappingStatus: "completed",

          remappingLock: null,

          remappingError: null,

          lastRemappedAt: now,

          updatedAt: now,

          serverUpdatedAt:
            serverTimestamp(),
        }
      );

      return summary;
    }
  );
}

// ========================================
// MAIN REMAPPING PERSISTENCE CONTROLLER
// ========================================

export async function remapAndSaveQuestionPaper(
  paperId: string,
  options: RemappingOptions
): Promise<SavedMappingSummary> {

  if (options.consentToAI !== true) {
    throw new Error(
      "Consent is required for syllabus remapping."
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

  // ACQUIRE SHARED FIRESTORE LOCK

  await acquireRemappingLock(
    userId,
    paperId,
    runId
  );

  let heartbeatRunning = false;

  let heartbeatError: Error | null = null;

  // RENEW LOCK EVERY 60 SECONDS

  const heartbeat =
    window.setInterval(
      () => {

        if (
          heartbeatRunning ||
          signal.aborted
        ) {
          return;
        }

        heartbeatRunning = true;

        void renewRemappingLock(
          userId,
          paperId,
          runId
        )
          .catch((error) => {

            heartbeatError =
              error instanceof Error

                ? error

                : new Error(
                    "Unable to renew remapping session."
                  );

            console.error(
  "[Remapping] Lock renewal failed:",
  heartbeatError
);

internalController.abort(heartbeatError);
          })

          .finally(() => {
            heartbeatRunning = false;
          });
      },
      60_000
    );

  try {

    checkAccount(userId);
    checkCancellation(signal);

    // PREPARE UPDATED MAPPINGS

    const result =
      await remapQuestionPaper(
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

                  ? "Preparing updated mappings for storage..."

                  : progress.message,
            });
          },
        }
      );

    checkAccount(userId);
    checkCancellation(signal);

    await renewRemappingLock(
      userId,
      paperId,
      runId
    );

    options.onProgress?.({

      stage: "validating",

      percentage: 97,

      currentBatch:
        result.remappingStatistics.aiRequests,

      totalBatches:
        result.remappingStatistics.aiRequests,

      processedQuestions:
        result.mappings.length,

      totalQuestions:
        result.mappings.length,

      message:
        "Safely saving updated syllabus mappings...",
    });

    checkCancellation(signal);

    window.clearInterval(heartbeat);

    // ATOMICALLY REPLACE PREVIOUS MAPPINGS

    const summary =
      await saveRemappingResult(
        userId,
        runId,
        result,
        signal
      );

    options.onProgress?.({

      stage: "completed",

      percentage: 100,

      currentBatch:
        result.remappingStatistics.aiRequests,

      totalBatches:
        result.remappingStatistics.aiRequests,

      processedQuestions:
        summary.statistics.totalQuestions,

      totalQuestions:
        summary.statistics.totalQuestions,

      message:
        "Updated syllabus mappings saved successfully.",
    });

    return summary;

  } catch (error) {

    const finalError =
      heartbeatError ?? error;

    const message =
      finalError instanceof Error

        ? finalError.message

        : "Syllabus remapping failed.";

    if (
      auth.currentUser?.uid === userId
    ) {

      try {

        await markRemappingFailed(
          userId,
          paperId,
          runId,
          message
        );

      } catch (statusError) {

        console.error(
          "Unable to update remapping status:",
          statusError
        );
      }
    }

    throw finalError;

  } finally {

    window.clearInterval(heartbeat);
  }
}
