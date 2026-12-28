
import {
  collection,
  doc,
  getDocs,
  runTransaction,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type {
  ImportantQuestion,
  ImportantQuestionPreparation,
  ImportantQuestionPreparationStatistics,
  QuestionPreparationStatus,
} from "../types/importantQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const PREPARATION_VERSION =
  "1.0.0";

const COLLECTION_NAME =
  "importantQuestionAnalyses";

const PREPARATION_COLLECTION =
  "preparation";

const MAX_NOTES_LENGTH = 10000;

const MAX_REVISION_COUNT = 100000;

const REVISION_INTERVALS = [
  1,
  3,
  7,
  14,
  30,
];

const VALID_STATUSES:
  QuestionPreparationStatus[] = [

    "not-started",

    "learning",

    "revision-required",

    "completed",
  ];

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface PreparationUpdate {

  status?: QuestionPreparationStatus;

  bookmarked?: boolean;

  personalNotes?: string;
}

export interface PreparationDashboardResult {

  preparation:
    ImportantQuestionPreparation[];

  statistics:
    ImportantQuestionPreparationStatistics;

  dueQuestions:
    ImportantQuestion[];

  bookmarkedQuestions:
    ImportantQuestion[];

  pendingHighPriorityQuestions:
    ImportantQuestion[];

  orphanedPreparationCount: number;
}

type PreparationAction =
  | {
      type: "update";
      changes: PreparationUpdate;
    }
  | {
      type: "complete-revision";
    }
  | {
      type: "reset";
    };

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId =
    auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in to manage your preparation."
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
      "Your account changed during preparation."
    );
  }
}

// ========================================
// IDENTIFIER VALIDATION
// ========================================

function validateIdentifier(

  value: string,

  label: string

): void {

  if (

    typeof value !== "string" ||

    !value.trim() ||

    value.includes("/") ||

    value === "." ||

    value === ".."

  ) {

    throw new Error(
      `Invalid ${label} identifier.`
    );
  }
}

// ========================================
// FIRESTORE REFERENCES
// ========================================

function getSubjectAnalysisReference(

  userId: string,

  subjectId: string

) {

  validateIdentifier(
    subjectId,
    "subject"
  );

  return doc(

    db,

    "users",

    userId,

    COLLECTION_NAME,

    subjectId
  );
}

function getPreparationReference(

  userId: string,

  subjectId: string,

  importantQuestionId: string

) {

  validateIdentifier(

    importantQuestionId,

    "important question"
  );

  return doc(

    getSubjectAnalysisReference(

      userId,

      subjectId
    ),

    PREPARATION_COLLECTION,

    importantQuestionId
  );
}

// ========================================
// DEFAULT PREPARATION RECORD
// ========================================

export function createDefaultPreparation(

  subjectId: string,

  importantQuestionId: string

): ImportantQuestionPreparation {

  validateIdentifier(

    subjectId,

    "subject"
  );

  validateIdentifier(

    importantQuestionId,

    "important question"
  );

  return {

    importantQuestionId,

    subjectId,

    status: "not-started",

    bookmarked: false,

    revisionCount: 0,

    lastStudiedAt: null,

    nextRevisionAt: null,

    completedAt: null,

    personalNotes: "",

    updatedAt:
      new Date().toISOString(),
  };
}

// ========================================
// DATE VALIDATION
// ========================================

function isValidDate(
  value: unknown
): value is string {

  return (

    typeof value === "string" &&

    Number.isFinite(
      Date.parse(value)
    )
  );
}

// ========================================
// VALIDATE PREPARATION RECORD
// ========================================

function validatePreparationRecord(

  record: ImportantQuestionPreparation,

  subjectId: string,

  questionId: string

): void {

  if (

    record.subjectId !== subjectId ||

    record.importantQuestionId !== questionId ||

    !VALID_STATUSES.includes(
      record.status
    ) ||

    typeof record.bookmarked !== "boolean" ||

    !Number.isInteger(
      record.revisionCount
    ) ||

    record.revisionCount < 0 ||

    record.revisionCount >
      MAX_REVISION_COUNT ||

    typeof record.personalNotes !== "string" ||

    record.personalNotes.length >
      MAX_NOTES_LENGTH ||

    !isValidDate(record.updatedAt)

  ) {

    throw new Error(
      "An invalid preparation record was detected."
    );
  }

  const optionalDates = [

    record.lastStudiedAt,

    record.nextRevisionAt,

    record.completedAt,
  ];

  for (const value of optionalDates) {

    if (

      value !== null &&

      !isValidDate(value)

    ) {

      throw new Error(
        "A preparation record contains an invalid date."
      );
    }
  }
}

