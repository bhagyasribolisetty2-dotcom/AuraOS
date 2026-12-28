
import {
  getDSAProgress,
  getDSAProblemProgress,
} from "./dsaService";

import {
  analyzeStudentReadiness,
  selectAdaptiveQuestions,
} from "./adaptiveDSAService";

import {
  getDSATopics,
} from "../data/dsaRoadmap";
import {
  calculateDailyReward,
} from "./achievementService";

import {
  XP_REWARDS,
} from "../data/achievements";

import type {
  CelebrationData,
} from "../types/achievement";

import type {
  DSAProblemProgress,
} from "../types/dsa";

import {
  getTodayDate,
} from "./achievementService";

import {
  auth,
} from "./firebase";

import {
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "./firebase";

import {
  createRewardProfile,
  getRewardReference,
  getEffectiveStreak,
} from "./achievementService";

import { getDSAProblem } from "../data/dsaProblems";

import type {
  RewardProfile,
} from "../types/achievement";

import type {
  DailyChallengeRecord,
} from "./dsaDailyService";


import type {
  AdaptiveDailyTarget,
  AdaptiveLearningTask,
  AdaptivePracticeTask,
  AdaptiveTargetType,
} from "../types/adaptiveDSA";

export async function generateAdaptiveDailyTarget():
  Promise<AdaptiveDailyTarget> {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const [roadmapProgress, problemProgress] =
    await Promise.all([
      getDSAProgress(),
      getDSAProblemProgress(),
    ]);

  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }

  const readiness =
    analyzeStudentReadiness(
      roadmapProgress
    );

  const selectedQuestions =
    selectAdaptiveQuestions(
      readiness,
      problemProgress,
      3
    );

  const practiceTasks:
    AdaptivePracticeTask[] =

    selectedQuestions.map((item) => ({
      problemId: item.problem.id,
      title: item.problem.title,
      difficulty: item.problem.difficulty,
      url: item.problem.url,
      purpose: item.purpose,
      completed: false,
    }));

  // FILL EMPTY SLOTS WITH LEARNING TASKS

  const learningLimit =
    Math.max(
      0,
      3 - practiceTasks.length
    );

  const completedIds = new Set(
    readiness.completedConceptIds
  );

  const learningTasks:
    AdaptiveLearningTask[] = [];

  for (const topic of getDSATopics()) {

    for (const concept of topic.concepts) {

      if (
        learningTasks.length >= learningLimit
      ) {
        break;
      }

      if (completedIds.has(concept.id)) {
        continue;
      }

      learningTasks.push({
        conceptId: concept.id,
        topicId: topic.id,
        title: concept.title,
        estimatedMinutes:
          concept.estimatedMinutes,
        completed: false,
      });
    }

    if (
      learningTasks.length >= learningLimit
    ) {
      break;
    }
  }

  let type: AdaptiveTargetType;

  if (
    learningTasks.length > 0 &&
    practiceTasks.length > 0
  ) {
    type = "mixed";
  } else if (learningTasks.length > 0) {
    type = "learning";
  } else {
    type = "practice";
  }

  return {
    version: 2,
    date: getTodayDate(),
    type,
    learningTasks,
    practiceTasks,
    totalTasks:
      learningTasks.length +
      practiceTasks.length,
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  };
}

// =====================================
// SAVED ADAPTIVE TARGET RESULT
// =====================================

export interface AdaptiveTargetResult {
  target: AdaptiveDailyTarget;
  profile: RewardProfile;
  celebration?: CelebrationData | null;
  xpEarned?: number;
}

// =====================================
// LOAD OR CREATE TODAY'S TARGET
// =====================================

