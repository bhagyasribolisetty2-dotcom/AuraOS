
export type DSADifficulty =
  | "easy"
  | "medium"
  | "hard";

export type DSALevel =
  | "foundation"
  | "beginner"
  | "intermediate"
  | "advanced"
  | "professional";

export interface DSAConcept {
  id: string;
  title: string;
  description: string;
  difficulty: DSADifficulty;
  estimatedMinutes: number;
  prerequisites: string[];
  youtubeQuery: string;
}

export interface DSATopic {
  id: string;
  title: string;
  description: string;
  concepts: DSAConcept[];
}

export interface DSAModule {
  id: string;
  title: string;
  description: string;
  level: DSALevel;
  color: string;
  topics: DSATopic[];
}

export interface DSAProblem {
  id: string;
  title: string;
  slug: string;
  difficulty: DSADifficulty;
  topicIds: string[];
  url: string;
}

export interface DSAProgress {
  started: boolean;
  completedConceptIds: string[];
  currentConceptId: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  completedAt: string | null;
}

export interface DSAProblemProgress {
  problemId: string;
  solved: boolean;
  bookmarked: boolean;
  revisionRequired: boolean;
  attempts: number;
  solvedAt: string | null;
  updatedAt: string;
}

export interface DSADailyChallenge {
  date: string;
  easyProblemId: string;
  mediumProblemId: string;
  hardProblemId: string;
  completedProblemIds: string[];
}

export type DSALearningTab =
  | "learn"
  | "notes"
  | "examples"
  | "visual"
  | "mindmap"
  | "cards"
  | "complexity"
  | "patterns"
  | "problems"
  | "videos"
  | "practice"
  | "quiz"
  | "revision"
  | "tutor";