// ========================================
// VALIDATE PREPARATION CHANGES
// ========================================

function validatePreparationUpdate(

  changes: PreparationUpdate

): void {

  if (

    changes.status !== undefined &&

    !VALID_STATUSES.includes(
      changes.status
    )

  ) {

    throw new Error(
      "Invalid preparation status."
    );
  }

  if (

    changes.bookmarked !== undefined &&

    typeof changes.bookmarked !== "boolean"

  ) {

    throw new Error(
      "Invalid bookmark value."
    );
  }

  if (
    changes.personalNotes !== undefined
  ) {

    if (

      typeof changes.personalNotes !== "string" ||

      changes.personalNotes.length >
        MAX_NOTES_LENGTH

    ) {

      throw new Error(

        `Personal notes cannot exceed ` +

        `${MAX_NOTES_LENGTH} characters.`
      );
    }
  }
}

// ========================================
// REVISION INTERVAL
// ========================================

export function getRevisionInterval(

  revisionCount: number

): number {

  if (

    !Number.isInteger(revisionCount) ||

    revisionCount < 0

  ) {

    throw new Error(
      "Invalid revision count."
    );
  }

  const index =

    Math.min(

      revisionCount,

      REVISION_INTERVALS.length - 1
    );

  return REVISION_INTERVALS[index];
}

// ========================================
// CALCULATE NEXT REVISION DATE
// ========================================

export function calculateNextRevisionDate(

  revisionCount: number,

  fromDate: Date = new Date()

): string {

  if (
    !Number.isFinite(
      fromDate.getTime()
    )
  ) {

    throw new Error(
      "Invalid revision starting date."
    );
  }

  const intervalDays =
    getRevisionInterval(
      revisionCount
    );

  const nextDate =
    new Date(
      fromDate.getTime()
    );

  nextDate.setUTCDate(

    nextDate.getUTCDate() +

    intervalDays
  );

  return nextDate.toISOString();
}

// ========================================
// CHECK REVISION DUE STATUS
// ========================================

export function isRevisionDue(

  preparation: ImportantQuestionPreparation,

  referenceDate: Date = new Date()

): boolean {

  if (
    !Number.isFinite(
      referenceDate.getTime()
    )
  ) {

    throw new Error(
      "Invalid reference date."
    );
  }

  if (
    preparation.status === "revision-required"
  ) {

    return true;
  }

  if (

    preparation.status !== "completed" ||

    !preparation.nextRevisionAt

  ) {

    return false;
  }

  const revisionTime =
    Date.parse(
      preparation.nextRevisionAt
    );

  return (

    Number.isFinite(revisionTime) &&

    revisionTime <=
      referenceDate.getTime()
  );
}

// ========================================
// EFFECTIVE PREPARATION STATUS
// ========================================

export function getEffectivePreparationStatus(

  preparation: ImportantQuestionPreparation,

  referenceDate: Date = new Date()

): QuestionPreparationStatus {

  if (

    isRevisionDue(

      preparation,

      referenceDate
    )

  ) {

    return "revision-required";
  }

  return preparation.status;
}

// ========================================
// APPLY STATUS CHANGES
// ========================================

