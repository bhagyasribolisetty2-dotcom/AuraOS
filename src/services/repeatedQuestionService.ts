
import { auth } from "./firebase";

import {
  getQuestionPapersBySubject,
  getQuestionPaper,
} from "./questionPaperService";

import {
  getExtractedQuestions,
} from "./questionPaperPersistenceService";

import {
  getMappedQuestions,
  getSavedMappingSummary,
} from "./questionMappingPersistenceService";

import {
  getSubject,
} from "./subjectService";

import {
  normalizeQuestionText,
  findExactQuestionGroups,
  findSimilarityCandidates,
  SIMILARITY_CONFIG,
  SIMILARITY_ALGORITHM_VERSION,
} from "./questionSimilarityService";

import type {
  QuestionOccurrence,
  SimilarityCandidate,
  RepeatedAnalysisSource,
  RepeatedAnalysisProgress,
} from "../types/repeatedQuestion";

import type {
  QuestionPaper,
  ExtractedQuestion,
} from "../types/questionPaper";


// ========================================
// CONFIGURATION
// ========================================

const MAX_PAPERS = 30;


// ========================================
// ANALYSIS OPTIONS
// ========================================

export interface RepeatedQuestionOptions {

  signal?: AbortSignal;

  onProgress?: (
    progress: RepeatedAnalysisProgress
  ) => void;

  similarityThreshold?: number;
}


// ========================================
// PREPARATION RESULT
// ========================================

export interface RepeatedQuestionPreparation {

  subjectId: string;

  subjectName: string;

  questions: QuestionOccurrence[];

  exactGroups: QuestionOccurrence[][];

  similarityCandidates:
    SimilarityCandidate[];

  sources: RepeatedAnalysisSource[];

  warnings: string[];

  algorithmVersion: string;

  statistics: {

    totalPapers: number;

    analyzedPapers: number;

    skippedPapers: number;

    totalQuestions: number;

    exactGroups: number;

    exactRepeatedQuestions: number;

    similarityCandidates: number;

    numericalPatternCandidates: number;
  };
}


// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before analysing repeated questions."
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
      "Repeated question analysis cancelled.",
      "AbortError"
    );
  }
}


// ========================================
// CONVERT EXTRACTED QUESTION
// INTO QUESTION OCCURRENCE
// ========================================

function createQuestionOccurrence(

  question: ExtractedQuestion,

  paper: QuestionPaper,

  useMapping: boolean

): QuestionOccurrence {

  return {

    id: JSON.stringify([
      paper.id,
      question.id,
    ]),

    questionId: question.id,

    paperId: paper.id,

    paperTitle: paper.title,

    subjectId: paper.subjectId,

    examinationType:
      paper.examinationType,

    year: paper.year,

    semester: paper.semester,

    // Separate examination sets inside
    // combined PDFs are not yet identified.

    examinationSetId: null,

    questionNumber:
      question.questionNumber,

    questionText:
      question.questionText,

    normalizedText:
      normalizeQuestionText(
        question.questionText
      ),

    marks:
      typeof question.marks === "number" &&
      Number.isFinite(question.marks) &&
      question.marks >= 0

        ? question.marks

        : null,

    moduleId:
      useMapping
        ? question.moduleId ?? null
        : null,

    moduleName:
      useMapping
        ? question.moduleName ?? null
        : null,

    topicId:
      useMapping
        ? question.topicId ?? null
        : null,

    topicName:
      useMapping
        ? question.topicName ?? null
        : null,

    sourcePage:
      question.sourcePage ?? null,

    isOptional:
      question.isOptional === true,

    extractionRunId:
      paper.extractionRunId!,

    mappingRunId:
      useMapping
        ? paper.mappingRunId ?? null
        : null,
  };
}


// ========================================
// CHECK ACTIVE SESSIONS
// ========================================

