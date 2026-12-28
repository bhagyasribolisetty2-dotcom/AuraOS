
export type RepetitionType =
  | "exact"
  | "semantic"
  | "numerical-pattern";

export type SimilarityConfidence =
  | "high"
  | "medium"
  | "low";

export type RepetitionPriority =
  | "high"
  | "medium"
  | "low";

export type RepeatedAnalysisStatus =
  | "pending"
  | "analyzing"
  | "completed"
  | "failed";

// ========================================
// QUESTION SOURCE
// ========================================

export interface QuestionOccurrence {
  id: string;

  questionId: string;

  paperId: string;

  paperTitle: string;

  subjectId: string;

  examinationType: string;

  year: number;

  semester: number;

  examinationSetId: string | null;

  questionNumber: string;

  questionText: string;

  normalizedText: string;

  marks: number | null;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  sourcePage: number | null;

  isOptional: boolean;

  extractionRunId: string;

  mappingRunId: string | null;
}

// ========================================
// QUESTION SIMILARITY
// ========================================

export interface QuestionSimilarity {

  firstQuestionId: string;

  secondQuestionId: string;

  exactMatch: boolean;

  tokenSimilarity: number;

  phraseSimilarity: number;

  combinedScore: number;

  numericalPatternMatch: boolean;

  requiresVerification: boolean;
}

// ========================================
// SIMILARITY CANDIDATE
// ========================================

export interface SimilarityCandidate {

  firstQuestion: QuestionOccurrence;

  secondQuestion: QuestionOccurrence;

  similarity: QuestionSimilarity;
}

// ========================================
// AI VERIFICATION
// ========================================

export interface SemanticVerification {

  firstQuestionId: string;

  secondQuestionId: string;

  isRepeated: boolean;

  repetitionType: RepetitionType | null;

  confidence: SimilarityConfidence;

  explanation: string;

  requiresReview: boolean;
}

// ========================================
// REPEATED QUESTION GROUP
// ========================================

export interface RepeatedQuestionGroup {

  id: string;

  subjectId: string;

  representativeQuestion: string;

  repetitionType: RepetitionType;

  confidence: SimilarityConfidence;

  priority: RepetitionPriority;

  occurrences: QuestionOccurrence[];

  occurrenceCount: number;

  uniquePaperCount: number;

  uniqueExaminationCount: number | null;

  examinationYears: number[];

  averageMarks: number | null;

  highestMarks: number | null;

  lowestMarks: number | null;

  totalKnownMarks: number;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  requiresReview: boolean;

  explanation: string;
}

// ========================================
// MODULE ANALYTICS
// ========================================

export interface ModuleRepetitionStatistics {

  moduleId: string | null;

  moduleName: string;

  repeatedQuestionGroups: number;

  totalOccurrences: number;

  numericalPatterns: number;

  totalKnownMarks: number;
}

// ========================================
// OVERALL STATISTICS
// ========================================

export interface RepeatedQuestionStatistics {

  totalPapers: number;

  totalQuestions: number;

  exactGroups: number;

  semanticGroups: number;

  numericalPatternGroups: number;

  totalRepeatedGroups: number;

  repeatedQuestions: number;

  uniqueQuestions: number;

  repetitionRate: number;

  highPriorityGroups: number;

  mediumPriorityGroups: number;

  lowPriorityGroups: number;

  groupsRequiringReview: number;

  earliestYear: number | null;

  latestYear: number | null;
}

// ========================================
// ANALYSIS PROGRESS
// ========================================

export type RepeatedAnalysisStage =
  | "loading"
  | "normalizing"
  | "exact-matching"
  | "similarity-matching"
  | "ai-verification"
  | "grouping"
  | "calculating"
  | "saving"
  | "completed";

export interface RepeatedAnalysisProgress {

  stage: RepeatedAnalysisStage;

  percentage: number;

  processedQuestions: number;

  totalQuestions: number;

  message: string;
}

// ========================================
// SOURCE SNAPSHOT
// ========================================

export interface RepeatedAnalysisSource {

  paperId: string;

  extractionRunId: string;

  mappingRunId: string | null;

  questionCount: number;

  paperUpdatedAt: string;
}

// ========================================
// ANALYSIS RESULT
// ========================================

export interface RepeatedQuestionAnalysisResult {

  id: string;

  subjectId: string;

  subjectName: string;

  groups: RepeatedQuestionGroup[];

  statistics: RepeatedQuestionStatistics;

  moduleStatistics: ModuleRepetitionStatistics[];

  sources: RepeatedAnalysisSource[];

  warnings: string[];

  analyzedAt: string;

  algorithmVersion: string;
}
