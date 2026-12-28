
import {
  getDSAProgress,
  getDSAProblemProgress,
} from "./dsaService";

import {
  getDSAConcepts,
  getDSATopics,
  dsaModules,
} from "../data/dsaRoadmap";

import {
  dsaProblems,
} from "../data/dsaProblems";

import {
  getAchievementDashboard,
} from "./achievementHistoryService";

import { auth } from "./firebase";

import type {
  DSADifficulty,
} from "../types/dsa";

function percentage(
  completed: number,
  total: number
): number {

  return total > 0
    ? Math.round(completed / total * 100)
    : 0;
}

export async function getDSAAnalytics() {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const [
    progress,
    problemProgress,
    achievementData,
  ] = await Promise.all([
    getDSAProgress(),
    getDSAProblemProgress(),
    getAchievementDashboard(),
  ]);

  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }

  const allConcepts = getDSAConcepts();

  const validConceptIds = new Set(
    allConcepts.map((concept) => concept.id)
  );

  const completedIds = new Set(
    progress.completedConceptIds.filter(
      (id) => validConceptIds.has(id)
    )
  );

  const solvedProblems =
    dsaProblems.filter(
      (problem) =>
        problemProgress[problem.id]?.solved
    );

  const bookmarkedProblems =
    dsaProblems.filter(
      (problem) =>
        problemProgress[problem.id]?.bookmarked
    );

  const revisionProblems =
    dsaProblems.filter(
      (problem) =>
        problemProgress[problem.id]?.revisionRequired
    );

  // DIFFICULTY-WISE PERFORMANCE

  const difficulties:
    DSADifficulty[] = [
      "easy",
      "medium",
      "hard",
    ];

  const difficultyStats =
    difficulties.map((difficulty) => {

      const problems =
        dsaProblems.filter(
          (problem) =>
            problem.difficulty === difficulty
        );

      const solved =
        problems.filter(
          (problem) =>
            problemProgress[problem.id]?.solved
        ).length;

      return {
        difficulty,
        total: problems.length,
        solved,
        percentage: percentage(
          solved,
          problems.length
        ),
      };
    });

  // TOPIC-WISE PROGRESS

  const topicStats =
    getDSATopics().map((topic) => {

      const completed =
        topic.concepts.filter(
          (concept) =>
            completedIds.has(concept.id)
        ).length;

      const problems =
        dsaProblems.filter(
          (problem) =>
            problem.topicIds.includes(topic.id)
        );

      const solved =
        problems.filter(
          (problem) =>
            problemProgress[problem.id]?.solved
        ).length;

      return {
        id: topic.id,
        title: topic.title,
        completed,
        total: topic.concepts.length,
        percentage: percentage(
          completed,
          topic.concepts.length
        ),
        solvedProblems: solved,
        totalProblems: problems.length,
      };
    });

  // LEARNING LEVEL PROGRESS

  const levelStats =
    dsaModules.map((module) => {

      const concepts =
        module.topics.flatMap(
          (topic) => topic.concepts
        );

      const completed =
        concepts.filter(
          (concept) =>
            completedIds.has(concept.id)
        ).length;

      return {
        id: module.id,
        title: module.title,
        completed,
        total: concepts.length,
        percentage: percentage(
          completed,
          concepts.length
        ),
      };
    });

  const completedTopics =
    topicStats.filter(
      (topic) =>
        topic.total > 0 &&
        topic.completed === topic.total
    );

  const inProgressTopics =
    topicStats.filter(
      (topic) =>
        topic.completed > 0 &&
        topic.completed < topic.total
    );

  const nextConcept =
    allConcepts.find(
      (concept) =>
        concept.id === progress.currentConceptId
    ) ?? allConcepts.find(
      (concept) =>
        !completedIds.has(concept.id)
    );

  const totalEstimatedMinutes =
    allConcepts
      .filter(
        (concept) =>
          completedIds.has(concept.id)
      )
      .reduce(
        (total, concept) =>
          total + concept.estimatedMinutes,
        0
      );

  return {

    started: progress.started,

    totalConcepts: allConcepts.length,

    completedConcepts: completedIds.size,

    learningPercentage: percentage(
      completedIds.size,
      allConcepts.length
    ),

    totalTopics: topicStats.length,

    completedTopics,

    inProgressTopics,

    totalProblems: dsaProblems.length,

    solvedProblems,

    bookmarkedProblems,

    revisionProblems,

    difficultyStats,

    topicStats,

    levelStats,

    nextConcept,

    totalEstimatedMinutes,

    profile: achievementData.profile,

    weeklyActivity:
      achievementData.weeklyActivity,
  };
}

export type DSAAnalyticsData =
  Awaited<ReturnType<typeof getDSAAnalytics>>;