function hasActiveProcessing(
  paper: QuestionPaper
): boolean {

  return (

    paper.analysisStatus === "extracting" ||

    paper.analysisStatus === "analyzing" ||

    paper.mappingStatus === "mapping" ||

    (
      paper.remappingStatus === "remapping" &&

      (paper.remappingLock?.expiresAt ?? 0)
        > Date.now()
    )
  );
}


// ========================================
// SOURCE SNAPSHOT
// ========================================

function createSourceSnapshot(

  paper: QuestionPaper,

  useMapping: boolean

): RepeatedAnalysisSource {

  return {

    paperId: paper.id,

    extractionRunId:
      paper.extractionRunId!,

    mappingRunId:
      useMapping
        ? paper.mappingRunId ?? null
        : null,

    questionCount:
      paper.questionCount,

    paperUpdatedAt:
      paper.updatedAt,
  };
}


// ========================================
// VERIFY PAPER HAS NOT CHANGED
// ========================================

function isSamePaperSnapshot(

  original: QuestionPaper,

  current: QuestionPaper

): boolean {

  return (

    original.id === current.id &&

    original.userId === current.userId &&

    original.subjectId ===
      current.subjectId &&

    original.analysisStatus ===
      current.analysisStatus &&

    original.extractionRunId ===
      current.extractionRunId &&

    original.mappingRunId ===
      current.mappingRunId &&

    original.mappingStatus ===
      current.mappingStatus &&

    original.questionCount ===
      current.questionCount &&

    original.updatedAt ===
      current.updatedAt &&

    !hasActiveProcessing(current)
  );
}


// ========================================
// PREVENT DUPLICATE LOCAL ANALYSIS
// ========================================

const activeAnalyses =
  new Set<string>();


// ========================================
// MAIN PREPARATION ENGINE
// ========================================

