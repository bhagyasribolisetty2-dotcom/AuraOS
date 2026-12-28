
import { auth } from "./firebase";

import type {
  SimilarityCandidate,
  SemanticVerification,
  RepeatedAnalysisProgress,
} from "../types/repeatedQuestion";

// ========================================
// CONFIGURATION
// ========================================

const API_BASE_URL =
  (
    import.meta.env.VITE_API_URL ||
    "http://127.0.0.1:5001"
  ).replace(/\/+$/, "");

const MAX_PAIRS_PER_BATCH = 10;

const MAX_PAYLOAD_BYTES = 400_000;

const MAX_QUESTION_LENGTH = 12_000;

const DEFAULT_VERIFICATION_BUDGET = 100;

const MAX_VERIFICATION_BUDGET = 200;

const REQUEST_TIMEOUT = 200_000;

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface SemanticVerificationOptions {
  consentToAI: boolean;

  maxPairs?: number;

  signal?: AbortSignal;

  onProgress?: (
    progress: RepeatedAnalysisProgress
  ) => void;
}

interface VerificationPair {
  firstQuestionId: string;

  secondQuestionId: string;

  firstQuestionText: string;

  secondQuestionText: string;
}

export interface SemanticVerificationResult {
  verifications: SemanticVerification[];

  unverifiedCandidates: SimilarityCandidate[];

  warnings: string[];

  statistics: {
    totalCandidates: number;

    selectedCandidates: number;

    verifiedPairs: number;

    confirmedRepeatedPairs: number;

    semanticPairs: number;

    numericalPatternPairs: number;

    differentPairs: number;

    pairsRequiringReview: number;

    unverifiedPairs: number;

    apiRequests: number;
  };

