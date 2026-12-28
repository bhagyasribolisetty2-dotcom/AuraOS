
import type {
  ImportantQuestion,
  ImportantQuestionAnswer,
} from "../types/importantQuestion";

import {
  createImportantQuestionAnswerIdentity,
  isValidAnswerMarks,
} from "./importantQuestionAnswerIdentityService";

import type {
  ImportantQuestionAnswerIdentity,
} from "./importantQuestionAnswerIdentityService";

import {
  getSavedImportantQuestionAnswer,
} from "./importantQuestionAnswerPersistenceService";

import {
  normalizeQuestionText,
} from "./questionSimilarityService";

// ========================================
// ANSWER RECOVERY RESULT
// ========================================

export interface ImportantQuestionAnswerRecoveryResult {

  identity: ImportantQuestionAnswerIdentity;

  answer: ImportantQuestionAnswer | null;

  recoveredFrom:
    | "stable-key"
    | "not-found";
}

// ========================================
// QUESTION VARIANT
// ========================================

export interface ImportantQuestionAnswerVariant {

  questionText: string;

  normalizedQuestionText: string;

  occurrenceIds: string[];

  availableMarks: Array<number | null>;

  isRepresentative: boolean;
}

// ========================================
// GET EXACT QUESTION VARIANTS
// ========================================

export function getImportantQuestionAnswerVariants(
  question: ImportantQuestion
): ImportantQuestionAnswerVariant[] {

  const variants = new Map<
    string,
    ImportantQuestionAnswerVariant
  >();

  const representativeText =
    normalizeQuestionText(
      question.questionText
    );

  if (representativeText) {

    variants.set(representativeText, {

      questionText:
        question.questionText,

      normalizedQuestionText:
        representativeText,

      occurrenceIds: [],

      availableMarks: [],

      isRepresentative: true,
    });
  }

  for (const occurrence of question.occurrences) {

    const normalizedText =
      normalizeQuestionText(
        occurrence.questionText
      );

    if (!normalizedText) {
      continue;
    }

    let variant =
      variants.get(normalizedText);

    if (!variant) {

      variant = {

        questionText:
          occurrence.questionText,

        normalizedQuestionText:
          normalizedText,

        occurrenceIds: [],

        availableMarks: [],

        isRepresentative:
          normalizedText === representativeText,
      };

      variants.set(
        normalizedText,
        variant
      );
    }

    if (
      !variant.occurrenceIds.includes(
        occurrence.id
      )
    ) {
      variant.occurrenceIds.push(
        occurrence.id
      );
    }

    if (
      isValidAnswerMarks(
        occurrence.marks
      ) &&
      !variant.availableMarks.includes(
        occurrence.marks
      )
    ) {

      variant.availableMarks.push(
        occurrence.marks
      );
    }
  }

  return Array.from(
    variants.values()
  ).map((variant) => ({

    ...variant,

    occurrenceIds:
      [...variant.occurrenceIds].sort(),

    availableMarks:

      variant.availableMarks.length > 0

        ? [...variant.availableMarks].sort(
            (first, second) => {

              if (first === second) {
                return 0;
              }

              if (first === null) {
                return 1;
              }

              if (second === null) {
                return -1;
              }

              return first - second;
            }
          )

        : [null],
  }));
}

// ========================================
// CREATE VARIANT ANSWER IDENTITY
// ========================================

export async function createVariantAnswerIdentity(

  question: ImportantQuestion,

  questionText: string,

  marks: number | null

): Promise<ImportantQuestionAnswerIdentity> {

  const normalizedText =
    normalizeQuestionText(questionText);

  const variants =
    getImportantQuestionAnswerVariants(
      question
    );

  const selectedVariant =
    variants.find(
      (variant) =>
        variant.normalizedQuestionText ===
        normalizedText
    );

  if (!selectedVariant) {

    throw new Error(
      "Selected question variant was not found."
    );
  }

  if (
    !isValidAnswerMarks(marks) ||
    !selectedVariant.availableMarks.includes(
      marks
    )
  ) {

    throw new Error(
      "Selected marks are not available for this question."
    );
  }

  const selectedQuestion: ImportantQuestion = {

    ...question,

    questionText:
      selectedVariant.questionText,

    occurrences:
      question.occurrences.filter(
        (occurrence) =>

          normalizeQuestionText(
            occurrence.questionText
          ) === normalizedText &&

          occurrence.marks === marks
      ),
  };

  return createImportantQuestionAnswerIdentity(
    selectedQuestion,
    marks
  );
}

// ========================================
// RECOVER PREVIOUSLY GENERATED ANSWER
// ========================================

export async function recoverImportantQuestionAnswer(

  userId: string,

  question: ImportantQuestion,

  questionText: string,

  marks: number | null

): Promise<ImportantQuestionAnswerRecoveryResult> {

  const identity =
    await createVariantAnswerIdentity(

      question,

      questionText,

      marks
    );

  const answer =
    await getSavedImportantQuestionAnswer(

      userId,

      identity
    );

  return {

    identity,

    answer,

    recoveredFrom:

      answer

        ? "stable-key"

        : "not-found",
  };
}

