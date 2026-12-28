
export type ProgrammingLanguageId =
  | "python"
  | "java"
  | "c"
  | "cpp"
  | "javascript"
  | "typescript"
  | "html"
  | "css"
  | "sql";

export type ProgrammingDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "professional";

export interface ProgrammingTopic {
  id: string;
  title: string;
  description: string;
  difficulty: ProgrammingDifficulty;
  estimatedMinutes: number;
  prerequisites: string[];
  youtubeQuery: string;
}

export interface ProgrammingModule {
  id: string;
  title: string;
  description: string;
  difficulty: ProgrammingDifficulty;
  topics: ProgrammingTopic[];
}

export interface ProgrammingLanguage {
  id: ProgrammingLanguageId;
  name: string;
  symbol: string;
  description: string;
  color: string;
  modules: ProgrammingModule[];
}

export interface ProgrammingProgress {
  languageId: ProgrammingLanguageId;
  started: boolean;
  completedTopicIds: string[];
  currentTopicId: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  completedAt: string | null;
}

export interface ProgrammingVideo {
  id: string;
  title: string;
  description: string;
  channelTitle: string;
  thumbnail: string;
  publishedAt: string;
  videoUrl: string;
  embeddable: boolean;
}

export interface ProgrammingVideoProgress {
  videoId: string;
  languageId: ProgrammingLanguageId;
  topicId: string;
  watched: boolean;
  bookmarked: boolean;
}

export type ProgrammingLearningTab =
  | "learn"
  | "notes"
  | "examples"
  | "visual"
  | "mindmap"
  | "cards"
  | "videos"
  | "practice"
  | "quiz"
  | "interview"
  | "revision"
  | "tutor";
