
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import type { Subject } from "../types/subject";

export interface SubjectAnalytics {
  id: string;
  name: string;
  totalTopics: number;
  completedTopics: number;
  progress: number;
}

export interface QuizHistoryItem {
  attempt: string;
  score: number;
  topic: string;
  subject: string;
  date: string;
}

export interface WeakTopic {
  subjectId: string;
  moduleId: string;
  topicId: string;
  subject: string;
  topic: string;
  averageScore: number;
  attempts: number;
}

export interface LearningAnalyticsData {
  totalSubjects: number;
  totalModules: number;
  totalTopics: number;
  completedTopics: number;
  syllabusProgress: number;

  totalFlashcards: number;
  masteredFlashcards: number;
  flashcardProgress: number;

  totalQuizAttempts: number;
  averageQuizScore: number;
  highestQuizScore: number;

  totalGeneratedMaterials: number;

  subjectProgress: SubjectAnalytics[];
  quizHistory: QuizHistoryItem[];
  weakTopics: WeakTopic[];

  materialBreakdown: {
    name: string;
    count: number;
  }[];
}

const materialNames: Record<string, string> = {
  overview: "Overview",
  notes: "Notes",
  cards: "Flashcards",
  visual: "Visual Cards",
  mindmap: "Mind Maps",
  examples: "Examples",
  quiz: "Quizzes",
  revision: "Revision",
};

function percentage(
  value: number,
  total: number
): number {
  return total > 0
    ? Math.round((value / total) * 100)
    : 0;
}

function topicKey(
  subjectId: string,
  moduleId: string,
  topicId: string
) {
  return JSON.stringify([
    subjectId,
    moduleId,
    topicId,
  ]);
}

