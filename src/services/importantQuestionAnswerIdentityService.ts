
import type {
  ImportantQuestion,
} from "../types/importantQuestion";

import {
  normalizeQuestionText,
} from "./questionSimilarityService";

// ========================================
// IMPORTANT QUESTION ANSWER IDENTITY
// ========================================

export interface ImportantQuestionAnswerIdentity {
  stableAnswerKey: string;
  subjectId: string;
  questionText: string;
  normalizedQuestionText: string;
  sourceOccurrenceIds: string[];
  marks: number | null;
}

// ========================================
// VALIDATE ANSWER MARKS
// ========================================

export function isValidAnswerMarks(
  marks: number | null
): boolean {
  return (
    marks === null ||
    (
      typeof marks === "number" &&
      Number.isFinite(marks) &&
      marks > 0 &&
      marks <= 100
    )
  );
}

// ========================================
// GENERATE STABLE ANSWER KEY
// ========================================

export async function generateStableAnswerKey(
  subjectId: string,
  questionText: string,
  marks: number | null
): Promise<string> {

  const normalizedText =
    normalizeQuestionText(questionText);

  if (!subjectId.trim()) {
    throw new Error(
      "Subject ID is required."
    );
  }

  if (!normalizedText) {
    throw new Error(
      "Question text is required."
    );
  }

  if (!isValidAnswerMarks(marks)) {
    throw new Error(
      "Invalid answer marks."
    );
  }

  const identity = JSON.stringify([
    "important-question-answer-v1",
    subjectId,
    normalizedText,
    marks,
  ]);

  const encodedIdentity =
    new TextEncoder().encode(identity);

  const hashBuffer =
    await crypto.subtle.digest(
      "SHA-256",
      encodedIdentity
    );

  const hashArray =
    Array.from(new Uint8Array(hashBuffer));

  const hashHex = hashArray
    .map((byte) =>
      byte.toString(16).padStart(2, "0")
    )
    .join("");

  return `iqa_${hashHex}`;
}

// ========================================
// GET AVAILABLE ANSWER MARKS
// ========================================

export function getAvailableAnswerMarks(
  question: ImportantQuestion
): Array<number | null> {

  const knownMarks = new Set<number>();

  for (const occurrence of question.occurrences) {

    const marks = occurrence.marks;

    if (
      marks !== null &&
      isValidAnswerMarks(marks)
    ) {
      knownMarks.add(marks);
    }
  }

  const sortedMarks =
    Array.from(knownMarks).sort(
      (first, second) => first - second
    );

  if (sortedMarks.length === 0) {
    return [null];
  }

  return sortedMarks;
}

// ========================================
// CREATE COMPLETE ANSWER IDENTITY
// ========================================

export async function createImportantQuestionAnswerIdentity(
  question: ImportantQuestion,
  marks: number | null
): Promise<ImportantQuestionAnswerIdentity> {

  const normalizedQuestionText =
    normalizeQuestionText(
      question.questionText
    );

  const stableAnswerKey =
    await generateStableAnswerKey(
      question.subjectId,
      question.questionText,
      marks
    );

  const sourceOccurrenceIds =
    Array.from(
      new Set(
        question.occurrences
          .filter(
            (occurrence) =>
              normalizeQuestionText(
                occurrence.questionText
              ) === normalizedQuestionText
          )
          .map(
            (occurrence) => occurrence.id
          )
      )
    ).sort();

  return {
    stableAnswerKey,
    subjectId: question.subjectId,
    questionText: question.questionText,
    normalizedQuestionText,
    sourceOccurrenceIds,
    marks,
  };
}