function applyStatusChange(

  current: ImportantQuestionPreparation,

  status: QuestionPreparationStatus,

  now: Date

): ImportantQuestionPreparation {

  if (current.status === status) {

    return {
      ...current,
    };
  }

  const updated = {

    ...current,

    status,
  };

  const timestamp =
    now.toISOString();

  switch (status) {

    case "not-started": {

      updated.revisionCount = 0;

      updated.lastStudiedAt = null;

      updated.nextRevisionAt = null;

      updated.completedAt = null;

      break;
    }

    case "learning": {

      updated.lastStudiedAt =
        timestamp;

      updated.completedAt = null;

      updated.nextRevisionAt = null;

      break;
    }

    case "revision-required": {

      updated.nextRevisionAt =
        timestamp;

      break;
    }

    case "completed": {

      updated.lastStudiedAt =
        timestamp;

      updated.completedAt =
        timestamp;

      updated.nextRevisionAt =
        calculateNextRevisionDate(

          updated.revisionCount,

          now
        );

      break;
    }
  }

  return updated;
}

// ========================================
// APPLY PREPARATION UPDATE
// ========================================

function applyPreparationUpdate(

  current: ImportantQuestionPreparation,

  changes: PreparationUpdate,

  now: Date

): ImportantQuestionPreparation {

  validatePreparationUpdate(
    changes
  );

  let updated = {
    ...current,
  };

  if (changes.status !== undefined) {

    updated =
      applyStatusChange(

        updated,

        changes.status,

        now
      );
  }

  if (
    changes.bookmarked !== undefined
  ) {

    updated.bookmarked =
      changes.bookmarked;
  }

  if (
    changes.personalNotes !== undefined
  ) {

    updated.personalNotes =
      changes.personalNotes;
  }

  updated.updatedAt =
    now.toISOString();

  return updated;
}

// ========================================
// COMPLETE QUESTION REVISION
// ========================================

function applyRevisionCompletion(

  current: ImportantQuestionPreparation,

  now: Date

): ImportantQuestionPreparation {

  if (

    !current.completedAt ||

    (

      current.status !== "completed" &&

      current.status !== "revision-required"

    )

  ) {

    throw new Error(

      "Complete the initial learning process " +

      "before recording a revision."
    );
  }

  if (

    current.revisionCount >=
      MAX_REVISION_COUNT

  ) {

    throw new Error(
      "The revision count limit has been reached."
    );
  }

  const revisionCount =

    current.revisionCount + 1;

  return {

    ...current,

    status: "completed",

    revisionCount,

    lastStudiedAt:
      now.toISOString(),

    completedAt:
      now.toISOString(),

    nextRevisionAt:
      calculateNextRevisionDate(

        revisionCount,

        now
      ),

    updatedAt:
      now.toISOString(),
  };
}

// ========================================
// TRANSACTIONAL PREPARATION UPDATE
// ========================================

async function executePreparationAction(

  subjectId: string,

  importantQuestionId: string,

  action: PreparationAction

): Promise<ImportantQuestionPreparation> {

  const userId =
    requireUserId();

  const metadataReference =
    getSubjectAnalysisReference(

      userId,

      subjectId
    );

  const preparationReference =
    getPreparationReference(

      userId,

      subjectId,

      importantQuestionId
    );

  return runTransaction(

    db,

    async (transaction) => {

      checkAccount(userId);

      // ==================================
      // VALIDATE LATEST ANALYSIS
      // ==================================

      const metadataSnapshot =
        await transaction.get(
          metadataReference
        );

      if (!metadataSnapshot.exists()) {

        throw new Error(

          "Generate an important question " +

          "analysis before recording preparation."
        );
      }

      const metadata =
        metadataSnapshot.data();

      const latestAnalysisId =
        metadata.latestAnalysisId;

      if (

        metadata.subjectId !== subjectId ||

        typeof latestAnalysisId !== "string" ||

        !latestAnalysisId

      ) {

        throw new Error(
          "No completed analysis is available."
        );
      }

      validateIdentifier(

        latestAnalysisId,

        "analysis"
      );

      const runReference =
        doc(

          metadataReference,

          "runs",

          latestAnalysisId
        );

      const runSnapshot =
        await transaction.get(
          runReference
        );

      if (

        !runSnapshot.exists() ||

        runSnapshot.data().status !==
          "completed" ||

        runSnapshot.data().subjectId !==
          subjectId

      ) {

        throw new Error(
          "The current important question analysis is invalid."
        );
      }

      // ==================================
      // VALIDATE QUESTION MEMBERSHIP
      // ==================================

      const questionReference =
        doc(

          runReference,

          "questions",

          importantQuestionId
        );

      const questionSnapshot =
        await transaction.get(
          questionReference
        );

      if (

        !questionSnapshot.exists() ||

        questionSnapshot.data().id !==
          importantQuestionId ||

        questionSnapshot.data().subjectId !==
          subjectId

      ) {

        throw new Error(

          "This question is no longer part of " +

          "the current important question analysis."
        );
      }

      // ==================================
      // LOAD PREVIOUS PREPARATION
      // ==================================

      const preparationSnapshot =
        await transaction.get(
          preparationReference
        );

      checkAccount(userId);

      const current =

        preparationSnapshot.exists()

          ? preparationSnapshot.data() as
              ImportantQuestionPreparation

          : createDefaultPreparation(

              subjectId,

              importantQuestionId
            );

      validatePreparationRecord(

        current,

        subjectId,

        importantQuestionId
      );

      const now = new Date();

      let updated:
        ImportantQuestionPreparation;

      // ==================================
      // APPLY REQUESTED ACTION
      // ==================================

      switch (action.type) {

        case "update": {

          updated =
            applyPreparationUpdate(

              current,

              action.changes,

              now
            );

          break;
        }

        case "complete-revision": {

          updated =
            applyRevisionCompletion(

              current,

              now
            );

          break;
        }

        case "reset": {

          // Reset study progress while
          // preserving notes and bookmarks.

          updated = {

            ...createDefaultPreparation(

              subjectId,

              importantQuestionId
            ),

            bookmarked:
              current.bookmarked,

            personalNotes:
              current.personalNotes,
          };

          break;
        }
      }

      validatePreparationRecord(

        updated,

        subjectId,

        importantQuestionId
      );

      checkAccount(userId);

      transaction.set(

        preparationReference,

        updated
      );

      return updated;
    }
  );
}

