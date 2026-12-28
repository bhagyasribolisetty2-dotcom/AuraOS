
import type {
  QuestionOccurrence,
  RepetitionType,
  RepeatedAnalysisSource,
} from "./repeatedQuestion";

// ========================================
// IMPORTANCE CLASSIFICATION
// ========================================

export type ImportancePriority =
  | "very-high"
  | "high"
  | "medium"
  | "low";

// ========================================
// QUESTION ORIGIN
// ========================================

export type ImportantQuestionSource =
  | "repeated"
  | "individual";

// ========================================
// PREPARATION STATUS
// ========================================

export type QuestionPreparationStatus =
  | "not-started"
  | "learning"
  | "revision-required"
  | "completed";

// ========================================
// ANALYSIS STATUS
// ========================================

export type ImportantQuestionAnalysisStatus =
  | "pending"
  | "analyzing"
  | "completed"
  | "failed";

// ========================================
// MARKS CLASSIFICATION
// ========================================

export type ImportantQuestionMarksCategory =
  | "short-answer"
  | "medium-answer"
  | "long-answer"
  | "unknown";

// ========================================
// SCORING WEIGHTS
// ========================================

export interface ImportanceWeights {

  repetitionFrequency: number;

  marksWeightage: number;

  recency: number;

  topicCoverage: number;

  moduleFrequency: number;
}

// ========================================
// INDIVIDUAL FACTOR SCORES
// ========================================

export interface ImportanceFactors {

  repetitionFrequency: number | null;

  marksWeightage: number | null;

  recency: number | null;

  topicCoverage: number | null;

  moduleFrequency: number | null;
}

// ========================================
// SCORING CONFIGURATION
// ========================================

export interface ImportanceScoringConfig {

  weights: ImportanceWeights;

  veryHighThreshold: number;

  highThreshold: number;

  mediumThreshold: number;

  shortAnswerMaximumMarks: number;

  mediumAnswerMaximumMarks: number;
}

// ========================================
// WEIGHTED SCORING BREAKDOWN
// ========================================

export interface ImportanceScoreBreakdown {

  factors: ImportanceFactors;

  weights: ImportanceWeights;

  effectiveWeights: ImportanceWeights;

  weightedScores: ImportanceFactors;

  finalScore: number | null;

  evidenceCoverage: number;

  priority: ImportancePriority | null;

  missingFactors: string[];

  explanation: string[];
}

// ========================================
// IMPORTANT QUESTION
// ========================================

export interface ImportantQuestion {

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

  marksCategory: ImportantQuestionMarksCategory;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  importanceScore: number | null;

  priority: ImportancePriority | null;

  scoreBreakdown: ImportanceScoreBreakdown;

  requiresReview: boolean;

  explanation: string;

  generatedAt: string;
}

// ========================================
// PREPARATION PROGRESS
// ========================================

export interface ImportantQuestionPreparation {

  importantQuestionId: string;

  subjectId: string;

  status: QuestionPreparationStatus;

  bookmarked: boolean;

  revisionCount: number;

  lastStudiedAt: string | null;

  nextRevisionAt: string | null;

  completedAt: string | null;

  personalNotes: string;

  updatedAt: string;
}

// ========================================
// MODULE STATISTICS
// ========================================

export interface ImportantModuleStatistics {

  moduleId: string | null;

  moduleName: string;

  totalQuestions: number;

  veryHighPriorityQuestions: number;

  highPriorityQuestions: number;

  mediumPriorityQuestions: number;

  lowPriorityQuestions: number;

  unscoredQuestions: number;

  averageImportanceScore: number | null;

  highestImportanceScore: number | null;

  totalKnownMarks: number;

  uniquePaperCount: number;

  questionsRequiringReview: number;
}

// ========================================
// TOPIC STATISTICS
// ========================================

export interface ImportantTopicStatistics {

  moduleId: string | null;

  topicId: string | null;

  topicName: string;

  totalQuestions: number;

  uniquePaperCount: number;

  averageImportanceScore: number | null;

  highestImportanceScore: number | null;

  highPriorityQuestions: number;
}

