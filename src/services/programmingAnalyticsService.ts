
import {
  collection,
  getDocs,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  programmingLanguages,
} from "../data/programmingRoadmaps";

export interface LanguageAnalytics {
  id: string;
  name: string;
  symbol: string;
  color: string;

  started: boolean;

  totalConcepts: number;
  completedConcepts: number;
  percentage: number;

  currentTopicId: string | null;
  currentTopicTitle: string | null;
  currentModuleTitle: string | null;

  totalChallenges: number;
  completedChallenges: number;

  interviewQuestions: number;
  preparedQuestions: number;
  interviewBookmarks: number;

  watchedVideos: number;
  bookmarkedVideos: number;
}

export interface ProgrammingAnalyticsData {
  totalLanguages: number;
  startedLanguages: number;
  completedLanguages: number;

  totalConcepts: number;
  completedConcepts: number;

  totalChallenges: number;
  completedChallenges: number;

  interviewQuestions: number;
  preparedQuestions: number;
  interviewBookmarks: number;

  watchedVideos: number;
  bookmarkedVideos: number;

  languages: LanguageAnalytics[];
  loadedAt: string;
}

function calculatePercentage(
  completed: number,
  total: number
): number {
  return total > 0
    ? Math.round((completed / total) * 100)
    : 0;
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string =>
          typeof item === "string"
      )
    : [];
}

function ensureCurrentUser(userId: string) {
  if (auth.currentUser?.uid !== userId) {
    throw new Error(
      "Your account has changed. Please reload analytics."
    );
  }
}

// LOAD ALL PROGRAMMING ANALYTICS