// ========================================
// UPDATE QUESTION PREPARATION
// ========================================

export async function updateQuestionPreparation(

  subjectId: string,

  importantQuestionId: string,

  changes: PreparationUpdate

): Promise<ImportantQuestionPreparation> {

  validatePreparationUpdate(
    changes
  );

  return executePreparationAction(

    subjectId,

    importantQuestionId,

    {

      type: "update",

      changes,
    }
  );
}

// ========================================
// SET PREPARATION STATUS
// ========================================

export async function setQuestionPreparationStatus(

  subjectId: string,

  importantQuestionId: string,

  status: QuestionPreparationStatus

): Promise<ImportantQuestionPreparation> {

  return updateQuestionPreparation(

    subjectId,

    importantQuestionId,

    { status }
  );
}

// ========================================
// UPDATE QUESTION BOOKMARK
// ========================================

export async function setQuestionBookmark(

  subjectId: string,

  importantQuestionId: string,

  bookmarked: boolean

): Promise<ImportantQuestionPreparation> {

  return updateQuestionPreparation(

    subjectId,

    importantQuestionId,

    { bookmarked }
  );
}

// ========================================
// SAVE PERSONAL NOTES
// ========================================

export async function saveQuestionPersonalNotes(

  subjectId: string,

  importantQuestionId: string,

  personalNotes: string

): Promise<ImportantQuestionPreparation> {

  return updateQuestionPreparation(

    subjectId,

    importantQuestionId,

    { personalNotes }
  );
}

// ========================================
// RECORD COMPLETED REVISION
// ========================================

export async function completeQuestionRevision(

  subjectId: string,

  importantQuestionId: string

): Promise<ImportantQuestionPreparation> {

  return executePreparationAction(

    subjectId,

    importantQuestionId,

    {
      type: "complete-revision",
    }
  );
}

// ========================================
// RESET STUDY PROGRESS
// ========================================

export async function resetQuestionPreparation(

  subjectId: string,

  importantQuestionId: string

): Promise<ImportantQuestionPreparation> {

  return executePreparationAction(

    subjectId,

    importantQuestionId,

    {
      type: "reset",
    }
  );
}

// ========================================
// LOAD SAVED PREPARATION RECORDS
// ========================================