function validNumber(value: unknown): number {
  return typeof value === "number" &&
    Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

export async function getLearningAnalytics():
  Promise<LearningAnalyticsData> {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in to access learning analytics."
    );
  }

  const uid = user.uid;

  const [
    subjectsSnapshot,
    flashcardsSnapshot,
    quizStatsSnapshot,
    quizAttemptsSnapshot,
    materialsSnapshot,
  ] = await Promise.all([

    getDocs(
      collection(db, "users", uid, "subjects")
    ),

    getDocs(
      collection(db, "users", uid, "flashcardProgress")
    ),

    getDocs(
      collection(db, "users", uid, "quizStatistics")
    ),

    getDocs(
      query(
        collection(db, "users", uid, "quizAttempts"),
        orderBy("completedAt", "desc"),
        limit(30)
      )
    ),

    getDocs(
      collection(db, "users", uid, "aiLearningContent")
    ),
  ]);

  if (auth.currentUser?.uid !== uid) {
    throw new Error("Your account has changed.");
  }

  const subjects = subjectsSnapshot.docs.map(
    (document) => ({
      ...document.data(),
      id: document.id,
    } as Subject)
  );

  let totalModules = 0;
  let totalTopics = 0;
  let completedTopics = 0;

  const topicLookup = new Map<
    string,
    {
      subject: string;
      topic: string;
    }
  >();

  // SUBJECT AND SYLLABUS ANALYTICS

  const subjectProgress = subjects.map((subject) => {

    let subjectTotal = 0;
    let subjectCompleted = 0;

    const modules = subject.modules || [];

    totalModules += modules.length;

    modules.forEach((module) => {
      const topics = module.topics || [];

      topics.forEach((topic) => {
        subjectTotal++;

        if (topic.completed) {
          subjectCompleted++;
        }

        topicLookup.set(
          topicKey(
            subject.id,
            module.id,
            topic.id
          ),
          {
            subject: subject.name,
            topic: topic.title,
          }
        );
      });
    });

    totalTopics += subjectTotal;
    completedTopics += subjectCompleted;

    return {
      id: subject.id,
      name: subject.name,
      totalTopics: subjectTotal,
      completedTopics: subjectCompleted,
      progress: percentage(
        subjectCompleted,
        subjectTotal
      ),
    };
  });

  // GENERATED MATERIAL ANALYTICS

  const materialCounts: Record<string, number> = {};

  const currentFlashcardSets = new Map<string, string>();

  let totalGeneratedMaterials = 0;

  materialsSnapshot.docs.forEach((document) => {
    const data = document.data();

    const key = topicKey(
      data.subjectId,
      data.moduleId,
      data.topicId
    );

    if (!topicLookup.has(key)) return;

    if (typeof data.content !== "string") return;

    totalGeneratedMaterials++;

    materialCounts[data.type] =
      (materialCounts[data.type] || 0) + 1;

    if (data.type === "cards") {
      currentFlashcardSets.set(
        key,
        data.generatedAt
      );
    }
  });

  // FLASHCARD MASTERY ANALYTICS

  let totalFlashcards = 0;
  let masteredFlashcards = 0;

  flashcardsSnapshot.docs.forEach((document) => {
    const data = document.data();

    const key = topicKey(
      data.subjectId,
      data.moduleId,
      data.topicId
    );

    if (!topicLookup.has(key)) return;

    // Ignore outdated regenerated flashcard sets.

    if (
      currentFlashcardSets.get(key) !==
      data.generatedAt
    ) {
      return;
    }

    const count = validNumber(data.totalCards);

    const mastered = Array.isArray(data.mastered)
      ? new Set(
          data.mastered.filter(
            (index: unknown) =>
              typeof index === "number" &&
              Number.isInteger(index) &&
              index >= 0 &&
              index < count
          )
        ).size
      : 0;

    totalFlashcards += count;
    masteredFlashcards += mastered;
  });

  // QUIZ PERFORMANCE ANALYTICS

  let totalQuizAttempts = 0;
  let totalAccuracy = 0;
  let highestQuizScore = 0;

  const topicStatistics = new Map<
    string,
    {
      subjectId: string;
      moduleId: string;
      topicId: string;
      attempts: number;
      accuracy: number;
    }
  >();

  quizStatsSnapshot.docs.forEach((document) => {
    const data = document.data();

    const key = topicKey(
      data.subjectId,
      data.moduleId,
      data.topicId
    );

    if (!topicLookup.has(key)) return;

    const attempts = validNumber(data.totalAttempts);

    const accuracy = Math.min(
      attempts * 100,
      validNumber(data.totalAccuracy)
    );

    totalQuizAttempts += attempts;
    totalAccuracy += accuracy;

    highestQuizScore = Math.max(
      highestQuizScore,
      Math.min(100, validNumber(data.highestScore))
    );

    const existing = topicStatistics.get(key);

    topicStatistics.set(key, {
      subjectId: data.subjectId,
      moduleId: data.moduleId,
      topicId: data.topicId,
      attempts: (existing?.attempts || 0) + attempts,
      accuracy: (existing?.accuracy || 0) + accuracy,
    });
  });

  // WEAK TOPIC IDENTIFICATION

  const weakTopics: WeakTopic[] = [];

  topicStatistics.forEach((item, key) => {
    if (!item.attempts) return;

    const names = topicLookup.get(key);

    if (!names) return;

    const averageScore = Math.round(
      item.accuracy / item.attempts
    );

    if (averageScore < 70) {
      weakTopics.push({
        subjectId: item.subjectId,
        moduleId: item.moduleId,
        topicId: item.topicId,
        subject: names.subject,
        topic: names.topic,
        averageScore,
        attempts: item.attempts,
      });
    }
  });

  weakTopics.sort(
    (a, b) => a.averageScore - b.averageScore
  );

  // RECENT QUIZ HISTORY

  const quizHistory = quizAttemptsSnapshot.docs
    .map((document) => document.data())
    .filter((data) =>
      topicLookup.has(
        topicKey(
          data.subjectId,
          data.moduleId,
          data.topicId
        )
      )
    )
    .reverse()
    .map((data, index) => {
      const names = topicLookup.get(
        topicKey(
          data.subjectId,
          data.moduleId,
          data.topicId
        )
      );

      const date = data.completedAt?.toDate?.();

      return {
        attempt: `#${index + 1}`,
        score: Math.min(
          100,
          validNumber(data.accuracy)
        ),
        subject: names?.subject || "Unknown subject",
        topic: names?.topic || "Unknown topic",
        date: date
          ? date.toLocaleDateString()
          : "",
      };
    });

  return {
    totalSubjects: subjects.length,
    totalModules,
    totalTopics,
    completedTopics,

    syllabusProgress: percentage(
      completedTopics,
      totalTopics
    ),

    totalFlashcards,
    masteredFlashcards,

    flashcardProgress: percentage(
      masteredFlashcards,
      totalFlashcards
    ),

    totalQuizAttempts,

    averageQuizScore: totalQuizAttempts
      ? Math.round(
          totalAccuracy / totalQuizAttempts
        )
      : 0,

    highestQuizScore,
    totalGeneratedMaterials,

    subjectProgress,
    quizHistory,
    weakTopics,

    materialBreakdown: Object.entries(
      materialNames
    ).map(([type, name]) => ({
      name,
      count: materialCounts[type] || 0,
    })),
  };
}
