
import { auth } from "./firebase";

import {
  getQuestionPaper,
  getQuestionPaperPDF,
} from "./questionPaperService";

import {
  parseQuestionPaper,
  imageToBase64,
} from "./questionPaperParser";

import type {
  PDFDocumentType,
  ParsedQuestionPaperPage,
} from "./questionPaperParser";

import type {
  ExtractedQuestion,
  QuestionType,
} from "../types/questionPaper";

// ========================================
// CONFIGURATION
// ========================================

const API_BASE_URL = (
  import.meta.env.VITE_AI_API_URL ||
  "http://127.0.0.1:5001"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const BATCH_SIZE = 3;

const REQUEST_TIMEOUT = 180_000;

const MAX_IMAGE_BYTES =
  3 * 1024 * 1024;

const QUESTION_TYPES: QuestionType[] = [
  "short-answer",
  "long-answer",
  "multiple-choice",
  "numerical",
  "programming",
  "diagram",
  "other",
];

// ========================================
// TYPES
// ========================================

export type AnalysisStage =
  | "downloading"
  | "preprocessing"
  | "extracting"
  | "validating"
  | "completed";

export interface QuestionPaperAnalysisProgress {

  stage: AnalysisStage;

  percentage: number;

  currentPage: number;

  totalPages: number;

  currentBatch: number;

  totalBatches: number;

  extractedQuestions: number;

  message: string;
}

interface AnalysisOptions {

  consentToAI: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionPaperAnalysisProgress
  ) => void;
}

interface ExtractionPage {

  pageNumber: number;

  type: "text" | "scanned";

  text: string;

  imageBase64?: string;
}

interface AIExtractedQuestion {

  questionNumber: string;

  section: string | null;

  questionText: string;

  questionType: QuestionType;

  marks: number | null;

  sourcePage: number;

  isOptional: boolean;
}

interface ExtractionResponse {

  success: boolean;

  questions: AIExtractedQuestion[];

  warnings: string[];

  processedPages: number[];
}

export interface QuestionPaperExtractionResult {

  paperId: string;

  subjectId: string;

  documentType: PDFDocumentType;

  totalPages: number;

  textPages: number;

  scannedPages: number;

  questions: ExtractedQuestion[];

  warnings: string[];

  extractedAt: string;
}

// ========================================
// CHECK AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before analyzing a question paper."
    );
  }

  return userId;
}

function checkAccount(
  userId: string
): void {

  if (auth.currentUser?.uid !== userId) {

    throw new Error(
      "Your account has changed."
    );
  }
}

// ========================================
// CHECK CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Question paper analysis cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// PREVENT DUPLICATE LOCAL ANALYSIS
// ========================================

const activeAnalyses =
  new Set<string>();

// ========================================
// PREPARE PAGE FOR AI REQUEST
// ========================================

async function preparePage(
  page: ParsedQuestionPaperPage
): Promise<ExtractionPage> {

  const result: ExtractionPage = {

    pageNumber: page.pageNumber,

    type: page.type,

    text: page.text,
  };

  if (page.type === "scanned") {

    if (!page.image) {

      throw new Error(
        `Scanned image for page ${page.pageNumber} is missing.`
      );
    }

    if (page.image.size > MAX_IMAGE_BYTES) {

      throw new Error(
        `Page ${page.pageNumber} exceeds the AI image size limit.`
      );
    }

    result.imageBase64 =
      await imageToBase64(page.image);
  }

  return result;
}

// ========================================
// VALIDATE BACKEND RESPONSE
// ========================================

function validateResponse(
  data: unknown,

  pages: ExtractionPage[]
): ExtractionResponse {

  if (!data || typeof data !== "object") {

    throw new Error(
      "Invalid AI extraction response."
    );
  }

  const result =
    data as ExtractionResponse;

  if (
    result.success !== true ||
    !Array.isArray(result.questions) ||
    !Array.isArray(result.warnings) ||
    !Array.isArray(result.processedPages) ||
    result.questions.length > 100
  ) {

    throw new Error(
      "Incomplete AI extraction response."
    );
  }

  const validPages = new Set(
    pages.map(
      (page) => page.pageNumber
    )
  );

  const processedPages = new Set(
    result.processedPages
  );

  if (
    processedPages.size !== validPages.size ||
    result.processedPages.length !== validPages.size ||
    [...validPages].some(
      (page) => !processedPages.has(page)
    )
  ) {

    throw new Error(
      "The AI response contains incomplete page information."
    );
  }

  for (const question of result.questions) {

    if (
      !question ||
      typeof question.questionText !== "string" ||
      !question.questionText.trim() ||
      question.questionText.length > 30_000 ||
      typeof question.questionNumber !== "string" ||
      !question.questionNumber.trim() ||
      question.questionNumber.length > 100 ||
      !QUESTION_TYPES.includes(
        question.questionType
      ) ||
      !validPages.has(
        question.sourcePage
      ) ||
      typeof question.isOptional !== "boolean"
    ) {

      throw new Error(
        "Invalid question received from the AI engine."
      );
    }

    if (
      question.section !== null &&
      (
        typeof question.section !== "string" ||
        question.section.length > 200
      )
    ) {

      throw new Error(
        "Invalid examination section."
      );
    }

    if (
      question.marks !== null &&
      (
        typeof question.marks !== "number" ||
        !Number.isFinite(question.marks) ||
        question.marks < 0
      )
    ) {

      throw new Error(
        "Invalid question marks."
      );
    }
  }

  if (
    result.warnings.some(
      (warning) => typeof warning !== "string"
    )
  ) {

    throw new Error(
      "Invalid extraction warnings."
    );
  }

  return result;
}

