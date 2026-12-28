
import { auth } from "./firebase";

import { getSubject } from "./subjectService";

import {
  prepareRepeatedQuestionAnalysis,
} from "./repeatedQuestionService";

import {
  groupRepeatedQuestions,
} from "./repeatedQuestionGroupingService";

import {
  getSavedRepeatedQuestionAnalysis,
  checkRepeatedAnalysisFreshness,
} from "./repeatedQuestionPersistenceService";

import type {
  QuestionOccurrence,
  RepeatedQuestionGroup,
  RepeatedQuestionAnalysisResult,
  RepeatedAnalysisSource,
  RepetitionType,
} from "../types/repeatedQuestion";

import type {
  ImportantQuestionSource,
  ImportantQuestionAnalysisSource,
  ImportantQuestionAnalysisProgress,
} from "../types/importantQuestion";

// ========================================
// CONFIGURATION
// ========================================

export const IMPORTANCE_PREPARATION_VERSION =
  "1.0.0";

const MAX_SOURCE_QUESTIONS = 1000;

// ========================================
// TYPE DEFINITIONS
// ========================================

export interface ImportantQuestionCandidate {

  id: string;

  subjectId: string;

  questionText: string;

  source: ImportantQuestionSource;

  repeatedGroupId: string | null;

  repetitionType: RepetitionType | null;

  occurrences: QuestionOccurrence[];

  occurrenceCount: number;

  uniquePaperCount: number;

  uniqueExaminationCount: number | null;

  examinationYears: number[];

  latestAppearanceYear: number | null;

  averageMarks: number | null;

  highestMarks: number | null;

  lowestMarks: number | null;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  requiresReview: boolean;

  explanation: string;
}

export interface HistoricalQuestionEvidence {

  totalPapers: number;

  totalSourceQuestions: number;

  maximumObservedMarks: number | null;

  earliestYear: number | null;

  latestYear: number | null;

  modulePaperCounts: Record<string, number>;

  topicPaperCounts: Record<string, number>;

  mappedQuestionCount: number;

  topicMappedQuestionCount: number;

  questionsWithoutMarks: number;
}

export interface ImportantQuestionPreparationResult {

  subjectId: string;

  subjectName: string;

  questions: QuestionOccurrence[];

  candidates: ImportantQuestionCandidate[];

  evidence: HistoricalQuestionEvidence;

  source: ImportantQuestionAnalysisSource;

  warnings: string[];

  algorithmVersion: string;

  statistics: {

    totalCandidates: number;

    repeatedCandidates: number;

    individualCandidates: number;

    candidatesRequiringReview: number;
  };
}

export interface ImportantQuestionPreparationOptions {

  useSavedRepeatedAnalysis?: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void;
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before preparing important questions."
    );
  }

  return userId;
}

