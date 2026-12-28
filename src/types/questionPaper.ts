
export type ExaminationType =
  | "mid-1"
  | "mid-2"
  | "internal"
  | "semester"
  | "supplementary"
  | "model"
  | "other";

export type PaperAnalysisStatus =
  | "pending"
  | "extracting"
  | "analyzing"
  | "completed"
  | "failed";

export type QuestionType =
  | "short-answer"
  | "long-answer"
  | "multiple-choice"
  | "numerical"
  | "programming"
  | "diagram"
  | "other";

export type QuestionPriority =
  | "low"
  | "medium"
  | "high";

export interface QuestionPaper {

  id: string;

  userId: string;

  subjectId: string;

  subjectName: string;

  title: string;

  examinationType: ExaminationType;

  year: number;

  semester: number;

  totalMarks: number | null;

  durationMinutes: number | null;

  fileName: string;

  storagePath: string;

  fileSize: number;

  analysisStatus: PaperAnalysisStatus;
  mappingStatus?:
  | "pending"
  | "mapping"
  | "completed"
  | "failed";

mappingLock?: {
  runId: string;
  expiresAt: number;
} | null;

mappingError?: string | null;

mappingRunId?: string;

extractionRunId?: string;

mappedAt?: string | null;

mappingCoverage?: number;

syllabusCoverage?: number;
remappingStatus?:
  | "pending"
  | "remapping"
  | "completed"
  | "failed";

remappingLock?: {
  runId: string;
  expiresAt: number;
} | null;

remappingError?: string | null;

lastRemappedAt?: string | null;

  questionCount: number;

  analyzedAt: string | null;

  createdAt: string;

  updatedAt: string;
}

export interface QuestionPaperInput {

  subjectId: string;

  subjectName: string;

  title: string;

  examinationType: ExaminationType;

  year: number;

  semester: number;

  totalMarks: number | null;

  durationMinutes: number | null;
}

export interface ExtractedQuestion {

  id: string;

  paperId: string;

  questionNumber: string;

  section: string | null;

  questionText: string;

  questionType: QuestionType;

  marks: number | null;

  moduleId: string | null;

  moduleName: string | null;

  topicId: string | null;

  topicName: string | null;

  sourcePage: number | null;

  isOptional: boolean;

  createdAt: string;
}

export interface RepeatedQuestion {

  id: string;

  subjectId: string;

  representativeQuestion: string;

  relatedQuestionIds: string[];

  paperIds: string[];

  examinationYears: number[];

  frequency: number;

  priority: QuestionPriority;
}

export interface ModuleMarksDistribution {

  moduleId: string | null;

  moduleName: string;

  questionCount: number;

  totalMarks: number;
}

export interface QuestionPaperAnalysis {

  paperId: string;

  subjectId: string;

  summary: string;

  extractedQuestionCount: number;

  moduleDistribution:
    ModuleMarksDistribution[];

  importantQuestionIds: string[];

  unmappedQuestionIds: string[];

  warnings: string[];

  analyzedAt: string;
}

export interface QuestionAnswer {

  questionId: string;

  paperId: string;

  answer: string;

  marks: number | null;

  keyPoints: string[];

  generatedAt: string;
}