// ========================================
// SEND AUTHENTICATED EXTRACTION REQUEST
// ========================================

async function extractBatch(

  pages: ExtractionPage[],

  userId: string,

  signal?: AbortSignal

): Promise<ExtractionResponse> {

  checkCancellation(signal);

  checkAccount(userId);

  const user = auth.currentUser;

  if (!user) {

    throw new Error(
      "Authentication required."
    );
  }

  const token = await user.getIdToken();

  checkAccount(userId);

  checkCancellation(signal);

  const timeoutSignal =
    AbortSignal.timeout(REQUEST_TIMEOUT);

  const requestSignal = signal

    ? AbortSignal.any([
        signal,
        timeoutSignal,
      ])

    : timeoutSignal;

  let response: Response;

  try {

    response = await fetch(

      `${API_BASE_URL}/api/papers/extract`,

      {

        method: "POST",

        headers: {

          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body: JSON.stringify({
          pages,
        }),

        signal: requestSignal,
      }
    );

  } catch (error) {

    checkCancellation(signal);

    if (timeoutSignal.aborted) {

      throw new Error(
        "The AI extraction request timed out. " +
        "Please try again later."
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

    throw new Error(
      `The AI server returned an invalid response (${response.status}).`
    );
  }

  if (!response.ok) {

    const errorData = data as {
      error?: unknown;
    } | null;

    const message =
      typeof errorData?.error === "string"

        ? errorData.error

        : `Question extraction failed (${response.status}).`;

    throw new Error(message);
  }

  checkAccount(userId);

  checkCancellation(signal);

  return validateResponse(
    data,
    pages
  );
}

// ========================================
// CONVERT AI QUESTIONS INTO AURAOS TYPES
// ========================================

function createExtractedQuestions(

  paperId: string,

  questions: AIExtractedQuestion[]

): ExtractedQuestion[] {

  const now = new Date().toISOString();

  return questions.map(

    (question) => ({

      id: crypto.randomUUID(),

      paperId,

      questionNumber:
        question.questionNumber.trim(),

      section:
        question.section?.trim() || null,

      questionText:
        question.questionText.trim(),

      questionType:
        question.questionType,

      marks:
        question.marks,

      moduleId: null,

      moduleName: null,

      topicId: null,

      topicName: null,

      sourcePage:
        question.sourcePage,

      isOptional:
        question.isOptional,

      createdAt: now,
    })
  );
}

// ========================================
// MAIN QUESTION PAPER ANALYSIS CONTROLLER
// ========================================

export async function analyzeQuestionPaper(

  paperId: string,

  options: AnalysisOptions

): Promise<QuestionPaperExtractionResult> {

  const {

    consentToAI,

    signal,

    onProgress,

  } = options;

  if (consentToAI !== true) {

    throw new Error(
      "Consent is required before sending " +
      "document contents to Gemini AI."
    );
  }

  const userId = requireUserId();

  const analysisKey =
    `${userId}:${paperId}`;

  checkCancellation(signal);

  if (activeAnalyses.has(analysisKey)) {

    throw new Error(
      "This question paper is already being analyzed."
    );
  }

  activeAnalyses.add(analysisKey);

  try {

    const paper =
      await getQuestionPaper(paperId);

    checkAccount(userId);

    checkCancellation(signal);

    if (paper.userId !== userId) {

      throw new Error(
        "You do not have permission to analyze this paper."
      );
    }

    // ====================================
    // STAGE 1: DOWNLOAD PRIVATE PDF
    // ====================================

    onProgress?.({

      stage: "downloading",

      percentage: 2,

      currentPage: 0,

      totalPages: 0,

      currentBatch: 0,

      totalBatches: 0,

      extractedQuestions: 0,

      message:
        "Retrieving your private question paper...",
    });

    const pdf =
      await getQuestionPaperPDF(paperId);

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 2: PREPROCESS PDF
    // ====================================

    const parsed =
      await parseQuestionPaper(pdf, {

        renderScannedPages: true,

        signal,

        onProgress: (progress) => {

          checkAccount(userId);

          onProgress?.({

            stage: "preprocessing",

            percentage:
              5 + Math.round(
                progress.percentage * 0.25
              ),

            currentPage:
              progress.currentPage,

            totalPages:
              progress.totalPages,

            currentBatch: 0,

            totalBatches: 0,

            extractedQuestions: 0,

            message:
              progress.message,
          });
        },
      });

    checkAccount(userId);

    checkCancellation(signal);

    // ====================================
    // STAGE 3: PROCESS PAGE BATCHES
    // ====================================

    const extracted: AIExtractedQuestion[] =
      [];

    const warnings = [
      ...parsed.warnings,
    ];

    const totalBatches =
      Math.ceil(
        parsed.pages.length / BATCH_SIZE
      );

    for (

      let index = 0;

      index < totalBatches;

      index++

    ) {

      checkAccount(userId);

      checkCancellation(signal);

      const batch = parsed.pages.slice(

        index * BATCH_SIZE,

        (index + 1) * BATCH_SIZE
      );

      const firstPage =
        batch[0].pageNumber;

      const lastPage =
        batch[batch.length - 1].pageNumber;

      onProgress?.({

        stage: "extracting",

        percentage:
          30 + Math.round(
            (index / totalBatches) * 65
          ),

        currentPage: firstPage,

        totalPages:
          parsed.totalPages,

        currentBatch:
          index + 1,

        totalBatches,

        extractedQuestions:
          extracted.length,

        message:
          `Gemini is reading pages ${firstPage}–${lastPage}...`,
      });

      // Convert only the current batch.

      const payload: ExtractionPage[] = [];

      for (const page of batch) {

        checkCancellation(signal);

        payload.push(
          await preparePage(page)
        );
      }

      checkAccount(userId);

      const result = await extractBatch(

        payload,

        userId,

        signal
      );

      checkAccount(userId);

      checkCancellation(signal);

      extracted.push(
        ...result.questions
      );

      warnings.push(

        ...result.warnings.map(

          (warning) =>
            `Batch ${index + 1}: ${warning}`
        )
      );

      // Release processed image references.

      for (const page of batch) {

        page.image = null;
      }

      onProgress?.({

        stage: "extracting",

        percentage:
          30 + Math.round(
            ((index + 1) / totalBatches) * 65
          ),

        currentPage:
          lastPage,

        totalPages:
          parsed.totalPages,

        currentBatch:
          index + 1,

        totalBatches,

        extractedQuestions:
          extracted.length,

        message:
          `Batch ${index + 1} of ${totalBatches} completed.`,
      });
    }

    // ====================================
    // STAGE 4: VALIDATE COMBINED RESULTS
    // ====================================

    onProgress?.({

      stage: "validating",

      percentage: 97,

      currentPage:
        parsed.totalPages,

      totalPages:
        parsed.totalPages,

      currentBatch:
        totalBatches,

      totalBatches,

      extractedQuestions:
        extracted.length,

      message:
        "Organizing extracted examination questions...",
    });

    checkAccount(userId);

    checkCancellation(signal);

    // Confirm the paper still exists.

    const latestPaper =
      await getQuestionPaper(paperId);

    checkAccount(userId);

    if (
      latestPaper.subjectId !== paper.subjectId
    ) {

      throw new Error(
        "The question paper subject changed " +
        "during analysis. Please run analysis again."
      );
    }

    extracted.sort(

      (first, second) =>
        first.sourcePage - second.sourcePage
    );

    if (extracted.length === 0) {

      warnings.push(

        "No examination questions were detected. " +
        "Review the original PDF and extraction warnings."
      );
    }

    const questions =
      createExtractedQuestions(

        paperId,

        extracted
      );

    const result: QuestionPaperExtractionResult =
      {

        paperId,

        subjectId:
          paper.subjectId,

        documentType:
          parsed.documentType,

        totalPages:
          parsed.totalPages,

        textPages:
          parsed.textPages,

        scannedPages:
          parsed.scannedPages,

        questions,

        warnings: [
          ...new Set(warnings),
        ],

        extractedAt:
          new Date().toISOString(),
      };

    checkCancellation(signal);

    onProgress?.({

      stage: "completed",

      percentage: 100,

      currentPage:
        parsed.totalPages,

      totalPages:
        parsed.totalPages,

      currentBatch:
        totalBatches,

      totalBatches,

      extractedQuestions:
        questions.length,

      message:
        `Extraction completed. ${questions.length} questions detected.`,
    });

    return result;

  } finally {

    activeAnalyses.delete(analysisKey);
  }
}