export async function getSubjectPreparation(

  subjectId: string

): Promise<ImportantQuestionPreparation[]> {

  const userId =
    requireUserId();

  const reference =
    collection(

      getSubjectAnalysisReference(

        userId,

        subjectId
      ),

      PREPARATION_COLLECTION
    );

  const snapshot =
    await getDocs(reference);

  checkAccount(userId);

  return snapshot.docs.map(

    (document) => {

      const preparation =
        document.data() as
          ImportantQuestionPreparation;

      validatePreparationRecord(

        preparation,

        subjectId,

        document.id
      );

      return preparation;
    }
  );
}

// ========================================
// VALIDATE CURRENT QUESTION LIST
// ========================================

function validateQuestionList(

  subjectId: string,

  questions: ImportantQuestion[]

): void {

  const ids =
    new Set<string>();

  for (const question of questions) {

    if (

      !question.id ||

      question.subjectId !== subjectId ||

      ids.has(question.id)

    ) {

      throw new Error(
        "Invalid or duplicate important question."
      );
    }

    ids.add(question.id);
  }
}

// ========================================
// MERGE SAVED AND DEFAULT PREPARATION
// ========================================

export function mergeQuestionPreparation(

  subjectId: string,

  questions: ImportantQuestion[],

  savedPreparation: ImportantQuestionPreparation[]

): ImportantQuestionPreparation[] {

  validateQuestionList(

    subjectId,

    questions
  );

  const preparationMap =
    new Map<
      string,
      ImportantQuestionPreparation
    >();

  for (const record of savedPreparation) {

    validatePreparationRecord(

      record,

      subjectId,

      record.importantQuestionId
    );

    if (

      preparationMap.has(
        record.importantQuestionId
      )

    ) {

      throw new Error(
        "Duplicate preparation record detected."
      );
    }

    preparationMap.set(

      record.importantQuestionId,

      record
    );
  }

  return questions.map(

    (question) => {

      const existing =
        preparationMap.get(
          question.id
        );

      return existing

        ? { ...existing }

        : createDefaultPreparation(

            subjectId,

            question.id
          );
    }
  );
}

// ========================================
// CHECK HIGH PRIORITY
// ========================================

function isHighPriority(

  question: ImportantQuestion

): boolean {

  return (

    question.priority === "very-high" ||

    question.priority === "high"
  );
}

// ========================================
// CALCULATE PREPARATION STATISTICS
// ========================================

export function calculatePreparationStatistics(

  subjectId: string,

  questions: ImportantQuestion[],

  savedPreparation: ImportantQuestionPreparation[],

  referenceDate: Date = new Date()

): ImportantQuestionPreparationStatistics {

  const preparation =
    mergeQuestionPreparation(

      subjectId,

      questions,

      savedPreparation
    );

  const preparationMap =
    new Map(

      preparation.map(

        (record) => [

          record.importantQuestionId,

          record,
        ]
      )
    );

  let notStartedQuestions = 0;

  let learningQuestions = 0;

  let revisionRequiredQuestions = 0;

  let completedQuestions = 0;

  let bookmarkedQuestions = 0;

  let completedHighPriorityQuestions = 0;

  let pendingHighPriorityQuestions = 0;

  let revisionDueQuestions = 0;

  for (const question of questions) {

    const record =
      preparationMap.get(
        question.id
      );

    if (!record) {

      throw new Error(
        "Preparation information is incomplete."
      );
    }

    const status =
      getEffectivePreparationStatus(

        record,

        referenceDate
      );

    switch (status) {

      case "not-started":

        notStartedQuestions++;

        break;

      case "learning":

        learningQuestions++;

        break;

      case "revision-required":

        revisionRequiredQuestions++;

        break;

      case "completed":

        completedQuestions++;

        break;
    }

    if (record.bookmarked) {

      bookmarkedQuestions++;
    }

    if (

      isRevisionDue(

        record,

        referenceDate
      )

    ) {

      revisionDueQuestions++;
    }

    if (isHighPriority(question)) {

      if (status === "completed") {

        completedHighPriorityQuestions++;

      } else {

        pendingHighPriorityQuestions++;
      }
    }
  }

  const totalQuestions =
    questions.length;

  const completionPercentage =

    totalQuestions > 0

      ? Math.round(

          completedQuestions /
          totalQuestions *
          10000

        ) / 100

      : 0;

  return {

    totalQuestions,

    notStartedQuestions,

    learningQuestions,

    revisionRequiredQuestions,

    completedQuestions,

    bookmarkedQuestions,

    completedHighPriorityQuestions,

    pendingHighPriorityQuestions,

    completionPercentage,

    revisionDueQuestions,
  };
}

