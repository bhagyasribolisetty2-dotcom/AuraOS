
import type {
  DSADifficulty,
  DSAProblem,
  DSALevel,
} from "./dsa";

export type AdaptiveTargetType =
  | "learning"
  | "practice"
  | "mixed";

export type AdaptiveQuestionPurpose =
  | "current-learning"
  | "previous-learning"
  | "revision"
  | "skill-improvement";

export interface ProblemPrerequisite {
  problemId: string;
  requiredTopicIds: string[];
  requiredConceptIds: string[];
}

export interface StudentDSAReadiness {
  started: boolean;
  currentConceptId: string | null;
  currentTopicId: string | null;
  currentLevel: DSALevel;
  completedConceptIds: string[];
  completedTopicIds: string[];
  completedConceptCount: number;
  totalConceptCount: number;
  progressPercentage: number;
  allowedDifficulties: DSADifficulty[];
}

export interface EligibleDSAProblem {
  problem: DSAProblem;
  purpose: AdaptiveQuestionPurpose;
  solved: boolean;
  revisionRequired: boolean;
  priority: number;
}

export interface AdaptiveLearningTask {
  conceptId: string;
  topicId: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface AdaptivePracticeTask {
  problemId: string;
  title: string;
  difficulty: DSADifficulty;
  url: string;
  purpose: AdaptiveQuestionPurpose;
  completed: boolean;
}


export interface AdaptiveDailyTarget {
  version: number;
  date: string;
  type: AdaptiveTargetType;

  learningTasks: AdaptiveLearningTask[];
  practiceTasks: AdaptivePracticeTask[];

  totalTasks: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