export async function getTodayAdaptiveTarget():
  Promise<AdaptiveTargetResult> {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const date = getTodayDate();

  const generated =
    await generateAdaptiveDailyTarget();

  if (
    auth.currentUser?.uid !== userId ||
    generated.date !== date
  ) {
    throw new Error(
      "Your session or daily date changed. Please refresh."
    );
  }

  const targetReference = doc(
    db,
    "users",
    userId,
    "adaptiveDailyTargets",
    date
  );

  const rewardReference =
    getRewardReference(userId);

  // Existing non-adaptive daily challenge

  const legacyReference = doc(
    db,
    "users",
    userId,
    "dsaDailyChallenges",
    date
  );

  return runTransaction(
    db,
    async (transaction) => {

      const targetSnapshot =
        await transaction.get(targetReference);

      const rewardSnapshot =
        await transaction.get(rewardReference);

      const legacySnapshot =
        await transaction.get(legacyReference);

      const profile: RewardProfile =
        rewardSnapshot.exists()
          ? {
              ...createRewardProfile(),
              ...rewardSnapshot.data(),
            }
          : createRewardProfile();

      const activeProfile: RewardProfile = {
        ...profile,
        currentStreak:
          getEffectiveStreak(profile, date),
      };

      // Reuse today's saved adaptive target

      if (targetSnapshot.exists()) {

        const target =
          targetSnapshot.data() as AdaptiveDailyTarget;

        return {
          target,
          profile: activeProfile,
        };
      }

      let target: AdaptiveDailyTarget =
        generated;

      // Preserve previously completed activities

      if (legacySnapshot.exists()) {

        const legacy =
          legacySnapshot.data() as DailyChallengeRecord;

        const completedPracticeTasks:
          AdaptivePracticeTask[] = [];

        for (const problemId of new Set(
          legacy.completedProblemIds ?? []
        )) {

          const problem =
            getDSAProblem(problemId);

          if (!problem) continue;

          completedPracticeTasks.push({
            problemId: problem.id,
            title: problem.title,
            difficulty: problem.difficulty,
            url: problem.url,
            purpose: "previous-learning",
            completed: true,
          });
        }

        // Keep already completed daily challenges

        if (legacy.completed) {

          target = {
            ...generated,
            type: "practice",
            learningTasks: [],
            practiceTasks: completedPracticeTasks,
            totalTasks:
              completedPracticeTasks.length,
            completed: true,
            completedAt: legacy.completedAt,
            createdAt: legacy.createdAt,
          };

        } else {

          // Preserve finished questions and
          // replace unfinished legacy questions

          const completedIds = new Set(
            completedPracticeTasks.map(
              (task) => task.problemId
            )
          );

          const remainingSlots = Math.max(
            0,
            3 - completedPracticeTasks.length
          );

          const newPracticeTasks =
            generated.practiceTasks
              .filter(
                (task) =>
                  !completedIds.has(task.problemId)
              )
              .slice(0, remainingSlots);

          const newLearningTasks =
            generated.learningTasks.slice(
              0,
              remainingSlots -
                newPracticeTasks.length
            );

          const practiceTasks = [
            ...completedPracticeTasks,
            ...newPracticeTasks,
          ];

          const learningTasks =
            newLearningTasks;

          const type: AdaptiveTargetType =
            learningTasks.length > 0
              ? practiceTasks.length > 0
                ? "mixed"
                : "learning"
              : "practice";

          target = {
            ...generated,
            type,
            learningTasks,
            practiceTasks,
            totalTasks:
              learningTasks.length +
              practiceTasks.length,
          };
        }
      }

      transaction.set(
        targetReference,
        {
          ...target,
          serverCreatedAt: serverTimestamp(),
        }
      );

      return {
        target,
        profile: activeProfile,
      };
    }
  );
}


// =====================================
// ADAPTIVE COMPLETION AND REWARD ENGINE
// =====================================