// ========================================
// SORT REVISION QUESTIONS
// ========================================

export function getDueRevisionQuestions(

  subjectId: string,

  questions: ImportantQuestion[],

  savedPreparation: ImportantQuestionPreparation[],

  referenceDate: Date = new Date()

): ImportantQuestion[] {

  const preparation =
    mergeQuestionPreparation(

      subjectId,

      questions,

      savedPreparation
    );

  const preparationMap =
    new Map(

      preparation.map(

        (record) => [

          record.importantQuestionId,

          record,
        ]
      )
    );

  return questions

    .filter((question) => {

      const record =
        preparationMap.get(
          question.id
        );

      return Boolean(

        record &&

        isRevisionDue(

          record,

          referenceDate
        )
      );
    })

    .sort((first, second) => {

      const firstRecord =
        preparationMap.get(first.id);

      const secondRecord =
        preparationMap.get(second.id);

      const firstDue =

        firstRecord?.nextRevisionAt

          ? Date.parse(
              firstRecord.nextRevisionAt
            )

          : referenceDate.getTime();

      const secondDue =

        secondRecord?.nextRevisionAt

          ? Date.parse(
              secondRecord.nextRevisionAt
            )

          : referenceDate.getTime();

      return (

        Number(first.requiresReview) -
        Number(second.requiresReview) ||

        Number(isHighPriority(second)) -
        Number(isHighPriority(first)) ||

        firstDue - secondDue ||

        (second.importanceScore ?? -1) -
        (first.importanceScore ?? -1) ||

        first.id.localeCompare(second.id)
      );
    });
}

// ========================================
// BUILD PREPARATION DASHBOARD
// ========================================

export function buildPreparationDashboard(

  subjectId: string,

  questions: ImportantQuestion[],

  savedPreparation: ImportantQuestionPreparation[],

  referenceDate: Date = new Date()

): PreparationDashboardResult {

  const preparation =
    mergeQuestionPreparation(

      subjectId,

      questions,

      savedPreparation
    );

  const preparationMap =
    new Map(

      preparation.map(

        (record) => [

          record.importantQuestionId,

          record,
        ]
      )
    );

  const statistics =
    calculatePreparationStatistics(

      subjectId,

      questions,

      preparation,

      referenceDate
    );

  const dueQuestions =
    getDueRevisionQuestions(

      subjectId,

      questions,

      preparation,

      referenceDate
    );

  const bookmarkedQuestions =
    questions.filter(

      (question) =>

        preparationMap.get(
          question.id
        )?.bookmarked === true
    );

  const pendingHighPriorityQuestions =
    questions.filter(

      (question) => {

        const record =
          preparationMap.get(
            question.id
          );

        return (

          isHighPriority(question) &&

          record !== undefined &&

          getEffectivePreparationStatus(

            record,

            referenceDate

          ) !== "completed"
        );
      }
    );

  const currentQuestionIds =
    new Set(

      questions.map(
        (question) => question.id
      )
    );

  const orphanedPreparationCount =
    savedPreparation.filter(

      (record) =>

        !currentQuestionIds.has(
          record.importantQuestionId
        )
    ).length;

  return {

    preparation,

    statistics,

    dueQuestions,

    bookmarkedQuestions,

    pendingHighPriorityQuestions,

    orphanedPreparationCount,
  };
}

// ========================================
// LOAD COMPLETE PREPARATION DASHBOARD
// ========================================

export async function loadPreparationDashboard(

  subjectId: string,

  questions: ImportantQuestion[]

): Promise<PreparationDashboardResult> {

  const userId =
    requireUserId();

  const savedPreparation =
    await getSubjectPreparation(
      subjectId
    );

  checkAccount(userId);

  return buildPreparationDashboard(

    subjectId,

    questions,

    savedPreparation
  );
}