export async function prepareRepeatedQuestionAnalysis(

  subjectId: string,

  options: RepeatedQuestionOptions = {}

): Promise<RepeatedQuestionPreparation> {

  const userId = requireUserId();

  const {
    signal,
    onProgress,
    similarityThreshold =
      SIMILARITY_CONFIG.candidateThreshold,
  } = options;

  if (!subjectId.trim()) {

    throw new Error(
      "Please select a valid subject."
    );
  }

  checkCancellation(signal);

  const sessionKey =
    JSON.stringify([
      userId,
      subjectId,
    ]);

  if (activeAnalyses.has(sessionKey)) {

    throw new Error(
      "Repeated question analysis is already running."
    );
  }

  activeAnalyses.add(sessionKey);

  try {

    // ====================================
    // LOAD SUBJECT AND QUESTION PAPERS
    // ====================================

    onProgress?.({

      stage: "loading",

      percentage: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Loading subject and examination papers...",
    });

    const [subject, papers] =
      await Promise.all([

        getSubject(subjectId),

        getQuestionPapersBySubject(
          subjectId
        ),
      ]);

    checkAccount(userId);

    checkCancellation(signal);

    if (!subject) {

      throw new Error(
        "Subject not found."
      );
    }

    if (papers.length === 0) {

      throw new Error(
        "Upload examination papers for this subject first."
      );
    }

    // ====================================
    // SELECT ELIGIBLE PAPERS
    // ====================================

    const eligiblePapers =
      papers.filter(

        (paper) =>

          paper.userId === userId &&

          paper.subjectId === subjectId &&

          paper.analysisStatus === "completed" &&

          !!paper.extractionRunId &&

          paper.questionCount > 0 &&

          !hasActiveProcessing(paper)
      );

    if (eligiblePapers.length === 0) {

      throw new Error(
        "No completed and available question extractions were found."
      );
    }

    if (eligiblePapers.length > MAX_PAPERS) {

      throw new Error(
        `A maximum of ${MAX_PAPERS} papers ` +
        "can be analysed in one session."
      );
    }

    const estimatedQuestionCount =
      eligiblePapers.reduce(

        (total, paper) =>

          total + paper.questionCount,

        0
      );

    if (

      estimatedQuestionCount >
      SIMILARITY_CONFIG.maxQuestions

    ) {

      throw new Error(
        `A maximum of ` +
        `${SIMILARITY_CONFIG.maxQuestions} ` +
        "questions can be analysed at once."
      );
    }

    const questions:
      QuestionOccurrence[] = [];

    const sources:
      RepeatedAnalysisSource[] = [];

    const verifiedPapers:
      QuestionPaper[] = [];

    const warnings: string[] = [];

    if (

      eligiblePapers.length <
      papers.length

    ) {

      warnings.push(

        `${papers.length - eligiblePapers.length} ` +

        "paper(s) were excluded because extraction " +

        "was incomplete or processing was active."
      );
    }

    // ====================================
    // LOAD QUESTIONS PAPER BY PAPER
    // ====================================

    for (

      let index = 0;

      index < eligiblePapers.length;

      index++

    ) {

      checkAccount(userId);

      checkCancellation(signal);

      const paper =
        eligiblePapers[index];

      onProgress?.({

        stage: "loading",

        percentage:

          5 + Math.round(

            index /
            eligiblePapers.length * 40
          ),

        processedQuestions:
          questions.length,

        totalQuestions:
          estimatedQuestionCount,

        message:

          `Loading paper ${index + 1} ` +

          `of ${eligiblePapers.length}: ` +

          paper.title,
      });

      let extractedQuestions:
        ExtractedQuestion[];

      let useMapping = false;

      // USE MAPPED QUESTIONS WHEN AVAILABLE

      if (

        paper.mappingStatus === "completed" &&

        paper.mappingRunId

      ) {

        const summary =
          await getSavedMappingSummary(
            paper.id
          );

        if (

          !summary ||

          summary.runId !==
            paper.mappingRunId ||

          summary.extractionRunId !==
            paper.extractionRunId

        ) {

          throw new Error(

            `Mapping records changed for "${paper.title}". ` +

            "Refresh and try again."
          );
        }

        extractedQuestions =
          await getMappedQuestions(
            paper.id
          );

        useMapping = true;

      } else {

        extractedQuestions =
          await getExtractedQuestions(
            paper.id
          );

        warnings.push(

          `"${paper.title}" has no completed ` +

          "syllabus mapping. Its questions will " +

          "be analysed without module or topic labels."
        );
      }

      checkAccount(userId);

      checkCancellation(signal);

      // VERIFY QUESTION COLLECTION

      if (

        extractedQuestions.length !==
        paper.questionCount

      ) {

        throw new Error(

          `Question count mismatch for "${paper.title}".`
        );
      }

      if (

        new Set(

          extractedQuestions.map(
            (question) => question.id
          )

        ).size !== extractedQuestions.length

      ) {

        throw new Error(

          `Duplicate question IDs found in "${paper.title}".`
        );
      }

      for (

        const question of extractedQuestions

      ) {

        if (question.paperId !== paper.id) {

          throw new Error(
            "Invalid question source."
          );
        }

        if (

          typeof question.questionText !== "string" ||

          !question.questionText.trim()

        ) {

          warnings.push(

            `An empty question was skipped in "${paper.title}".`
          );

          continue;
        }

        questions.push(

          createQuestionOccurrence(

            question,

            paper,

            useMapping
          )
        );
      }

      // VERIFY PAPER AFTER READING QUESTIONS

      const latestPaper =
        await getQuestionPaper(
          paper.id
        );

      if (

        !isSamePaperSnapshot(
          paper,
          latestPaper
        )

      ) {

        throw new Error(

          `"${paper.title}" changed during analysis. ` +

          "Please refresh and try again."
        );
      }

      sources.push(

        createSourceSnapshot(
          paper,
          useMapping
        )
      );

      verifiedPapers.push(paper);
    }

    checkAccount(userId);

    checkCancellation(signal);

    if (questions.length < 2) {

      throw new Error(
        "At least two extracted questions are required."
      );
    }

    // ====================================
    // CHECK QUESTION OCCURRENCE IDS
    // ====================================

    if (

      new Set(

        questions.map(
          (question) => question.id
        )

      ).size !== questions.length

    ) {

      throw new Error(
        "Duplicate question occurrences were detected."
      );
    }

    // ====================================
    // HISTORICAL FREQUENCY WARNINGS
    // ====================================

    if (sources.length === 1) {

      warnings.push(

        "Only one uploaded question paper was analysed. " +

        "Repeated text may represent multiple exam sets " +

        "within the same document."
      );
    }

    warnings.push(

      "Examination-set boundaries inside combined PDFs " +

      "are not yet identified. Occurrence counts are " +

      "not necessarily unique examination counts."
    );

    warnings.push(

      "Examination years are taken from uploaded " +

      "paper metadata and may not represent every " +

      "exam inside a combined document."
    );

    warnings.push(

      "Module and topic labels use saved question mappings " +

      "and may require syllabus verification."
    );

    // ====================================
    // EXACT QUESTION MATCHING
    // ====================================

    onProgress?.({

      stage: "exact-matching",

      percentage: 50,

      processedQuestions:
        questions.length,

      totalQuestions:
        questions.length,

      message:
        "Identifying exact repeated questions...",
    });

    const exactGroups =
      findExactQuestionGroups(
        questions
      );

    checkCancellation(signal);

    // ====================================
    // SIMILARITY CANDIDATE MATCHING
    // ====================================

    onProgress?.({

      stage: "similarity-matching",

      percentage: 65,

      processedQuestions:
        questions.length,

      totalQuestions:
        questions.length,

      message:
        "Comparing question wording and numerical patterns...",
    });

    const similarityCandidates =
      findSimilarityCandidates(

        questions,

        similarityThreshold
      );

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // CALCULATE PREPARATION STATISTICS
    // ====================================

    onProgress?.({

      stage: "calculating",

      percentage: 85,

      processedQuestions:
        questions.length,

      totalQuestions:
        questions.length,

      message:
        "Calculating repeated question statistics...",
    });

    const exactRepeatedQuestions =
      exactGroups.reduce(

        (total, group) =>
          total + group.length,

        0
      );

    const numericalPatternCandidates =
      similarityCandidates.filter(

        (candidate) =>

          candidate.similarity
            .numericalPatternMatch

      ).length;

    // ====================================
    // RECHECK SOURCE PAPER METADATA
    // ====================================

    const latestPapers =
      await Promise.all(

        verifiedPapers.map(

          (paper) =>
            getQuestionPaper(paper.id)
        )
      );

    checkAccount(userId);

    checkCancellation(signal);

    for (

      let index = 0;

      index < verifiedPapers.length;

      index++

    ) {

      if (

        !isSamePaperSnapshot(

          verifiedPapers[index],

          latestPapers[index]
        )

      ) {

        throw new Error(

          "A source question paper changed " +

          "during analysis. Please try again."
        );
      }
    }

    // ====================================
    // FINAL PREPARATION RESULT
    // ====================================

    const result:
      RepeatedQuestionPreparation = {

        subjectId,

        subjectName:
          subject.name,

        questions,

        exactGroups,

        similarityCandidates,

        sources,

        warnings:
          [...new Set(warnings)],

        algorithmVersion:
          SIMILARITY_ALGORITHM_VERSION,

        statistics: {

          totalPapers:
            papers.length,

          analyzedPapers:
            sources.length,

          skippedPapers:
            papers.length -
            sources.length,

          totalQuestions:
            questions.length,

          exactGroups:
            exactGroups.length,

          exactRepeatedQuestions,

          similarityCandidates:
            similarityCandidates.length,

          numericalPatternCandidates,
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

        "Local analysis completed. " +

        "Similarity candidates are ready for verification.",
    });

    return result;

  } finally {

    activeAnalyses.delete(
      sessionKey
    );
  }
}
