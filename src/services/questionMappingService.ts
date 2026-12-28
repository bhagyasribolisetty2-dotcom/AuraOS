
import { auth } from "./firebase";

import {
  getQuestionPaper,
} from "./questionPaperService";

import {
  getSubject,
} from "./subjectService";

import {
  getExtractedQuestions,
} from "./questionPaperPersistenceService";

import type {
  Subject,
} from "../types/subject";

import type {
  ExtractedQuestion,
  ModuleMarksDistribution,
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

const BATCH_SIZE = 15;

const REQUEST_TIMEOUT = 180_000;

const MAX_INPUT_BYTES = 500_000;

// ========================================
// MAPPING TYPES
// ========================================

export type MappingConfidence =
  | "high"
  | "medium"
  | "low"
  | "unmapped";

export interface MappingTopic {

  id: string;

  name: string;
}

export interface MappingModule {

  id: string;

  name: string;

  topics: MappingTopic[];
}

export interface MappingSyllabus {

  subjectId: string;

  subjectName: string;

  modules: MappingModule[];
}

export interface QuestionMapping {

  questionId: string;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  confidence: MappingConfidence;

  explanation: string;

  requiresReview: boolean;
}

export interface MappingStatistics {

  totalQuestions: number;

  mappedQuestions: number;

  topicMappedQuestions: number;

  unmappedQuestions: number;

  requiresReview: number;

  mappingCoverage: number;

  syllabusCoverage: number;

  totalSyllabusTopics: number;

  coveredTopics: number;

  totalKnownMarks: number;

  questionsWithoutMarks: number;
}

export interface QuestionMappingResult {

  paperId: string;

  subjectId: string;

  syllabus: MappingSyllabus;

  mappings: QuestionMapping[];

  statistics: MappingStatistics;

  moduleDistribution:
    ModuleMarksDistribution[];

  warnings: string[];

  mappedAt: string;
}

export interface QuestionMappingProgress {

  stage:
    | "loading"
    | "mapping"
    | "validating"
    | "completed";

  percentage: number;

  currentBatch: number;

  totalBatches: number;

  processedQuestions: number;

  totalQuestions: number;

  message: string;
}

interface MappingOptions {

  consentToAI: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionMappingProgress
  ) => void;
}

interface MappingQuestionInput {

  id: string;

  questionText: string;
}

// ========================================
// AUTHENTICATION
// ========================================

function requireUserId(): string {

  const userId = auth.currentUser?.uid;

  if (!userId) {

    throw new Error(
      "Please sign in before mapping questions."
    );
  }

  return userId;
}

