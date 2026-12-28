
export interface Topic {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  completedAt?: string;
  notes?: string;
}

export interface SubjectModule {
  id: string;
  title: string;
  topics: Topic[];
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  credits: number;
  semester: string;
  description: string;
  color: string;
  modules: SubjectModule[];
  syllabusText: string;
  syllabusFileName: string;
  createdAt: string;
  updatedAt: string;
}

export type SubjectInput = Omit<
  Subject,
  "id" | "createdAt" | "updatedAt"
>;

export interface SubjectProgress {
  totalTopics: number;
  completedTopics: number;
  percentage: number;
  totalModules: number;
  completedModules: number;
}

export function calculateSubjectProgress(
  subject: Subject
): SubjectProgress {
  const totalTopics = subject.modules.reduce(
    (total, module) => total + module.topics.length,
    0
  );

  const completedTopics = subject.modules.reduce(
    (total, module) =>
      total +
      module.topics.filter((topic) => topic.completed).length,
    0
  );

  const completedModules = subject.modules.filter(
    (module) =>
      module.topics.length > 0 &&
      module.topics.every((topic) => topic.completed)
  ).length;

  return {
    totalTopics,
    completedTopics,
    percentage:
      totalTopics === 0
        ? 0
        : Math.round((completedTopics / totalTopics) * 100),
    totalModules: subject.modules.length,
    completedModules,
  };
}