async function updateAdaptiveTarget(
  problemId?: string,
  expectedDate?: string
): Promise<AdaptiveTargetResult> {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const date = getTodayDate();

  if (expectedDate && expectedDate !== date) {
    throw new Error(
      "Today's challenge has changed. Please refresh."
    );
  }

  await getTodayAdaptiveTarget();

  if (
    auth.currentUser?.uid !== userId ||
    getTodayDate() !== date
  ) {
    throw new Error(
      "Your session has changed. Please refresh."
    );
  }

  const targetRef = doc(
    db,
    "users",
    userId,
    "adaptiveDailyTargets",
    date
  );

  const roadmapRef = doc(
    db,
    "users",
    userId,
    "dsaProgress",
    "roadmap"
  );

  const rewardRef =
    getRewardReference(userId);

  const dailyEventRef = doc(
    db,
    "users",
    userId,
    "rewardEvents",
    `dsa-daily-${date}`
  );

  return runTransaction(
    db,
    async (transaction) => {

      if (
        auth.currentUser?.uid !== userId ||
        getTodayDate() !== date
      ) {
        throw new Error(
          "Your session or daily date has changed."
        );
      }

      // READ SAVED DATA

      const targetSnapshot =
        await transaction.get(targetRef);

      const roadmapSnapshot =
        await transaction.get(roadmapRef);

      const rewardSnapshot =
        await transaction.get(rewardRef);

      const dailyEventSnapshot =
        await transaction.get(dailyEventRef);

      if (!targetSnapshot.exists()) {
        throw new Error(
          "Today's target was not found."
        );
      }

      const target =
        targetSnapshot.data() as AdaptiveDailyTarget;

      let profile: RewardProfile =
        rewardSnapshot.exists()
          ? {
              ...createRewardProfile(),
              ...rewardSnapshot.data(),
            }
          : createRewardProfile();

      if (target.completed) {
        return {
          target,
          profile: {
            ...profile,
            currentStreak:
              getEffectiveStreak(profile, date),
          },
          celebration: null,
          xpEarned: 0,
        };
      }

      const now = new Date().toISOString();

      let xpEarned = 0;

      let celebration:
        CelebrationData | null = null;

      // CHECK COMPLETED ROADMAP CONCEPTS

      const completedConceptIds =
        new Set<string>(
          roadmapSnapshot.data()
            ?.completedConceptIds ?? []
        );

      const newlyCompletedLearning =
        target.learningTasks.filter(
          (task) =>
            !task.completed &&
            completedConceptIds.has(task.conceptId)
        );

      // READ CONCEPT REWARD EVENTS

      const learningRewards =
        await Promise.all(
          newlyCompletedLearning.map(
            async (task) => {

              const reference = doc(
                db,
                "users",
                userId,
                "rewardEvents",
                `dsa-concept-${task.conceptId}`
              );

              const snapshot =
                await transaction.get(reference);

              return {
                task,
                reference,
                alreadyRewarded:
                  snapshot.exists(),
              };
            }
          )
        );

      // VALIDATE PRACTICE QUESTION

      const practiceTask = problemId
        ? target.practiceTasks.find(
            (task) =>
              task.problemId === problemId
          )
        : undefined;

      if (problemId && !practiceTask) {
        throw new Error(
          "This question is not assigned to today's target."
        );
      }

      const shouldCompleteProblem =
        !!practiceTask &&
        !practiceTask.completed;

      const problem = shouldCompleteProblem
        ? getDSAProblem(practiceTask.problemId)
        : undefined;

      if (shouldCompleteProblem && !problem) {
        throw new Error(
          "The assigned question is unavailable."
        );
      }

      const problemRef = problem
        ? doc(
            db,
            "users",
            userId,
            "dsaProblemProgress",
            problem.id
          )
        : null;

      const problemEventRef = problem
        ? doc(
            db,
            "users",
            userId,
            "rewardEvents",
            `dsa-problem-${problem.id}`
          )
        : null;

      const problemSnapshot = problemRef
        ? await transaction.get(problemRef)
        : null;

      const problemEventSnapshot =
        problemEventRef
          ? await transaction.get(problemEventRef)
          : null;

      // ALL FIRESTORE READS ARE FINISHED.
      // REWARD WRITES BEGIN BELOW.

      for (const reward of learningRewards) {

        if (reward.alreadyRewarded) {
          continue;
        }

        const conceptXP = 20;

        xpEarned += conceptXP;

        transaction.set(
          reward.reference,
          {
            type: "dsa-concept",
            conceptId: reward.task.conceptId,
            date,
            xp: conceptXP,
            createdAt: now,
            serverCreatedAt: serverTimestamp(),
          }
        );
      }

      // UPDATE LEARNING TASKS

      const learningTasks =
        target.learningTasks.map(
          (task) => ({
            ...task,
            completed:
              task.completed ||
              completedConceptIds.has(
                task.conceptId
              ),
          })
        );

      // UPDATE PRACTICE TASKS

      const practiceTasks =
        target.practiceTasks.map(
          (task) => ({
            ...task,
            completed:
              task.completed ||
              (
                shouldCompleteProblem &&
                task.problemId === problemId
              ),
          })
        );

      // SAVE PROBLEM PROGRESS AND XP

      if (
        problem &&
        problemRef &&
        problemEventRef
      ) {

        const existing =
          problemSnapshot?.data();

        const problemProgress:
          DSAProblemProgress = {

            problemId: problem.id,
            solved: true,

            bookmarked:
              existing?.bookmarked === true,

            revisionRequired:
              existing?.revisionRequired === true,

            attempts:
              existing?.attempts ?? 0,

            solvedAt:
              existing?.solvedAt ?? now,

            updatedAt: now,
          };

        transaction.set(
          problemRef,
          {
            ...problemProgress,
            serverUpdatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        if (!problemEventSnapshot?.exists()) {

          const problemXP =
            problem.difficulty === "easy"
              ? XP_REWARDS.easyProblem
              : problem.difficulty === "medium"
                ? XP_REWARDS.mediumProblem
                : XP_REWARDS.hardProblem;

          xpEarned += problemXP;

          transaction.set(
            problemEventRef,
            {
              type: "dsa-problem",
              problemId: problem.id,
              date,
              xp: problemXP,
              createdAt: now,
              serverCreatedAt: serverTimestamp(),
            }
          );
        }
      }

      // ADD INDIVIDUAL ACTIVITY XP

      profile = {
        ...profile,
        totalXP: profile.totalXP + xpEarned,
        updatedAt: now,
      };

      // CHECK ENTIRE DAILY TARGET

      const totalTasks =
        learningTasks.length +
        practiceTasks.length;

      const completed =
        totalTasks > 0 &&
        learningTasks.every(
          (task) => task.completed
        ) &&
        practiceTasks.every(
          (task) => task.completed
        );

      const updatedTarget:
        AdaptiveDailyTarget = {

          ...target,

          learningTasks,

          practiceTasks,

          totalTasks,

          completed,

          completedAt:
            completed ? now : null,
        };

      // DAILY BONUS, STREAK AND TROPHIES

      if (
        completed &&
        !dailyEventSnapshot.exists()
      ) {

        const result =
          calculateDailyReward(
            profile,
            date,
            now
          );

        profile = result.profile;

        if (
          result.newlyCompleted &&
          result.celebration
        ) {

          const dailyBonus =
            result.celebration.xpEarned;

          xpEarned += dailyBonus;

          const isMilestone =
            result.celebration
              .achievements.length > 0;

          celebration = {
            ...result.celebration,

            title: isMilestone
              ? result.celebration.title
              : "Daily Champion!",

            message:
              "You completed today's personalized DSA target!",

            xpEarned,
          };

          transaction.set(
            dailyEventRef,
            {
              type: "adaptive-dsa-target",
              date,
              xp: dailyBonus,

              achievementIds:
                result.celebration.achievements.map(
                  (item) => item.id
                ),

              createdAt: now,
              serverCreatedAt: serverTimestamp(),
            }
          );
        }

      } else if (
        newlyCompletedLearning.length > 0 ||
        shouldCompleteProblem
      ) {

        celebration = {

          title: "Excellent Progress!",

          message: problem
            ? `${problem.title} completed!`
            : `${newlyCompletedLearning.length} learning activities completed!`,

          icon: "✨",

          xpEarned,

          streak:
            getEffectiveStreak(profile, date),

          effect: "sparkles",

          achievements: [],
        };
      }

      // SAVE FINAL TARGET

      transaction.set(
        targetRef,
        {
          ...updatedTarget,
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // SAVE FINAL REWARD PROFILE

      transaction.set(
        rewardRef,
        {
          ...profile,
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      return {

        target: updatedTarget,

        profile: {
          ...profile,
          currentStreak:
            getEffectiveStreak(profile, date),
        },

        celebration,

        xpEarned,
      };
    }
  );
}

// SYNCHRONIZE COMPLETED LEARNING TASKS

export async function syncAdaptiveLearningProgress():
  Promise<AdaptiveTargetResult> {

  return updateAdaptiveTarget();
}

// COMPLETE ASSIGNED LEETCODE QUESTION

export async function completeAdaptivePracticeTask(
  problemId: string,
  challengeDate: string
): Promise<AdaptiveTargetResult> {

  return updateAdaptiveTarget(
    problemId,
    challengeDate
  );
}