function checkAccount(userId: string): void {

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
): void {

  if (signal?.aborted) {

    throw new DOMException(
      "Syllabus mapping cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// NORMALIZE EXISTING SUBJECT STRUCTURE
// ========================================

export function normalizeSyllabus(
  subject: Subject
): MappingSyllabus {

  if (
    !Array.isArray(subject.modules) ||
    subject.modules.length === 0
  ) {

    throw new Error(
      "Please upload or create a syllabus " +
      "for this subject before mapping questions."
    );
  }

  const syllabus: MappingSyllabus = {

    subjectId: subject.id,

    subjectName: subject.name.trim(),

    modules: subject.modules.map(
      (module) => ({

        id: module.id,

        name: module.title.trim(),

        topics: module.topics.map(
          (topic) => ({

            id: topic.id,

            name: topic.title.trim(),
          })
        ),
      })
    ),
  };

  if (
    !syllabus.subjectName ||
    syllabus.subjectName.length > 300 ||
    syllabus.modules.length > 30
  ) {

    throw new Error(
      "The subject syllabus exceeds the supported limits."
    );
  }

  const moduleIds = new Set<string>();

  const topicIds = new Set<string>();

  for (const module of syllabus.modules) {

    if (
      !module.id ||
      module.id.length > 150 ||
      !module.name ||
      module.name.length > 300 ||
      moduleIds.has(module.id)
    ) {

      throw new Error(
        "The syllabus contains an invalid module."
      );
    }

    moduleIds.add(module.id);

    for (const topic of module.topics) {

      if (
        !topic.id ||
        topic.id.length > 150 ||
        !topic.name ||
        topic.name.length > 1000 ||
        topicIds.has(topic.id)
      ) {

        throw new Error(
          "The syllabus contains invalid or duplicate topics."
        );
      }

      topicIds.add(topic.id);
    }
  }

  if (topicIds.size === 0) {

    throw new Error(
      "Please add syllabus topics before mapping questions."
    );
  }

  if (topicIds.size > 500) {

    throw new Error(
      "The syllabus exceeds the 500-topic limit."
    );
  }

  return syllabus;
}

// ========================================
// GET ACTUAL SUBJECT SYLLABUS
// ========================================

export async function getMappingSyllabus(

  subjectId: string

): Promise<MappingSyllabus> {

  const userId = requireUserId();

  const subject = await getSubject(
    subjectId
  );

  checkAccount(userId);

  if (!subject) {

    throw new Error(
      "The academic subject could not be found."
    );
  }

  return normalizeSyllabus(subject);
}

// ========================================
// CREATE SAFE QUESTION BATCHES
// ========================================

export function createBatches(

  syllabus: MappingSyllabus,

  questions: ExtractedQuestion[]

): MappingQuestionInput[][] {

  const batches: MappingQuestionInput[][] = [];

  const encoder = new TextEncoder();

  let current: MappingQuestionInput[] = [];

  function fits(
    items: MappingQuestionInput[]
  ): boolean {

    return encoder.encode(

      JSON.stringify({

        syllabus,

        questions: items,
      })

    ).byteLength <= MAX_INPUT_BYTES;
  }

  for (const question of questions) {

    const item: MappingQuestionInput = {

      id: question.id,

      questionText: question.questionText,
    };

    if (
      !item.id ||
      item.id.length > 150 ||
      !item.questionText.trim() ||
      item.questionText.length > 30_000
    ) {

      throw new Error(
        "An extracted question contains invalid data."
      );
    }

    if (
      current.length >= BATCH_SIZE ||
      !fits([...current, item])
    ) {

      if (current.length > 0) {

        batches.push(current);

        current = [];
      }
    }

    if (!fits([item])) {

      throw new Error(
        "A question or syllabus is too large " +
        "for the AI mapping request."
      );
    }

    current.push(item);
  }

  if (current.length > 0) {

    batches.push(current);
  }

  return batches;
}

// ========================================
// VALIDATE BACKEND MAPPING RESPONSE
// ========================================

function validateMappingResponse(

  data: unknown,

  syllabus: MappingSyllabus,

  questions: MappingQuestionInput[]

): {

  mappings: QuestionMapping[];

  warnings: string[];

} {

  if (!data || typeof data !== "object") {

    throw new Error(
      "Invalid syllabus mapping response."
    );
  }

  const result = data as {

    success?: boolean;

    mappings?: QuestionMapping[];

    warnings?: string[];
  };

  if (
    result.success !== true ||
    !Array.isArray(result.mappings) ||
    !Array.isArray(result.warnings) ||
    result.mappings.length !== questions.length
  ) {

    throw new Error(
      "The AI returned incomplete syllabus mappings."
    );
  }

  const validIds = new Set(

    questions.map(
      (question) => question.id
    )
  );

  const processedIds = new Set<string>();

  const mappings: QuestionMapping[] = [];

  const confidenceLevels = [

    "high",

    "medium",

    "low",

    "unmapped",
  ];

  for (const item of result.mappings) {

    if (
      !item ||
      !validIds.has(item.questionId) ||
      processedIds.has(item.questionId) ||
      !confidenceLevels.includes(
        item.confidence
      ) ||
      typeof item.explanation !== "string" ||
      item.explanation.length > 1000 ||
      typeof item.requiresReview !== "boolean" ||
      (
        item.moduleId !== null &&
        typeof item.moduleId !== "string"
      ) ||
      (
        item.topicId !== null &&
        typeof item.topicId !== "string"
      )
    ) {

      throw new Error(
        "Invalid or duplicate question mapping."
      );
    }

    processedIds.add(item.questionId);

    let module = syllabus.modules.find(

      (entry) =>
        entry.id === item.moduleId
    );

    let topic = module?.topics.find(

      (entry) =>
        entry.id === item.topicId
    );

    if (
      item.moduleId !== null &&
      !module
    ) {

      throw new Error(
        "The AI returned an unknown syllabus module."
      );
    }

    if (
      item.topicId !== null &&
      !topic
    ) {

      throw new Error(
        "The mapped topic does not belong " +
        "to the selected syllabus module."
      );
    }

    let confidence = item.confidence;

    let requiresReview =
      item.requiresReview;

    if (
      !module ||
      confidence === "low" ||
      confidence === "unmapped"
    ) {

      module = undefined;

      topic = undefined;

      confidence = "unmapped";

      requiresReview = true;

    } else if (!topic) {

      confidence = "medium";

      requiresReview = true;

    } else if (confidence === "medium") {

      requiresReview = true;
    }

    // USE REAL SYLLABUS NAMES
    // NEVER TRUST AI-GENERATED NAMES

    mappings.push({

      questionId: item.questionId,

      moduleId: module?.id ?? null,

      moduleName: module?.name ?? null,

      topicId: topic?.id ?? null,

      topicName: topic?.name ?? null,

      confidence,

      explanation:
        item.explanation.trim(),

      requiresReview,
    });
  }

  if (

    result.warnings.some(
      (warning) =>
        typeof warning !== "string"
    )

  ) {

    throw new Error(
      "Invalid mapping warnings."
    );
  }

  return {

    mappings,

    warnings: result.warnings

      .slice(0, 100)

      .map(
        (warning) =>
          warning.slice(0, 1000)
      ),
  };
}

// ========================================
// AUTHENTICATED GEMINI MAPPING REQUEST
// ========================================

export async function mapBatch(

  syllabus: MappingSyllabus,

  questions: MappingQuestionInput[],

  userId: string,

  signal?: AbortSignal

) {

  checkAccount(userId);

  checkCancellation(signal);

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

      `${API_BASE_URL}/api/papers/map`,

      {

        method: "POST",

        headers: {

          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body: JSON.stringify({

          syllabus,

          questions,
        }),

        signal: requestSignal,
      }
    );

  } catch (error) {

    checkCancellation(signal);

    if (timeoutSignal.aborted) {

      throw new Error(
        "The syllabus mapping request timed out."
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
        "The syllabus mapping request timed out."
      );
    }

    throw new Error(
      `Invalid AI server response (${response.status}).`
    );
  }

  if (!response.ok) {

    const errorData = data as {

      error?: unknown;

    } | null;

    throw new Error(

      typeof errorData?.error === "string"

        ? errorData.error

        : `Syllabus mapping failed (${response.status}).`
    );
  }

  checkAccount(userId);

  checkCancellation(signal);

  return validateMappingResponse(

    data,

    syllabus,

    questions
  );
}

// ========================================
// CALCULATE MAPPING ANALYTICS
// ========================================

export function calculateMappingAnalytics(

  questions: ExtractedQuestion[],

  mappings: QuestionMapping[],

  syllabus: MappingSyllabus

): {

  statistics: MappingStatistics;

  moduleDistribution:
    ModuleMarksDistribution[];

} {

  const mappingById = new Map(

    mappings.map(
      (mapping) => [
        mapping.questionId,
        mapping,
      ]
    )
  );

  if (
    mappings.length !== questions.length ||
    mappingById.size !== questions.length ||
    questions.some(
      (question) =>
        !mappingById.has(question.id)
    )
  ) {

    throw new Error(
      "Mapping results do not match the extracted questions."
    );
  }

  const distribution = new Map<

    string | null,

    ModuleMarksDistribution

  >();

  // INITIALIZE EVERY SYLLABUS MODULE

  for (const module of syllabus.modules) {

    distribution.set(module.id, {

      moduleId: module.id,

      moduleName: module.name,

      questionCount: 0,

      totalMarks: 0,
    });
  }

  // SEPARATE UNMAPPED QUESTIONS

  distribution.set(null, {

    moduleId: null,

    moduleName: "Unmapped Questions",

    questionCount: 0,

    totalMarks: 0,
  });

  const coveredTopicIds =
    new Set<string>();

  let mappedQuestions = 0;

  let topicMappedQuestions = 0;

  let requiresReview = 0;

  let totalKnownMarks = 0;

  let questionsWithoutMarks = 0;

  for (const question of questions) {

    const mapping =
      mappingById.get(question.id);

    let moduleId =
      mapping?.moduleId ?? null;

    const module = syllabus.modules.find(
      (item) => item.id === moduleId
    );

    const topic = module?.topics.find(
      (item) => item.id === mapping?.topicId
    );

    if (!module) {

      moduleId = null;
    }

    if (moduleId !== null) {

      mappedQuestions++;
    }

    if (topic) {

      topicMappedQuestions++;

      coveredTopicIds.add(topic.id);
    }

    if (
      !mapping ||
      mapping.requiresReview ||
      !module ||
      !topic
    ) {

      requiresReview++;
    }

    const knownMarks =

      typeof question.marks === "number" &&

      Number.isFinite(question.marks) &&

      question.marks >= 0;

    if (knownMarks) {

      totalKnownMarks += question.marks ?? 0;

    } else {

      questionsWithoutMarks++;
    }

    const entry =
      distribution.get(moduleId);

    if (entry) {

      entry.questionCount++;

      if (knownMarks) {

        entry.totalMarks += question.marks ?? 0;
      }
    }
  }

  const totalSyllabusTopics =
    syllabus.modules.reduce(

      (total, module) =>
        total + module.topics.length,

      0
    );

  const totalQuestions = questions.length;

  const percentage = (
    value: number,
    total: number
  ) =>

    total === 0

      ? 0

      : Math.round(
          (value / total) * 10000
        ) / 100;

  return {

    statistics: {

      totalQuestions,

      mappedQuestions,

      topicMappedQuestions,

      unmappedQuestions:
        totalQuestions - mappedQuestions,

      requiresReview,

      mappingCoverage: percentage(

        mappedQuestions,

        totalQuestions
      ),

      syllabusCoverage: percentage(

        coveredTopicIds.size,

        totalSyllabusTopics
      ),

      totalSyllabusTopics,

      coveredTopics:
        coveredTopicIds.size,

      totalKnownMarks,

      questionsWithoutMarks,
    },

    moduleDistribution: [

      ...distribution.values(),

    ].filter(

      (entry) =>

        entry.moduleId !== null ||

        entry.questionCount > 0
    ),
  };
}

// ========================================
// PREVENT DUPLICATE LOCAL MAPPING
// ========================================

const activeMappings = new Set<string>();

// ========================================
// MAIN SYLLABUS MAPPING CONTROLLER
// ========================================

export async function mapQuestionPaper(

  paperId: string,

  options: MappingOptions

): Promise<QuestionMappingResult> {

  if (options.consentToAI !== true) {

    throw new Error(
      "Consent is required before sending " +
      "questions and syllabus topics to Gemini."
    );
  }

  const userId = requireUserId();

  const mappingKey =
    `${userId}:${paperId}`;

  const { signal, onProgress } = options;

  checkCancellation(signal);

  if (activeMappings.has(mappingKey)) {

    throw new Error(
      "This question paper is already being mapped."
    );
  }

  activeMappings.add(mappingKey);

  try {

    onProgress?.({

      stage: "loading",

      percentage: 0,

      currentBatch: 0,

      totalBatches: 0,

      processedQuestions: 0,

      totalQuestions: 0,

      message:
        "Loading question paper and syllabus...",
    });

    // LOAD QUESTION PAPER

    const paper =
      await getQuestionPaper(paperId);

    checkAccount(userId);

    checkCancellation(signal);

    if (paper.userId !== userId) {

      throw new Error("Access denied.");
    }

    if (
      paper.analysisStatus !== "completed"
    ) {

      throw new Error(
        "Complete AI question extraction " +
        "before starting syllabus mapping."
      );
    }

    // LOAD QUESTIONS AND ACTUAL SYLLABUS

    const [questions, syllabus] =
      await Promise.all([

        getExtractedQuestions(paperId),

        getMappingSyllabus(paper.subjectId),
      ]);

    checkAccount(userId);

    checkCancellation(signal);

    if (questions.length === 0) {

      throw new Error(
        "No extracted questions are available."
      );
    }

    if (
      questions.length !== paper.questionCount
    ) {

      throw new Error(
        "Saved question extraction is incomplete."
      );
    }

    if (questions.length > 400) {

      throw new Error(
        "The current mapping limit is 400 questions."
      );
    }

    const batches = createBatches(
      syllabus,
      questions
    );

    const mappings: QuestionMapping[] = [];

    const warnings: string[] = [];

    // SEQUENTIAL AI MAPPING

    for (
      let index = 0;
      index < batches.length;
      index++
    ) {

      checkAccount(userId);

      checkCancellation(signal);

      const batch = batches[index];

      onProgress?.({

        stage: "mapping",

        percentage:
          10 + Math.round(

            (mappings.length /
              questions.length) * 80
          ),

        currentBatch: index + 1,

        totalBatches: batches.length,

        processedQuestions:
          mappings.length,

        totalQuestions:
          questions.length,

        message:

          `Mapping batch ${index + 1} ` +

          `of ${batches.length}...`,
      });

      const result = await mapBatch(

        syllabus,

        batch,

        userId,

        signal
      );

      checkAccount(userId);

      checkCancellation(signal);

      mappings.push(
        ...result.mappings
      );

      warnings.push(

        ...result.warnings.map(

          (warning) =>

            `Batch ${index + 1}: ${warning}`
        )
      );
    }

    onProgress?.({

      stage: "validating",

      percentage: 95,

      currentBatch: batches.length,

      totalBatches: batches.length,

      processedQuestions: mappings.length,

      totalQuestions: questions.length,

      message:
        "Validating syllabus mapping results...",
    });

    // RECHECK PAPER AND SYLLABUS

    const [latestPaper, latestSyllabus] =
      await Promise.all([

        getQuestionPaper(paperId),

        getMappingSyllabus(paper.subjectId),
      ]);

    checkAccount(userId);

    checkCancellation(signal);

    if (

      latestPaper.subjectId !== paper.subjectId ||

      latestPaper.analysisStatus !== "completed" ||

      latestPaper.analyzedAt !== paper.analyzedAt ||

      latestPaper.questionCount !== paper.questionCount

    ) {

      throw new Error(
        "The question paper changed during mapping. " +
        "Please try again."
      );
    }

   if (
  !areSyllabusesEqual(
    latestSyllabus,
    syllabus
  )
) {

      throw new Error(
        "The academic syllabus changed during mapping. " +
        "Please try again."
      );
    }

    // CALCULATE STATISTICS

    const analytics =
      calculateMappingAnalytics(

        questions,

        mappings,

        syllabus
      );

    const result: QuestionMappingResult = {

      paperId,

      subjectId: paper.subjectId,

      syllabus,

      mappings,

      statistics: analytics.statistics,

      moduleDistribution:
        analytics.moduleDistribution,

      warnings: [
        ...new Set(warnings),
      ].slice(0, 100),

      mappedAt:
        new Date().toISOString(),
    };

    checkCancellation(signal);

    onProgress?.({

      stage: "completed",

      percentage: 100,

      currentBatch: batches.length,

      totalBatches: batches.length,

      processedQuestions:
        mappings.length,

      totalQuestions:
        questions.length,

      message:
        "Syllabus mapping completed successfully.",
    });

    return result;

  } finally {

    activeMappings.delete(mappingKey);
  }
}

export function areSyllabusesEqual(
  first: MappingSyllabus,
  second: MappingSyllabus
): boolean {

  function normalize(syllabus: MappingSyllabus) {

    return {
      subjectId: syllabus.subjectId,
      subjectName: syllabus.subjectName,

      modules: syllabus.modules.map((module) => ({

        id: module.id,
        name: module.name,

        topics: module.topics.map((topic) => ({

          id: topic.id,
          name: topic.name,

        })).sort((a, b) =>
          a.id.localeCompare(b.id)
        ),

      })).sort((a, b) =>
        a.id.localeCompare(b.id)
      ),
    };
  }

  return (
    JSON.stringify(normalize(first)) ===
    JSON.stringify(normalize(second))
  );
}