// ========================================
// OVERALL ANALYTICS
// ========================================

export interface ImportantQuestionStatistics {

  totalPapers: number;

  totalSourceQuestions: number;

  totalImportantQuestions: number;

  repeatedImportantQuestions: number;

  individualImportantQuestions: number;

  veryHighPriorityQuestions: number;

  highPriorityQuestions: number;

  mediumPriorityQuestions: number;

  lowPriorityQuestions: number;

  unscoredQuestions: number;

  shortAnswerQuestions: number;

  mediumAnswerQuestions: number;

  longAnswerQuestions: number;

  unknownMarksQuestions: number;

  averageImportanceScore: number | null;

  highestImportanceScore: number | null;

  questionsRequiringReview: number;

  earliestYear: number | null;

  latestYear: number | null;
}

// ========================================
// PREPARATION ANALYTICS
// ========================================

export interface ImportantQuestionPreparationStatistics {

  totalQuestions: number;

  notStartedQuestions: number;

  learningQuestions: number;

  revisionRequiredQuestions: number;

  completedQuestions: number;

  bookmarkedQuestions: number;

  completedHighPriorityQuestions: number;

  pendingHighPriorityQuestions: number;

  completionPercentage: number;

  revisionDueQuestions: number;
}

// ========================================
// ANALYSIS PROGRESS
// ========================================

export type ImportantQuestionAnalysisStage =
  | "loading"
  | "validating"
  | "preparing"
  | "calculating-frequency"
  | "calculating-marks"
  | "calculating-recency"
  | "calculating-coverage"
  | "scoring"
  | "ranking"
  | "calculating-statistics"
  | "saving"
  | "completed";

export interface ImportantQuestionAnalysisProgress {

  stage: ImportantQuestionAnalysisStage;

  percentage: number;

  processedQuestions: number;

  totalQuestions: number;

  message: string;
}

// ========================================
// SOURCE ANALYSIS REFERENCE
// ========================================

export interface ImportantQuestionAnalysisSource {

  repeatedAnalysisId: string | null;

  repeatedAnalysisVersion: string | null;

  repeatedAnalysisTimestamp: string | null;

  papers: RepeatedAnalysisSource[];

  syllabusUpdatedAt: string | null;
}

// ========================================
// FINAL ANALYSIS RESULT
// ========================================

export interface ImportantQuestionAnalysisResult {

  id: string;

  subjectId: string;

  subjectName: string;

  questions: ImportantQuestion[];

  statistics: ImportantQuestionStatistics;

  moduleStatistics: ImportantModuleStatistics[];

  topicStatistics: ImportantTopicStatistics[];

  configuration: ImportanceScoringConfig;

  source: ImportantQuestionAnalysisSource;

  warnings: string[];

  analyzedAt: string;

  algorithmVersion: string;
}

// ========================================
// DEFAULT SCORING CONFIGURATION
// ========================================

export const DEFAULT_IMPORTANCE_CONFIG:
  ImportanceScoringConfig = {

    weights: {

      repetitionFrequency: 0.35,

      marksWeightage: 0.25,

      recency: 0.15,

      topicCoverage: 0.15,

      moduleFrequency: 0.10,
    },

    veryHighThreshold: 80,

    highThreshold: 60,

    mediumThreshold: 40,

    shortAnswerMaximumMarks: 3,

    mediumAnswerMaximumMarks: 6,
  };

// ========================================
// AI-GENERATED IMPORTANT QUESTION ANSWERS
// ========================================

export interface ImportantQuestionAnswerRequest {
  subject: string;
  questionText: string;
  marks: number | null;
  moduleName: string | null;
  topicName: string | null;
}

export interface ImportantQuestionAnswerResponse {
  success: boolean;
  answer: string;
  keyPoints: string[];
  marks: number | null;
  generatedAt: string;
}

export interface ImportantQuestionAnswer {
  stableAnswerKey: string;
  subjectId: string;
  questionText: string;
  normalizedQuestionText: string;
  sourceOccurrenceIds: string[];
  answer: string;
  keyPoints: string[];
  marks: number | null;
  generatedAt: string;
  updatedAt: string;
}