  algorithmVersion: string;
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {
  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error(
      "Please sign in before verifying questions."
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
      "Question verification cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// QUESTION PAIR IDENTIFIER
// ========================================

function createPairKey(
  firstQuestionId: string,
  secondQuestionId: string
): string {
  return JSON.stringify([
    firstQuestionId,
    secondQuestionId,
  ].sort());
}

// ========================================
// VALIDATE VERIFICATION BUDGET
// ========================================

function validateBudget(
  maxPairs: number
): number {
  if (
    !Number.isInteger(maxPairs) ||
    maxPairs < 0 ||
    maxPairs > MAX_VERIFICATION_BUDGET
  ) {
    throw new Error(
      `Verification budget must be between ` +
      `0 and ${MAX_VERIFICATION_BUDGET}.`
    );
  }

  return maxPairs;
}

// ========================================
// PREPARE UNIQUE CANDIDATES
// ========================================

function prepareCandidates(
  candidates: SimilarityCandidate[]
): SimilarityCandidate[] {
  const uniqueCandidates =
    new Map<string, SimilarityCandidate>();

  for (const candidate of candidates) {
    const first = candidate.firstQuestion;

    const second = candidate.secondQuestion;

    if (
      first.id === second.id ||
      first.subjectId !== second.subjectId ||
      candidate.similarity.exactMatch
    ) {
      continue;
    }

    if (
      !first.questionText.trim() ||
      !second.questionText.trim()
    ) {
      continue;
    }

    const key = createPairKey(
      first.id,
      second.id
    );

    const existing =
      uniqueCandidates.get(key);

    if (
      !existing ||
      candidate.similarity.combinedScore >
        existing.similarity.combinedScore
    ) {
      uniqueCandidates.set(
        key,
        candidate
      );
    }
  }

  return [...uniqueCandidates.values()]
    .sort((first, second) => {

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
    });
}

// ========================================
// CONVERT CANDIDATE INTO API PAIR
// ========================================

function createVerificationPair(
  candidate: SimilarityCandidate
): VerificationPair {
  const first =
    candidate.firstQuestion;

  const second =
    candidate.secondQuestion;

  if (
    first.questionText.length >
      MAX_QUESTION_LENGTH ||

    second.questionText.length >
      MAX_QUESTION_LENGTH
  ) {
    throw new Error(
      "A question exceeds the supported " +
      "semantic verification length."
    );
  }

  return {
    firstQuestionId: first.id,

    secondQuestionId: second.id,

    firstQuestionText:
      first.questionText,

    secondQuestionText:
      second.questionText,
  };
}

// ========================================
// CALCULATE REQUEST SIZE
// ========================================

function getPayloadSize(
  pairs: VerificationPair[]
): number {
  return new TextEncoder().encode(
    JSON.stringify({
      pairs,
      consentToAI: true,
    })
  ).byteLength;
}

// ========================================
// CREATE SAFE REQUEST BATCHES
// ========================================

function createVerificationBatches(
  candidates: SimilarityCandidate[]
): VerificationPair[][] {
  const batches:
    VerificationPair[][] = [];

  let currentBatch:
    VerificationPair[] = [];

  for (const candidate of candidates) {
    const pair =
      createVerificationPair(candidate);

    if (
      getPayloadSize([pair]) >
      MAX_PAYLOAD_BYTES
    ) {
      throw new Error(
        "A question pair exceeds the API request limit."
      );
    }

    const nextBatch = [
      ...currentBatch,
      pair,
    ];

    if (
      currentBatch.length > 0 &&
      (
        nextBatch.length >
          MAX_PAIRS_PER_BATCH ||

        getPayloadSize(nextBatch) >
          MAX_PAYLOAD_BYTES
      )
    ) {
      batches.push(currentBatch);

      currentBatch = [pair];

    } else {
      currentBatch = nextBatch;
    }
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

// ========================================
// VALIDATE BACKEND RESPONSE
// ========================================

function validateVerificationResponse(
  data: unknown,
  pairs: VerificationPair[]
): SemanticVerification[] {
  if (
    !data ||
    typeof data !== "object"
  ) {
    throw new Error(
      "Invalid semantic verification response."
    );
  }

  const response =
    data as Record<string, unknown>;

  if (
    response.success !== true ||

    !Array.isArray(
      response.verifications
    ) ||

    response.verifications.length !==
      pairs.length
  ) {
    throw new Error(
      "The verification service returned incomplete results."
    );
  }

  const expectedPairs = new Set(
    pairs.map((pair) =>
      JSON.stringify([
        pair.firstQuestionId,
        pair.secondQuestionId,
      ])
    )
  );

  const seenPairs = new Set<string>();

  const verifications:
    SemanticVerification[] = [];

  for (
    const rawItem of response.verifications
  ) {
    if (
      !rawItem ||
      typeof rawItem !== "object"
    ) {
      throw new Error(
        "Invalid question verification result."
      );
    }

    const item =
      rawItem as Record<string, unknown>;

    if (
      typeof item.firstQuestionId !== "string" ||

      typeof item.secondQuestionId !== "string" ||

      typeof item.isRepeated !== "boolean" ||

      typeof item.requiresReview !== "boolean" ||

      typeof item.explanation !== "string"
    ) {
      throw new Error(
        "Invalid semantic verification fields."
      );
    }

    const key = JSON.stringify([
      item.firstQuestionId,
      item.secondQuestionId,
    ]);

    if (
      !expectedPairs.has(key) ||
      seenPairs.has(key)
    ) {
      throw new Error(
        "Unexpected or duplicate question pair."
      );
    }

    seenPairs.add(key);

    const confidence =
      item.confidence;

    if (
      confidence !== "high" &&
      confidence !== "medium" &&
      confidence !== "low"
    ) {
      throw new Error(
        "Invalid verification confidence."
      );
    }

    const repetitionType =
      item.repetitionType;

    if (
      repetitionType !== null &&
      repetitionType !== "exact" &&
      repetitionType !== "semantic" &&
      repetitionType !== "numerical-pattern"
    ) {
      throw new Error(
        "Invalid repetition classification."
      );
    }

    if (
      (
        item.isRepeated &&
        repetitionType === null
      ) ||
      (
        !item.isRepeated &&
        repetitionType !== null
      )
    ) {
      throw new Error(
        "Contradictory verification result."
      );
    }

    const requiresReview =
      item.requiresReview ||
      confidence !== "high";

    const isRepeated =
      item.isRepeated &&
      !requiresReview;

    verifications.push({
      firstQuestionId:
        item.firstQuestionId,

      secondQuestionId:
        item.secondQuestionId,

      isRepeated,

      repetitionType:
        isRepeated
          ? repetitionType === "exact"
            ? "semantic"
            : repetitionType
          : null,

      confidence,

      explanation:
        item.explanation
          .trim()
          .slice(0, 1000),

      requiresReview,
    });
  }

  return verifications;
}

// ========================================
// SEND ONE BATCH TO BACKEND
// ========================================

async function verifyBatch(
  pairs: VerificationPair[],
  userId: string,
  signal?: AbortSignal
): Promise<SemanticVerification[]> {
  checkAccount(userId);

  checkCancellation(signal);

  const user =
    auth.currentUser;

  if (!user || user.uid !== userId) {
    throw new Error(
      "Authentication required."
    );
  }

  const token =
    await user.getIdToken();

  checkAccount(userId);

  checkCancellation(signal);

  const timeoutSignal =
    AbortSignal.timeout(
      REQUEST_TIMEOUT
    );

  const requestSignal =
    signal
      ? AbortSignal.any([
          signal,
          timeoutSignal,
        ])
      : timeoutSignal;

  let response: Response;

  try {
    response = await fetch(
      `${API_BASE_URL}/api/papers/repeated/verify`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body: JSON.stringify({
          pairs,
          consentToAI: true,
        }),

        signal: requestSignal,
      }
    );

  } catch (error) {
    checkCancellation(signal);

    if (timeoutSignal.aborted) {
      throw new Error(
        "Semantic verification timed out."
      );
    }

    throw error;
  }

  checkAccount(userId);

  checkCancellation(signal);

  let data: unknown;

  try {
    data = await response.json();

  } catch {
    checkCancellation(signal);

    if (timeoutSignal.aborted) {
      throw new Error(
        "Semantic verification timed out."
      );
    }

    throw new Error(
      `Invalid server response (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    const errorData =
      data as {
        error?: unknown;
      } | null;

    throw new Error(
      typeof errorData?.error === "string"

        ? errorData.error

        : `Question verification failed ` +
          `(HTTP ${response.status}).`
    );
  }

  checkAccount(userId);

  checkCancellation(signal);

  return validateVerificationResponse(
    data,
    pairs
  );
}

// ========================================
// PREVENT DUPLICATE LOCAL REQUESTS
// ========================================

const activeVerifications =
  new Set<string>();

// ========================================
// MAIN SEMANTIC VERIFICATION CONTROLLER
// ========================================

export async function verifySimilarityCandidates(
  candidates: SimilarityCandidate[],

  options: SemanticVerificationOptions

): Promise<SemanticVerificationResult> {
  const userId =
    requireUserId();

  const {
    signal,

    onProgress,

    maxPairs =
      DEFAULT_VERIFICATION_BUDGET,
  } = options;

  const budget =
    validateBudget(maxPairs);

  checkCancellation(signal);

  if (activeVerifications.has(userId)) {
    throw new Error(
      "Semantic verification is already running."
    );
  }

  activeVerifications.add(userId);

  try {
    // PREPARE AND PRIORITIZE CANDIDATES

    const uniqueCandidates =
      prepareCandidates(
        candidates
      );

    const eligibleCandidates =
      uniqueCandidates.filter(
        (candidate) =>
          candidate.firstQuestion.questionText.length
            <= MAX_QUESTION_LENGTH &&

          candidate.secondQuestion.questionText.length
            <= MAX_QUESTION_LENGTH
      );

    const selectedCandidates =
      eligibleCandidates.slice(
        0,
        budget
      );

    const selectedKeys = new Set(
      selectedCandidates.map(
        (candidate) =>
          createPairKey(
            candidate.firstQuestion.id,
            candidate.secondQuestion.id
          )
      )
    );

    const unverifiedCandidates =
      uniqueCandidates.filter(
        (candidate) =>
          !selectedKeys.has(
            createPairKey(
              candidate.firstQuestion.id,
              candidate.secondQuestion.id
            )
          )
      );

    // REQUIRE EXPLICIT CONSENT

    if (
      selectedCandidates.length > 0 &&
      options.consentToAI !== true
    ) {
      throw new Error(
        "Consent is required before sending " +
        "examination questions to Google Gemini."
      );
    }

    const warnings: string[] = [];

    if (
      unverifiedCandidates.length > 0
    ) {
      warnings.push(
        `${unverifiedCandidates.length} candidate pair(s) ` +
        "were not verified because of the selected " +
        "verification budget or question length limits."
      );
    }

    const batches =
      createVerificationBatches(
        selectedCandidates
      );

    const verifications:
      SemanticVerification[] = [];

    let apiRequests = 0;

    // REPORT INITIAL PROGRESS

    onProgress?.({
      stage: "ai-verification",

      percentage: 0,

      processedQuestions: 0,

      totalQuestions:
        selectedCandidates.length,

      message:
        "Preparing semantic verification batches...",
    });

    // PROCESS BATCHES SEQUENTIALLY

    for (
      let index = 0;
      index < batches.length;
      index++
    ) {
      checkAccount(userId);

      checkCancellation(signal);

      const batch =
        batches[index];

      onProgress?.({
        stage: "ai-verification",

        percentage:
          Math.round(
            verifications.length /
            selectedCandidates.length *
            100
          ),

        processedQuestions:
          verifications.length,

        totalQuestions:
          selectedCandidates.length,

        message:
          `Verifying question pairs: ` +
          `batch ${index + 1} ` +
          `of ${batches.length}...`,
      });

      apiRequests++;

      const batchResults =
        await verifyBatch(
          batch,
          userId,
          signal
        );

      checkAccount(userId);

      checkCancellation(signal);

      verifications.push(
        ...batchResults
      );
    }

    // VERIFY RESULT COMPLETENESS

    if (
      verifications.length !==
      selectedCandidates.length
    ) {
      throw new Error(
        "Semantic verification returned incomplete results."
      );
    }

    // CALCULATE STATISTICS

    const confirmedRepeatedPairs =
      verifications.filter(
        (item) =>
          item.isRepeated &&
          !item.requiresReview
      ).length;

    const semanticPairs =
      verifications.filter(
        (item) =>
          item.isRepeated &&
          item.repetitionType === "semantic"
      ).length;

    const numericalPatternPairs =
      verifications.filter(
        (item) =>
          item.isRepeated &&
          item.repetitionType ===
            "numerical-pattern"
      ).length;

    const differentPairs =
      verifications.filter(
        (item) =>
          !item.isRepeated &&
          !item.requiresReview
      ).length;

    const pairsRequiringReview =
      verifications.filter(
        (item) =>
          item.requiresReview
      ).length;

    if (pairsRequiringReview > 0) {
      warnings.push(
        `${pairsRequiringReview} question pair(s) ` +
        "require manual verification."
      );
    }

    checkAccount(userId);

    checkCancellation(signal);

    const result:
      SemanticVerificationResult = {

        verifications,

        unverifiedCandidates,

        warnings,

        statistics: {
          totalCandidates:
            uniqueCandidates.length,

          selectedCandidates:
            selectedCandidates.length,

          verifiedPairs:
            verifications.length,

          confirmedRepeatedPairs,

          semanticPairs,

          numericalPatternPairs,

          differentPairs,

          pairsRequiringReview,

          unverifiedPairs:
            unverifiedCandidates.length,

          apiRequests,
        },

        algorithmVersion:
          "1.0.0",
      };

    onProgress?.({
      stage: "completed",

      percentage: 100,

      processedQuestions:
        verifications.length,

      totalQuestions:
        selectedCandidates.length,

      message:
        "Semantic verification completed successfully.",
    });

    return result;

  } finally {
    activeVerifications.delete(
      userId
    );
  }
}