export async function getProgrammingAnalytics():
  Promise<ProgrammingAnalyticsData> {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const userId = user.uid;

  // LOAD MAIN FIRESTORE COLLECTIONS

  const [
    progressSnapshot,
    practiceSnapshot,
    interviewSnapshot,
  ] = await Promise.all([

    getDocs(
      collection(
        db,
        "users",
        userId,
        "programmingProgress"
      )
    ),

    getDocs(
      collection(
        db,
        "users",
        userId,
        "programmingPractice"
      )
    ),

    getDocs(
      collection(
        db,
        "users",
        userId,
        "programmingInterviews"
      )
    ),

  ]);

  ensureCurrentUser(userId);

  const progressMap = new Map(
    progressSnapshot.docs.map(
      (item) => [item.id, item.data()]
    )
  );

  // PREPARE INDIVIDUAL LANGUAGE STATISTICS

  const languages: LanguageAnalytics[] =
    programmingLanguages.map((language) => {

      const topics = language.modules.flatMap(
        (module) => module.topics
      );

      const progress =
        progressMap.get(language.id);

      const completedIds = new Set(
        getStringArray(
          progress?.completedTopicIds
        )
      );

      const completedConcepts = topics.filter(
        (topic) => completedIds.has(topic.id)
      ).length;

      const currentTopic = topics.find(
        (topic) => !completedIds.has(topic.id)
      );

      const currentModule = language.modules.find(
        (module) =>
          module.topics.some(
            (topic) =>
              topic.id === currentTopic?.id
          )
      );

      return {
        id: language.id,
        name: language.name,
        symbol: language.symbol,
        color: language.color,

        started: progress?.started === true,

        totalConcepts: topics.length,

        completedConcepts,

        percentage: calculatePercentage(
          completedConcepts,
          topics.length
        ),

        currentTopicId: currentTopic?.id ?? null,

        currentTopicTitle:
          currentTopic?.title ?? null,

        currentModuleTitle:
          currentModule?.title ?? null,

        totalChallenges: 0,
        completedChallenges: 0,

        interviewQuestions: 0,
        preparedQuestions: 0,
        interviewBookmarks: 0,

        watchedVideos: 0,
        bookmarkedVideos: 0,
      };
    });

  const languageMap = new Map(
    languages.map(
      (language) => [language.id, language]
    )
  );

  // CODING PRACTICE ANALYTICS

  practiceSnapshot.forEach((document) => {

    const data = document.data();

    const language = languageMap.get(
      data.languageId
    );

    if (!language || !data.challenge) {
      return;
    }

    language.totalChallenges += 1;

    if (data.completed === true) {
      language.completedChallenges += 1;
    }
  });

  // INTERVIEW PREPARATION ANALYTICS

  interviewSnapshot.forEach((document) => {

    const data = document.data();

    const language = languageMap.get(
      data.languageId
    );

    if (
      !language ||
      !Array.isArray(data.questions)
    ) {
      return;
    }

    const questionIds = new Set<string>();

    for (const question of data.questions) {
      if (typeof question?.id === "string") {
        questionIds.add(question.id);
      }
    }

    const preparedIds = new Set(
      getStringArray(data.preparedIds)
    );

    const bookmarkedIds = new Set(
      getStringArray(data.bookmarkedIds)
    );

    language.interviewQuestions +=
      questionIds.size;

    language.preparedQuestions +=
      [...preparedIds].filter(
        (id) => questionIds.has(id)
      ).length;

    language.interviewBookmarks +=
      [...bookmarkedIds].filter(
        (id) => questionIds.has(id)
      ).length;
  });

  // PREPARE VIDEO PROGRESS QUERIES
  //
  // Existing video documents are stored inside
  // individual topic subcollections.
  // Read only accessible concepts.

  const videoQueries: {
    languageId: string;
    topicId: string;
  }[] = [];

  for (const language of programmingLanguages) {

    const progress =
      progressMap.get(language.id);

    if (progress?.started !== true) {
      continue;
    }

    const completedIds = new Set(
      getStringArray(
        progress.completedTopicIds
      )
    );

    const topics = language.modules.flatMap(
      (module) => module.topics
    );

    const currentTopic = topics.find(
      (topic) => !completedIds.has(topic.id)
    );

    for (const topic of topics) {

      if (
        completedIds.has(topic.id) ||
        topic.id === currentTopic?.id
      ) {
        videoQueries.push({
          languageId: language.id,
          topicId: topic.id,
        });
      }
    }
  }

  // LOAD VIDEO PROGRESS IN SMALL BATCHES

  const BATCH_SIZE = 10;

  for (
    let index = 0;
    index < videoQueries.length;
    index += BATCH_SIZE
  ) {

    ensureCurrentUser(userId);

    const batch = videoQueries.slice(
      index,
      index + BATCH_SIZE
    );

    await Promise.all(
      batch.map(async (item) => {

        const topicKey = encodeURIComponent(
          JSON.stringify([
            item.languageId,
            item.topicId,
          ])
        );

        const snapshot = await getDocs(
          collection(
            db,
            "users",
            userId,
            "programmingVideoProgress",
            topicKey,
            "videos"
          )
        );

        const language = languageMap.get(
          item.languageId
        );

        if (!language) return;

        snapshot.forEach((document) => {

          const data = document.data();

          if (data.watched === true) {
            language.watchedVideos += 1;
          }

          if (data.bookmarked === true) {
            language.bookmarkedVideos += 1;
          }
        });
      })
    );
  }

  ensureCurrentUser(userId);

  // CALCULATE TOTALS

  const sum = (
    field:
      | "totalConcepts"
      | "completedConcepts"
      | "totalChallenges"
      | "completedChallenges"
      | "interviewQuestions"
      | "preparedQuestions"
      | "interviewBookmarks"
      | "watchedVideos"
      | "bookmarkedVideos"
  ) => languages.reduce(
    (total, language) =>
      total + language[field],
    0
  );

  return {

    totalLanguages: languages.length,

    startedLanguages: languages.filter(
      (language) => language.started
    ).length,

    completedLanguages: languages.filter(
      (language) =>
        language.started &&
        language.totalConcepts > 0 &&
        language.completedConcepts ===
          language.totalConcepts
    ).length,

    totalConcepts:
      sum("totalConcepts"),

    completedConcepts:
      sum("completedConcepts"),

    totalChallenges:
      sum("totalChallenges"),

    completedChallenges:
      sum("completedChallenges"),

    interviewQuestions:
      sum("interviewQuestions"),

    preparedQuestions:
      sum("preparedQuestions"),

    interviewBookmarks:
      sum("interviewBookmarks"),

    watchedVideos:
      sum("watchedVideos"),

    bookmarkedVideos:
      sum("bookmarkedVideos"),

    languages,

    loadedAt: new Date().toISOString(),
  };
}