function checkAccount(
  userId: string
): void {

  if (auth.currentUser?.uid !== userId) {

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
      "Important question preparation cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// NUMBER HELPERS
// ========================================

function isValidMarks(
  marks: unknown
): marks is number {

  return (
    typeof marks === "number" &&
    Number.isFinite(marks) &&
    marks >= 0
  );
}

function isValidYear(
  year: unknown
): year is number {

  return (
    typeof year === "number" &&
    Number.isInteger(year) &&
    year >= 1900 &&
    year <= 9999
  );
}

function roundNumber(
  value: number
): number {

  return Math.round(value * 100) / 100;
}

// ========================================
// STABLE TOPIC LOOKUP KEY
// ========================================

export function createTopicEvidenceKey(
  moduleId: string,
  topicId: string
): string {

  return JSON.stringify([
    moduleId,
    topicId,
  ]);
}

// ========================================
// STABLE CANDIDATE IDENTIFIER
// ========================================

async function createCandidateId(

  subjectId: string,

  occurrences: QuestionOccurrence[]

): Promise<string> {

  const identity = JSON.stringify([

    subjectId,

    occurrences
      .map((occurrence) => [

        occurrence.id,

        occurrence.normalizedText,

      ])
      .sort((first, second) =>
        JSON.stringify(first).localeCompare(
          JSON.stringify(second)
        )
      ),
  ]);

  const bytes =
    new TextEncoder().encode(identity);

  const digest =
    await crypto.subtle.digest(
      "SHA-256",
      bytes
    );

  const hash =
    Array.from(new Uint8Array(digest))
      .map((byte) =>
        byte.toString(16).padStart(2, "0")
      )
      .join("");

  return `iq_${hash}`;
}

// ========================================
// VALIDATE SOURCE QUESTIONS
// ========================================

function validateSourceQuestions(

  subjectId: string,

  questions: QuestionOccurrence[]

): void {

  if (questions.length === 0) {

    throw new Error(
      "No extracted questions are available. " +
      "Please analyse your examination papers first."
    );
  }

  if (
    questions.length > MAX_SOURCE_QUESTIONS
  ) {

    throw new Error(
      "The important question analysis limit has been exceeded."
    );
  }

  const ids = new Set<string>();

  for (const question of questions) {

    if (

      !question.id ||

      !question.paperId ||

      ids.has(question.id)

    ) {

      throw new Error(
        "An invalid or duplicate source question was detected."
      );
    }

    if (
      question.subjectId !== subjectId
    ) {

      throw new Error(
        "Questions from different subjects cannot be analysed together."
      );
    }

    if (

      !question.questionText.trim() ||

      !question.normalizedText.trim()

    ) {

      throw new Error(
        "A source question contains empty text."
      );
    }

    ids.add(question.id);
  }
}

// ========================================
// COMPARE PAPER SOURCE SNAPSHOTS
// ========================================

function areSourcesEqual(

  first: RepeatedAnalysisSource[],

  second: RepeatedAnalysisSource[]

): boolean {

  if (first.length !== second.length) {

    return false;
  }

  const sourceMap =
    new Map(
      first.map((source) => [
        source.paperId,
        source,
      ])
    );

  const secondIds =
    new Set(
      second.map((source) => source.paperId)
    );

  if (

    sourceMap.size !== first.length ||

    secondIds.size !== second.length

  ) {

    return false;
  }

  return second.every((source) => {

    const previous =
      sourceMap.get(source.paperId);

    return (

      previous !== undefined &&

      previous.extractionRunId ===
        source.extractionRunId &&

      previous.mappingRunId ===
        source.mappingRunId &&

      previous.questionCount ===
        source.questionCount &&

      previous.paperUpdatedAt ===
        source.paperUpdatedAt
    );
  });
}

// ========================================
// VALIDATE SAVED REPEATED QUESTION GROUPS
// ========================================

function validateRepeatedGroups(

  subjectId: string,

  questions: QuestionOccurrence[],

  groups: RepeatedQuestionGroup[]

): void {

  const questionMap =
    new Map(
      questions.map((question) => [
        question.id,
        question,
      ])
    );

  const groupedIds = new Set<string>();

  const groupIds = new Set<string>();

  for (const group of groups) {

    if (

      !group.id ||

      groupIds.has(group.id) ||

      group.subjectId !== subjectId ||

      group.occurrences.length < 2 ||

      group.occurrenceCount !==
        group.occurrences.length

    ) {

      throw new Error(
        "An invalid repeated question group was detected."
      );
    }

    groupIds.add(group.id);

    for (const occurrence of group.occurrences) {

      const current =
        questionMap.get(occurrence.id);

      if (

        !current ||

        groupedIds.has(occurrence.id) ||

        current.subjectId !== occurrence.subjectId ||

        current.paperId !== occurrence.paperId ||

        current.questionText !== occurrence.questionText ||

        current.normalizedText !== occurrence.normalizedText ||

        current.marks !== occurrence.marks ||

        current.year !== occurrence.year ||

        current.moduleId !== occurrence.moduleId ||

        current.topicId !== occurrence.topicId ||

        current.extractionRunId !== occurrence.extractionRunId ||

        current.mappingRunId !== occurrence.mappingRunId

      ) {

        throw new Error(
          "A repeated question group contains outdated " +
          "or inconsistent source information."
        );
      }

      groupedIds.add(occurrence.id);
    }

    const uniquePapers =
      new Set(
        group.occurrences.map(
          (occurrence) => occurrence.paperId
        )
      ).size;

    if (
      uniquePapers !== group.uniquePaperCount
    ) {

      throw new Error(
        "A repeated question group contains invalid paper counts."
      );
    }
  }
}

// ========================================
// CALCULATE MARKS
// ========================================

function calculateMarks(
  occurrences: QuestionOccurrence[]
) {

  const marks =
    occurrences
      .map((occurrence) => occurrence.marks)
      .filter(isValidMarks);

  if (marks.length === 0) {

    return {

      averageMarks: null,

      highestMarks: null,

      lowestMarks: null,
    };
  }

  const total =
    marks.reduce(
      (sum, value) => sum + value,
      0
    );

  return {

    averageMarks:
      roundNumber(total / marks.length),

    highestMarks:
      Math.max(...marks),

    lowestMarks:
      Math.min(...marks),
  };
}

// ========================================
// COUNT INDIVIDUAL EXAMINATIONS
// ========================================

function countUniqueExaminations(

  occurrences: QuestionOccurrence[]

): number | null {

  if (
    occurrences.some(
      (occurrence) =>
        !occurrence.examinationSetId
    )
  ) {

    return null;
  }

  return new Set(

    occurrences.map(
      (occurrence) => JSON.stringify([

        occurrence.paperId,

        occurrence.examinationSetId,
      ])
    )

  ).size;
}

// ========================================
// VALIDATE COMMON SYLLABUS MAPPING
// ========================================

function getCommonMapping(

  occurrences: QuestionOccurrence[]

) {

  const first = occurrences[0];

  const sameModule =
    occurrences.every(
      (occurrence) =>

        occurrence.moduleId === first.moduleId &&

        occurrence.moduleName === first.moduleName
    );

  const sameTopic =

    sameModule &&

    occurrences.every(
      (occurrence) =>

        occurrence.topicId === first.topicId &&

        occurrence.topicName === first.topicName
    );

  return {

    moduleId:
      sameModule
        ? first.moduleId
        : null,

    moduleName:
      sameModule
        ? first.moduleName
        : null,

    topicId:
      sameTopic && first.moduleId
        ? first.topicId
        : null,

    topicName:
      sameTopic && first.moduleId
        ? first.topicName
        : null,

    hasConflict:
      !sameModule || !sameTopic,
  };
}

// ========================================
// CHECK VISUAL REFERENCES
// ========================================

function containsVisualReference(
  text: string
): boolean {

  return /\b(diagram|figure|graph|shown below|shown above|given circuit|following table)\b/i
    .test(text);
}

// ========================================
// BUILD A QUESTION CANDIDATE
// ========================================

async function buildCandidate(

  subjectId: string,

  occurrences: QuestionOccurrence[],

  group: RepeatedQuestionGroup | null

): Promise<ImportantQuestionCandidate> {

  if (occurrences.length === 0) {

    throw new Error(
      "Cannot prepare an empty question candidate."
    );
  }

  const representative =
    [...occurrences].sort((first, second) =>

      Number(second.marks !== null) -
      Number(first.marks !== null) ||

      second.year - first.year ||

      second.questionText.length -
      first.questionText.length ||

      first.id.localeCompare(second.id)

    )[0];

  const years =
    [...new Set(

      occurrences
        .map((occurrence) => occurrence.year)
        .filter(isValidYear)

    )].sort((first, second) => first - second);

  const marks =
    calculateMarks(occurrences);

  const mapping =
    getCommonMapping(occurrences);

  const visualReference =
    occurrences.some(
      (occurrence) =>
        containsVisualReference(
          occurrence.questionText
        )
    );

  const requiresReview =

    Boolean(group?.requiresReview) ||

    mapping.hasConflict ||

    visualReference ||

    mapping.moduleId === null;

  const explanations: string[] = [];

  if (group) {

    explanations.push(
      group.explanation
    );

  } else {

    explanations.push(
      "Individual question outside the available repeated groups."
    );
  }

  if (mapping.moduleId === null) {

    explanations.push(
      "A consistent syllabus module is unavailable."
    );
  }

  if (mapping.hasConflict) {

    explanations.push(
      "Syllabus mappings require manual review."
    );
  }

  if (visualReference) {

    explanations.push(
      "Visual examination material may require manual inspection."
    );
  }

  if (marks.averageMarks === null) {

    explanations.push(
      "Question marks are unavailable."
    );
  }

  return {

    id:
      await createCandidateId(
        subjectId,
        occurrences
      ),

    subjectId,

    questionText:
      representative.questionText,

    source:
      group
        ? "repeated"
        : "individual",

    repeatedGroupId:
      group?.id ?? null,

    repetitionType:
      group?.repetitionType ?? null,

    occurrences,

    occurrenceCount:
      occurrences.length,

    uniquePaperCount:
      new Set(
        occurrences.map(
          (occurrence) => occurrence.paperId
        )
      ).size,

    uniqueExaminationCount:
      countUniqueExaminations(occurrences),

    examinationYears:
      years,

    latestAppearanceYear:
      years.length > 0
        ? years[years.length - 1]
        : null,

    ...marks,

    moduleId:
      mapping.moduleId,

    moduleName:
      mapping.moduleName,

    topicId:
      mapping.topicId,

    topicName:
      mapping.topicName,

    requiresReview,

    explanation:
      explanations.join(" "),
  };
}

// ========================================
// BUILD REPEATED AND INDIVIDUAL CANDIDATES
// ========================================

async function buildCandidates(

  subjectId: string,

  questions: QuestionOccurrence[],

  groups: RepeatedQuestionGroup[],

  signal?: AbortSignal,

  onProgress?: (
    progress: ImportantQuestionAnalysisProgress
  ) => void

): Promise<ImportantQuestionCandidate[]> {

  const candidates:
    ImportantQuestionCandidate[] = [];

  const groupedQuestionIds =
    new Set<string>();

  const questionMap =
    new Map(
      questions.map((question) => [
        question.id,
        question,
      ])
    );

  let processedQuestions = 0;

  function reportProgress() {

    onProgress?.({

      stage: "preparing",

      percentage:
        50 +
        Math.round(
          processedQuestions /
          questions.length *
          35
        ),

      processedQuestions,

      totalQuestions:
        questions.length,

      message:
        "Preparing important question candidates...",
    });
  }

  for (const group of groups) {

    checkCancellation(signal);

    const currentOccurrences =
      group.occurrences.map((occurrence) => {

        const current =
          questionMap.get(occurrence.id);

        if (!current) {

          throw new Error(
            "A grouped question is no longer available."
          );
        }

        return current;
      });

    const candidate =
      await buildCandidate(

        subjectId,

        currentOccurrences,

        group
      );

    candidates.push(candidate);

    for (const occurrence of currentOccurrences) {

      groupedQuestionIds.add(
        occurrence.id
      );
    }

    processedQuestions +=
      currentOccurrences.length;

    reportProgress();
  }

  for (const question of questions) {

    checkCancellation(signal);

    if (
      groupedQuestionIds.has(question.id)
    ) {

      continue;
    }

    const candidate =
      await buildCandidate(

        subjectId,

        [question],

        null
      );

    candidates.push(candidate);

    processedQuestions++;

    reportProgress();
  }

  const coveredQuestions =
    candidates.reduce(

      (total, candidate) =>
        total + candidate.occurrenceCount,

      0
    );

  if (coveredQuestions !== questions.length) {

    throw new Error(
      "Question candidate coverage is inconsistent."
    );
  }

  const candidateIds =
    new Set(
      candidates.map((candidate) => candidate.id)
    );

  if (candidateIds.size !== candidates.length) {

    throw new Error(
      "Duplicate importance candidate detected."
    );
  }

  return candidates;
}

// ========================================
// BUILD HISTORICAL EVIDENCE
// ========================================

export function buildHistoricalEvidence(

  questions: QuestionOccurrence[]

): HistoricalQuestionEvidence {

  const paperIds =
    new Set<string>();

  const modulePapers =
    new Map<string, Set<string>>();

  const topicPapers =
    new Map<string, Set<string>>();

  const years: number[] = [];

  const knownMarks: number[] = [];

  let mappedQuestionCount = 0;

  let topicMappedQuestionCount = 0;

  for (const question of questions) {

    paperIds.add(question.paperId);

    if (isValidYear(question.year)) {

      years.push(question.year);
    }

    if (isValidMarks(question.marks)) {

      knownMarks.push(question.marks);
    }

    if (question.moduleId) {

      mappedQuestionCount++;

      const existing =
        modulePapers.get(question.moduleId) ??
        new Set<string>();

      existing.add(question.paperId);

      modulePapers.set(
        question.moduleId,
        existing
      );

      if (question.topicId) {

        topicMappedQuestionCount++;

        const key =
          createTopicEvidenceKey(

            question.moduleId,

            question.topicId
          );

        const existingTopic =
          topicPapers.get(key) ??
          new Set<string>();

        existingTopic.add(
          question.paperId
        );

        topicPapers.set(
          key,
          existingTopic
        );
      }
    }
  }

  return {

    totalPapers:
      paperIds.size,

    totalSourceQuestions:
      questions.length,

    maximumObservedMarks:

      knownMarks.length > 0

        ? Math.max(...knownMarks)

        : null,

    earliestYear:

      years.length > 0

        ? Math.min(...years)

        : null,

    latestYear:

      years.length > 0

        ? Math.max(...years)

        : null,

    modulePaperCounts:
      Object.fromEntries(

        [...modulePapers.entries()].map(
          ([id, papers]) => [
            id,
            papers.size,
          ]
        )
      ),

    topicPaperCounts:
      Object.fromEntries(

        [...topicPapers.entries()].map(
          ([id, papers]) => [
            id,
            papers.size,
          ]
        )
      ),

    mappedQuestionCount,

    topicMappedQuestionCount,

    questionsWithoutMarks:
      questions.length - knownMarks.length,
  };
}

// ========================================
// PREVENT DUPLICATE PREPARATION
// ========================================

const activePreparations =
  new Set<string>();

// ========================================
// MAIN IMPORTANT QUESTION PREPARATION
// ========================================

export async function prepareImportantQuestionAnalysis(

  subjectId: string,

  options: ImportantQuestionPreparationOptions = {}

): Promise<ImportantQuestionPreparationResult> {

  const userId = requireUserId();

  if (

    typeof subjectId !== "string" ||

    !subjectId.trim() ||

    subjectId.includes("/")

  ) {

    throw new Error(
      "A valid subject is required."
    );
  }

  const {

    signal,

    onProgress,

    useSavedRepeatedAnalysis = true,

  } = options;

  checkCancellation(signal);

  if (activePreparations.has(userId)) {

    throw new Error(
      "Important question preparation is already running."
    );
  }

  activePreparations.add(userId);

  try {

    const warnings: string[] = [];

    // ====================================
    // STAGE 1: LOAD SUBJECT
    // ====================================

    onProgress?.({

      stage: "loading",

      percentage: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Loading subject and examination papers...",
    });

    const subject =
      await getSubject(subjectId);

    checkAccount(userId);

    checkCancellation(signal);

    if (!subject) {

      throw new Error(
        "The selected subject does not exist."
      );
    }

    // ====================================
    // STAGE 2: LOAD CURRENT SOURCE QUESTIONS
    // ====================================

    const preparation =
      await prepareRepeatedQuestionAnalysis(

        subjectId,

        {

          signal,

          onProgress: (progress) => {

            onProgress?.({

              stage: "loading",

              percentage:
                Math.round(
                  progress.percentage * 0.35
                ),

              processedQuestions:
                progress.processedQuestions,

              totalQuestions:
                progress.totalQuestions,

              message:
                progress.message,
            });
          },
        }
      );

    checkAccount(userId);

    checkCancellation(signal);

    warnings.push(
      ...preparation.warnings
    );

    const questions =
      preparation.questions;

    validateSourceQuestions(
      subjectId,
      questions
    );

    // ====================================
    // STAGE 3: VALIDATE SAVED ANALYSIS
    // ====================================

    onProgress?.({

      stage: "validating",

      percentage: 40,

      processedQuestions: 0,

      totalQuestions:
        questions.length,

      message:
        "Checking existing repeated question analysis...",
    });

    let savedAnalysis:
      RepeatedQuestionAnalysisResult | null = null;

    let groups:
      RepeatedQuestionGroup[] = [];

    if (useSavedRepeatedAnalysis) {

      const saved =
        await getSavedRepeatedQuestionAnalysis(
          subjectId
        );

      checkAccount(userId);

      checkCancellation(signal);

      if (saved) {

        const freshness =
          await checkRepeatedAnalysisFreshness(

            subjectId,

            saved.sources
          );

        checkAccount(userId);

        checkCancellation(signal);

        if (

          freshness.isFresh &&

          areSourcesEqual(
            saved.sources,
            preparation.sources
          )

        ) {

          validateRepeatedGroups(

            subjectId,

            questions,

            saved.groups
          );

          savedAnalysis = saved;

          groups = saved.groups;

          warnings.push(
            ...saved.warnings
          );

        } else {

          warnings.push(
            "The saved repeated question analysis is outdated. " +
            "Local exact matching will be used instead."
          );

          warnings.push(
            ...freshness.reasons
          );
        }
      }
    }

    // ====================================
    // STAGE 4: LOCAL GROUPING FALLBACK
    // ====================================

    if (!savedAnalysis) {

      const grouping =
        groupRepeatedQuestions({

          subjectId,

          questions,

          verifications: [],
        });

      groups =
        grouping.groups;

      warnings.push(
        ...grouping.warnings
      );

      warnings.push(
        "No current saved semantic analysis was reused. " +
        "Question grouping is limited to exact textual matches."
      );
    }

    validateRepeatedGroups(

      subjectId,

      questions,

      groups
    );

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 5: PREPARE QUESTION CANDIDATES
    // ====================================

    const candidates =
      await buildCandidates(

        subjectId,

        questions,

        groups,

        signal,

        onProgress
      );

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 6: COLLECT HISTORICAL EVIDENCE
    // ====================================

    onProgress?.({

      stage: "calculating-coverage",

      percentage: 90,

      processedQuestions:
        questions.length,

      totalQuestions:
        questions.length,

      message:
        "Calculating historical question evidence...",
    });

    const evidence =
      buildHistoricalEvidence(
        questions
      );

    if (evidence.totalPapers < 2) {

      warnings.push(
        "Cross-paper frequency requires at least two uploaded papers."
      );
    }

    if (evidence.questionsWithoutMarks > 0) {

      warnings.push(
        `${evidence.questionsWithoutMarks} question(s) ` +
        "have missing marks."
      );
    }

    if (
      evidence.mappedQuestionCount <
      questions.length
    ) {

      warnings.push(
        "Some questions do not have syllabus module mappings. " +
        "Historical module coverage may be incomplete."
      );
    }

    if (
      evidence.topicMappedQuestionCount <
      questions.length
    ) {

      warnings.push(
        "Some questions do not have topic mappings. " +
        "Historical topic coverage may be incomplete."
      );
    }

    // ====================================
    // STAGE 7: FINAL SOURCE VALIDATION
    // ====================================

    const finalFreshness =
      await checkRepeatedAnalysisFreshness(

        subjectId,

        preparation.sources
      );

    checkAccount(userId);

    checkCancellation(signal);

    if (!finalFreshness.isFresh) {

      throw new Error(
        finalFreshness.reasons.join(" ")
      );
    }

    const currentSubject =
      await getSubject(subjectId);

    checkAccount(userId);

    checkCancellation(signal);

    if (

      !currentSubject ||

      currentSubject.updatedAt !== subject.updatedAt ||

      currentSubject.name !== subject.name

    ) {

      throw new Error(
        "The subject changed during important question preparation."
      );
    }

    const source:
      ImportantQuestionAnalysisSource = {

        repeatedAnalysisId:
          savedAnalysis?.id ?? null,

        repeatedAnalysisVersion:
          savedAnalysis?.algorithmVersion ?? null,

        repeatedAnalysisTimestamp:
          savedAnalysis?.analyzedAt ?? null,

        papers:
          preparation.sources,

        syllabusUpdatedAt:
          subject.updatedAt ?? null,
      };

    // ====================================
    // STAGE 8: PREPARE FINAL RESULT
    // ====================================

    const result:
      ImportantQuestionPreparationResult = {

        subjectId,

        subjectName:
          subject.name,

        questions,

        candidates,

        evidence,

        source,

        warnings:
          [...new Set(warnings)],

        algorithmVersion:
          IMPORTANCE_PREPARATION_VERSION,

        statistics: {

          totalCandidates:
            candidates.length,

          repeatedCandidates:
            candidates.filter(
              (candidate) =>
                candidate.source === "repeated"
            ).length,

          individualCandidates:
            candidates.filter(
              (candidate) =>
                candidate.source === "individual"
            ).length,

          candidatesRequiringReview:
            candidates.filter(
              (candidate) =>
                candidate.requiresReview
            ).length,
        },
      };

    onProgress?.({

      stage: "completed",

      percentage: 100,

      processedQuestions:
        questions.length,

      totalQuestions:
        questions.length,

      message:
        "Important question preparation completed.",
    });

    return result;

  } finally {

    activePreparations.delete(userId);
  }
}
