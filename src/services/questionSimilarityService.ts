
import type {
  QuestionOccurrence,
  QuestionSimilarity,
  SimilarityCandidate,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const SIMILARITY_ALGORITHM_VERSION =
  "1.0.0";

export const SIMILARITY_CONFIG = {

  candidateThreshold: 0.45,

  strongCandidateThreshold: 0.8,

  maxQuestions: 1000,

  maxCandidates: 5000,

} as const;

// ========================================
// EXACT TEXT NORMALIZATION
// ========================================

export function normalizeQuestionText(
  text: string
): string {

  return text

    .normalize("NFC")

    .replace(/\r\n?/g, "\n")

    .split("\n")

    .map((line) =>
      line.replace(/[ \t]+$/g, "")
    )

    .join("\n")

    .trim();
}

// ========================================
// TOKENIZATION
// ========================================

export function tokenizeQuestion(
  text: string
): string[] {

  const normalized =
    normalizeQuestionText(text)
      .toLowerCase();

  return normalized.match(
    /\p{L}[\p{L}\p{N}_]*|\p{N}+(?:\.\p{N}+)?|[^\s\p{L}\p{N}]/gu
  ) ?? [];
}

// ========================================
// REMOVE COMMON WORDS FOR SIMILARITY
// ========================================

const COMMON_WORDS = new Set([

  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "at",
  "to",
  "for",
  "with",
  "by",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "this",
  "that",
  "these",
  "those",
  "it",

]);

export function getMeaningfulTokens(
  text: string
): string[] {

  return tokenizeQuestion(text).filter(

    (token) =>
      !COMMON_WORDS.has(token)

  );
}

// ========================================
// JACCARD SIMILARITY
// ========================================

export function calculateJaccardSimilarity(

  firstTokens: string[],

  secondTokens: string[]

): number {

  const firstSet =
    new Set(firstTokens);

  const secondSet =
    new Set(secondTokens);

  const union = new Set([

    ...firstSet,

    ...secondSet,
  ]);

  if (union.size === 0) {
    return 0;
  }

  let intersection = 0;

  for (const token of firstSet) {

    if (secondSet.has(token)) {

      intersection++;
    }
  }

  return intersection / union.size;
}

// ========================================
// GENERATE WORD PHRASES
// ========================================

export function createNGrams(

  tokens: string[],

  size = 2

): string[] {

  if (
    !Number.isInteger(size) ||
    size < 1 ||
    tokens.length < size
  ) {

    return [];
  }

  const grams: string[] = [];

  for (

    let index = 0;

    index <= tokens.length - size;

    index++

  ) {

    grams.push(

      JSON.stringify(
        tokens.slice(
          index,
          index + size
        )
      )
    );
  }

  return grams;
}

// ========================================
// PHRASE SIMILARITY
// ========================================

export function calculatePhraseSimilarity(

  firstTokens: string[],

  secondTokens: string[]

): number {

  return calculateJaccardSimilarity(

    createNGrams(firstTokens, 2),

    createNGrams(secondTokens, 2)

  );
}

// ========================================
// NUMERICAL PATTERN NORMALIZATION
// ========================================

const NUMERICAL_TASK_PATTERN =

  /\b(calculate|compute|solve|divide|multiply|evaluate|convert|determine|find|subtract|add)\b/i;

export function normalizeNumericalPattern(

  text: string

): string {

  return normalizeQuestionText(text)

    .toLowerCase()

    .replace(
      /(?<![\p{L}\p{N}_])(?:\d+(?:\.\d+)?)(?![\p{L}\p{N}_])/gu,
      "<number>"
    )

    .replace(/\s+/g, " ")

    .trim();
}

export function hasSameNumericalPattern(

  firstText: string,

  secondText: string

): boolean {

  if (

    !NUMERICAL_TASK_PATTERN.test(firstText) ||

    !NUMERICAL_TASK_PATTERN.test(secondText)

  ) {

    return false;
  }

  if (

    !/\d/.test(firstText) ||

    !/\d/.test(secondText)

  ) {

    return false;
  }

  const firstPattern =
    normalizeNumericalPattern(firstText);

  const secondPattern =
    normalizeNumericalPattern(secondText);

  if (

    normalizeQuestionText(firstText) ===
    normalizeQuestionText(secondText)

  ) {

    return false;
  }

  return (

    firstPattern.includes("<number>") &&

    firstPattern === secondPattern

  );
}

// ========================================
// ROUND SIMILARITY SCORE
// ========================================

function roundScore(
  score: number
): number {

  return Math.round(

    Math.max(
      0,
      Math.min(1, score)
    ) * 10000

  ) / 10000;
}

// ========================================
// COMPARE TWO QUESTIONS
// ========================================

export function compareQuestions(

  first: QuestionOccurrence,

  second: QuestionOccurrence

): QuestionSimilarity {

  const firstText =
    normalizeQuestionText(
      first.questionText
    );

  const secondText =
    normalizeQuestionText(
      second.questionText
    );

  const exactMatch =

    firstText.length > 0 &&

    firstText === secondText;

  if (exactMatch) {

    return {

      firstQuestionId: first.id,

      secondQuestionId: second.id,

      exactMatch: true,

      tokenSimilarity: 1,

      phraseSimilarity: 1,

      combinedScore: 1,

      numericalPatternMatch: false,

      requiresVerification: false,
    };
  }

  const firstTokens =
    getMeaningfulTokens(firstText);

  const secondTokens =
    getMeaningfulTokens(secondText);

  const tokenSimilarity =
    calculateJaccardSimilarity(

      firstTokens,

      secondTokens
    );

  const phraseSimilarity =
    calculatePhraseSimilarity(

      firstTokens,

      secondTokens
    );

  const combinedScore =

    tokenSimilarity * 0.7 +

    phraseSimilarity * 0.3;

  const numericalPatternMatch =
    hasSameNumericalPattern(

      firstText,

      secondText
    );

  return {

    firstQuestionId: first.id,

    secondQuestionId: second.id,

    exactMatch: false,

    tokenSimilarity:
      roundScore(tokenSimilarity),

    phraseSimilarity:
      roundScore(phraseSimilarity),

    combinedScore:
      roundScore(combinedScore),

    numericalPatternMatch,

    requiresVerification: true,
  };
}

// ========================================
// FIND EXACT QUESTION GROUPS
// ========================================

export function findExactQuestionGroups(

  questions: QuestionOccurrence[]

): QuestionOccurrence[][] {

  const groups =
    new Map<string, QuestionOccurrence[]>();

  const seenIds = new Set<string>();

  for (const question of questions) {

    if (seenIds.has(question.id)) {

      throw new Error(
        "Duplicate question occurrence ID."
      );
    }

    seenIds.add(question.id);

    const normalized =
      normalizeQuestionText(
        question.questionText
      );

    if (!normalized) {
      continue;
    }

    const key = JSON.stringify([

      question.subjectId,

      normalized,
    ]);

    const existing = groups.get(key);

    if (existing) {

      existing.push(question);

    } else {

      groups.set(key, [question]);
    }
  }

  return [...groups.values()]

    .filter(
      (group) => group.length >= 2
    )

    .sort(
      (first, second) =>
        second.length - first.length
    );
}

// ========================================
// FIND SIMILARITY CANDIDATES
// ========================================

export function findSimilarityCandidates(
  questions: QuestionOccurrence[],

  threshold: number =
    SIMILARITY_CONFIG.candidateThreshold

): SimilarityCandidate[] {
  if (

    !Number.isFinite(threshold) ||

    threshold < 0 ||

    threshold > 1

  ) {

    throw new Error(
      "Invalid similarity threshold."
    );
  }

  if (

    questions.length >
    SIMILARITY_CONFIG.maxQuestions

  ) {

    throw new Error(

      "Too many questions for one local analysis. " +

      "Please analyse a smaller collection."

    );
  }

  const uniqueIds =
    new Set(
      questions.map(
        (question) => question.id
      )
    );

  if (
    uniqueIds.size !== questions.length
  ) {

    throw new Error(
      "Duplicate question occurrence ID."
    );
  }

  const candidates:
    SimilarityCandidate[] = [];

  for (

    let firstIndex = 0;

    firstIndex < questions.length;

    firstIndex++

  ) {

    for (

      let secondIndex = firstIndex + 1;

      secondIndex < questions.length;

      secondIndex++

    ) {

      const first =
        questions[firstIndex];

      const second =
        questions[secondIndex];

      // ONLY COMPARE THE SAME SUBJECT

      if (
        first.subjectId !== second.subjectId
      ) {

        continue;
      }

      if (

        !first.questionText.trim() ||

        !second.questionText.trim()

      ) {

        continue;
      }

      const similarity =
        compareQuestions(

          first,

          second
        );

      // EXACT MATCHES ARE GROUPED SEPARATELY

      if (similarity.exactMatch) {

        continue;
      }

      if (

        similarity.combinedScore >= threshold ||

        similarity.numericalPatternMatch

      ) {

        candidates.push({

          firstQuestion: first,

          secondQuestion: second,

          similarity,
        });

        if (

          candidates.length >
          SIMILARITY_CONFIG.maxCandidates

        ) {

          throw new Error(

            "Too many similarity candidates. " +

            "Use a smaller question collection " +

            "or increase the similarity threshold."

          );
        }
      }
    }
  }

  // NUMERICAL PATTERNS FIRST,
  // FOLLOWED BY STRONG TEXT MATCHES

  return candidates.sort(

    (first, second) => {

      const patternDifference =

        Number(
          second.similarity.numericalPatternMatch
        ) -

        Number(
          first.similarity.numericalPatternMatch
        );

      if (patternDifference !== 0) {

        return patternDifference;
      }

      return (

        second.similarity.combinedScore -

        first.similarity.combinedScore

      );
    }
  );
}
