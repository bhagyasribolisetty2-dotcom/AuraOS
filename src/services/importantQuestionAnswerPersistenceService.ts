
import {
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type {
  ImportantQuestionAnswer,
  ImportantQuestionAnswerResponse,
} from "../types/importantQuestion";

import {
  generateStableAnswerKey,
} from "./importantQuestionAnswerIdentityService";

import type {
  ImportantQuestionAnswerIdentity,
} from "./importantQuestionAnswerIdentityService";

// ========================================
// AUTHENTICATION
// ========================================

function checkAccount(userId: string): void {
  if (
    !userId ||
    auth.currentUser?.uid !== userId
  ) {
    throw new Error(
      "Please sign in or check your current account."
    );
  }
}

// ========================================
// FIRESTORE DOCUMENT REFERENCE
// ========================================

function getAnswerReference(
  userId: string,
  subjectId: string,
  stableAnswerKey: string
) {
  checkAccount(userId);

  if (
    !subjectId.trim() ||
    subjectId.includes("/") ||
    subjectId === "." ||
    subjectId === ".."
  ) {
    throw new Error(
      "Invalid subject identifier."
    );
  }

  if (
    !/^iqa_[a-f0-9]{64}$/.test(
      stableAnswerKey
    )
  ) {
    throw new Error(
      "Invalid answer identifier."
    );
  }

  return doc(
    db,
    "users",
    userId,
    "importantQuestionAnalyses",
    subjectId,
    "answers",
    stableAnswerKey
  );
}

// ========================================
// VERIFY ANSWER IDENTITY
// ========================================

async function validateIdentity(
  identity: ImportantQuestionAnswerIdentity
): Promise<void> {

  const expectedKey =
    await generateStableAnswerKey(
      identity.subjectId,
      identity.questionText,
      identity.marks
    );

  if (
    expectedKey !== identity.stableAnswerKey
  ) {
    throw new Error(
      "Answer identity does not match the question."
    );
  }
}

// ========================================
// VALIDATE SAVED ANSWER
// ========================================

function isValidSavedAnswer(
  data: unknown,
  identity: ImportantQuestionAnswerIdentity
): data is ImportantQuestionAnswer {

  if (
    !data ||
    typeof data !== "object"
  ) {
    return false;
  }

  const answer =
    data as Partial<ImportantQuestionAnswer>;

  return (
    answer.stableAnswerKey ===
      identity.stableAnswerKey &&

    answer.subjectId ===
      identity.subjectId &&

    typeof answer.questionText === "string" &&

    answer.normalizedQuestionText ===
      identity.normalizedQuestionText &&

    answer.marks === identity.marks &&

    typeof answer.answer === "string" &&
    answer.answer.trim().length > 0 &&

    Array.isArray(answer.keyPoints) &&
    answer.keyPoints.length > 0 &&
    answer.keyPoints.every(
      (point) =>
        typeof point === "string" &&
        point.trim().length > 0
    ) &&

    Array.isArray(
      answer.sourceOccurrenceIds
    ) &&

    answer.sourceOccurrenceIds.every(
      (id) => typeof id === "string"
    ) &&

    typeof answer.generatedAt === "string" &&
    Number.isFinite(
      Date.parse(answer.generatedAt)
    ) &&

    typeof answer.updatedAt === "string" &&
    Number.isFinite(
      Date.parse(answer.updatedAt)
    )
  );
}

// ========================================
// RETRIEVE SAVED ANSWER
// ========================================

export async function getSavedImportantQuestionAnswer(
  userId: string,
  identity: ImportantQuestionAnswerIdentity
): Promise<ImportantQuestionAnswer | null> {

  checkAccount(userId);

  await validateIdentity(identity);

  const reference = getAnswerReference(
    userId,
    identity.subjectId,
    identity.stableAnswerKey
  );

  const snapshot = await getDoc(reference);

  checkAccount(userId);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (
    !isValidSavedAnswer(data, identity)
  ) {
    throw new Error(
      "The saved answer has an invalid format."
    );
  }

  return data;
}

// ========================================
// SAVE GENERATED ANSWER
// ========================================

export async function saveImportantQuestionAnswer(
  userId: string,
  identity: ImportantQuestionAnswerIdentity,
  response: ImportantQuestionAnswerResponse
): Promise<ImportantQuestionAnswer> {

  checkAccount(userId);

  await validateIdentity(identity);

  if (
    response.success !== true ||
    response.marks !== identity.marks
  ) {
    throw new Error(
      "Generated answer does not match the request."
    );
  }

  const answer: ImportantQuestionAnswer = {
    stableAnswerKey:
      identity.stableAnswerKey,

    subjectId:
      identity.subjectId,

    questionText:
      identity.questionText,

    normalizedQuestionText:
      identity.normalizedQuestionText,

    sourceOccurrenceIds:
      identity.sourceOccurrenceIds,

    marks:
      identity.marks,

    answer:
      response.answer,

    keyPoints:
      response.keyPoints,

    generatedAt:
      response.generatedAt,

    updatedAt:
      new Date().toISOString(),
  };

  if (
    !isValidSavedAnswer(answer, identity)
  ) {
    throw new Error(
      "Cannot save an invalid generated answer."
    );
  }

  const encodedSize = new TextEncoder()
    .encode(JSON.stringify(answer))
    .byteLength;

  if (encodedSize > 500000) {
    throw new Error(
      "Generated answer is too large to save."
    );
  }

  const reference = getAnswerReference(
    userId,
    identity.subjectId,
    identity.stableAnswerKey
  );

  checkAccount(userId);

  await setDoc(reference, answer);

  checkAccount(userId);

  return answer;
}
