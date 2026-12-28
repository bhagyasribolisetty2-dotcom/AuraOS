
import {
  doc,
  collection,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  dsaProblems,
  getDSAProblem,
} from "../data/dsaProblems";

import {
  getDSAProblemProgress,
} from "./dsaService";

import {
  getTodayDate,
  getPreviousDate,
  getRewardReference,
  createRewardProfile,
  calculateDailyReward,
  getEffectiveStreak,
} from "./achievementService";

import {
  XP_REWARDS,
} from "../data/achievements";

import type {
  DSADailyChallenge,
  DSADifficulty,
  DSAProblem,
  DSAProblemProgress,
} from "../types/dsa";

import type {
  RewardProfile,
  CelebrationData,
} from "../types/achievement";

// DAILY CHALLENGE TYPES

export interface DailyChallengeRecord
  extends DSADailyChallenge {

  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface DailyChallengeResult {

  challenge: DailyChallengeRecord;

  profile: RewardProfile;

  celebration: CelebrationData | null;

  xpEarned: number;

}

// REQUIRE AUTHENTICATION

function requireUserId(): string {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in first."
    );
  }

  return user.uid;
}

// DAILY FIREBASE REFERENCE

function getDailyReference(
  userId: string,
  date: string
) {

  return doc(
    db,
    "users",
    userId,
    "dsaDailyChallenges",
    date
  );
}

// DETERMINISTIC SELECTION

function hashString(
  value: string
): number {

  let hash = 2166136261;

  for (
    let index = 0;
    index < value.length;
    index++
  ) {

    hash ^= value.charCodeAt(index);

    hash = Math.imul(
      hash,
      16777619
    );
  }

  return hash >>> 0;
}

// SELECT ONE PROBLEM PER DIFFICULTY

function selectDailyProblem(
  difficulty: DSADifficulty,
  date: string,
  userId: string,
  solvedIds: Set<string>
): DSAProblem {

  const available = dsaProblems.filter(
    (problem) =>
      problem.difficulty === difficulty
  );

  const unsolved = available.filter(
    (problem) =>
      !solvedIds.has(problem.id)
  );

  const pool =
    unsolved.length > 0
      ? unsolved
      : available;

  if (pool.length === 0) {

    throw new Error(
      `No ${difficulty} questions available.`
    );
  }

  const seed = hashString(
    `${userId}:${date}:${difficulty}`
  );

  return pool[
    seed % pool.length
  ];
}

// GET TODAY'S SAVED CHALLENGE
// OR CREATE A NEW ONE

export async function getTodayDSAChallenge():
  Promise<DailyChallengeResult> {

  const userId = requireUserId();

  const date = getTodayDate();

  const savedProgress =
    await getDSAProblemProgress();

  if (
    auth.currentUser?.uid !== userId
  ) {

    throw new Error(
      "Your account has changed."
    );
  }

  const solvedIds = new Set(
    Object.values(savedProgress)
      .filter((item) => item.solved)
      .map((item) => item.problemId)
  );

  const dailyReference =
    getDailyReference(userId, date);

  const rewardReference =
    getRewardReference(userId);

  return runTransaction(
    db,
    async (transaction) => {

      const dailySnapshot =
        await transaction.get(
          dailyReference
        );

      const rewardSnapshot =
        await transaction.get(
          rewardReference
        );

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
          getEffectiveStreak(
            profile,
            date
          ),
      };

      // REUSE TODAY'S EXISTING CHALLENGE

      if (dailySnapshot.exists()) {

        return {

         challenge: dailySnapshot.data() as DailyChallengeRecord,

          profile: activeProfile,

          celebration: null,

          xpEarned: 0,
        };
      }

      // SELECT THREE NEW QUESTIONS

      const easy = selectDailyProblem(
        "easy",
        date,
        userId,
        solvedIds
      );

      const medium = selectDailyProblem(
        "medium",
        date,
        userId,
        solvedIds
      );

      const hard = selectDailyProblem(
        "hard",
        date,
        userId,
        solvedIds
      );

      const challenge: DailyChallengeRecord = {

        date,

        easyProblemId: easy.id,

        mediumProblemId: medium.id,

        hardProblemId: hard.id,

        completedProblemIds: [],

        completed: false,

        completedAt: null,

        createdAt:
          new Date().toISOString(),
      };

      transaction.set(
        dailyReference,
        {
          ...challenge,
          serverCreatedAt:
            serverTimestamp(),
        }
      );

      return {

        challenge,

        profile: activeProfile,

        celebration: null,

        xpEarned: 0,
      };
    }
  );
}

// XP VALUE FOR A PROBLEM

function getProblemXP(
  difficulty: DSADifficulty
): number {

  if (difficulty === "easy") {
    return XP_REWARDS.easyProblem;
  }

  if (difficulty === "medium") {
    return XP_REWARDS.mediumProblem;
  }

  return XP_REWARDS.hardProblem;
}

// COMPLETE A DAILY PROBLEM

export async function completeDailyDSAProblem(
  problemId: string,
  challengeDate: string
): Promise<DailyChallengeResult> {

  const userId = requireUserId();

  const today = getTodayDate();

  if (challengeDate !== today) {

    throw new Error(
      "This challenge has expired. Refresh today's challenge."
    );
  }

  const problem =
    getDSAProblem(problemId);

  if (!problem) {

    throw new Error(
      "Problem not found."
    );
  }

  const dailyReference =
    getDailyReference(userId, today);

  const rewardReference =
    getRewardReference(userId);

  const problemReference = doc(

    db,

    "users",

    userId,

    "dsaProblemProgress",

    problemId
  );

  // UNIQUE REWARD EVENT

  const eventReference = doc(

    db,

    "users",

    userId,

    "rewardEvents",

    `dsa-problem-${problemId}`
  );

  return runTransaction(
    db,
    async (transaction) => {

      // FIRESTORE READS MUST HAPPEN
      // BEFORE ANY WRITES

      const dailySnapshot =
        await transaction.get(
          dailyReference
        );

      const rewardSnapshot =
        await transaction.get(
          rewardReference
        );

      const problemSnapshot =
        await transaction.get(
          problemReference
        );

      const eventSnapshot =
        await transaction.get(
          eventReference
        );

      if (!dailySnapshot.exists()) {

        throw new Error(
          "Today's challenge has not been created."
        );
      }

      const previous = dailySnapshot.data() as DailyChallengeRecord;

      const profile: RewardProfile =
        rewardSnapshot.exists()
          ? {
              ...createRewardProfile(),
              ...rewardSnapshot.data(),
            }
          : createRewardProfile();

      const assignedIds = [

        previous.easyProblemId,

        previous.mediumProblemId,

        previous.hardProblemId,
      ];

      // ACCEPT ONLY TODAY'S ASSIGNED QUESTIONS

      if (
        !assignedIds.includes(problemId)
      ) {

        throw new Error(
          "This problem is not assigned to today's challenge."
        );
      }

      // PREVENT DUPLICATE COMPLETION

      if (
        previous.completed ||
        previous.completedProblemIds.includes(
          problemId
        )
      ) {

        return {

          challenge: previous,

          profile: {
            ...profile,
            currentStreak:
              getEffectiveStreak(profile),
          },

          celebration: null,

          xpEarned: 0,
        };
      }

      const now =
        new Date().toISOString();

      // EACH UNIQUE PROBLEM EARNS XP ONCE

      const problemXP =
        eventSnapshot.exists()
          ? 0
          : getProblemXP(
              problem.difficulty
            );

      let updatedProfile: RewardProfile = {

        ...profile,

        totalXP:
          profile.totalXP + problemXP,

        updatedAt: now,
      };

      // UPDATE DAILY COMPLETION

      const completedProblemIds = [

        ...previous.completedProblemIds,

        problemId,
      ];

      const completed = assignedIds.every(
        (id) =>
          completedProblemIds.includes(id)
      );

      const updatedChallenge:
        DailyChallengeRecord = {

        ...previous,

        completedProblemIds,

        completed,

        completedAt:
          completed ? now : null,
      };

      let celebration:
        CelebrationData | null = null;

      let totalEarnedXP = problemXP;

      // ALL THREE QUESTIONS COMPLETED

      if (completed) {

        const rewardResult =
          calculateDailyReward(
            updatedProfile,
            today,
            now
          );

        updatedProfile =
          rewardResult.profile;

        if (rewardResult.celebration) {

          totalEarnedXP +=
            rewardResult.celebration.xpEarned;

          celebration = {

            ...rewardResult.celebration,

            xpEarned: totalEarnedXP,
          };
        }

      } else {

        // SMALL CELEBRATION FOR ONE QUESTION

        celebration = {

          title: "Problem Completed!",

          message: problem.title,

          icon: "✨",

          xpEarned: problemXP,

          streak:
            getEffectiveStreak(
              updatedProfile,
              today
            ),

          effect: "sparkles",

          achievements: [],
        };
      }

      // UPDATE GLOBAL PROBLEM PROGRESS

      const existingProblem =
        problemSnapshot.data();

      const updatedProblem:
        DSAProblemProgress = {

        problemId,

        solved: true,

        bookmarked:
          existingProblem?.bookmarked === true,

        revisionRequired:
          existingProblem?.revisionRequired === true,

        attempts:
          existingProblem?.attempts ?? 0,

        solvedAt:
          existingProblem?.solvedAt ?? now,

        updatedAt: now,
      };

      // SAVE ALL CHANGES TOGETHER

      transaction.set(

        dailyReference,

        {
          ...updatedChallenge,
          serverUpdatedAt:
            serverTimestamp(),
        },

        { merge: true }
      );

      transaction.set(

        rewardReference,

        {
          ...updatedProfile,
          serverUpdatedAt:
            serverTimestamp(),
        },

        { merge: true }
      );

      transaction.set(

        problemReference,

        {
          ...updatedProblem,
          serverUpdatedAt:
            serverTimestamp(),
        },

        { merge: true }
      );

      // RECORD UNIQUE XP EVENT

      if (!eventSnapshot.exists()) {

        transaction.set(
          eventReference,
          {

            type: "dsa-problem",

            problemId,

            xp: problemXP,

            date: today,

            createdAt: now,

            serverCreatedAt:
              serverTimestamp(),
          }
        );
      }

      // DAILY REWARD EVENT

      if (completed) {

        const dailyEventReference = doc(

          db,

          "users",

          userId,

          "rewardEvents",

          `dsa-daily-${today}`
        );

        transaction.set(
          dailyEventReference,
          {

            type: "daily-dsa-target",

            date: today,

            xp:
              totalEarnedXP - problemXP,

            achievementIds:
              celebration?.achievements.map(
                (item) => item.id
              ) ?? [],

            createdAt: now,

            serverCreatedAt:
              serverTimestamp(),
          }
        );
      }

      return {

        challenge: updatedChallenge,

        profile: {
          ...updatedProfile,
          currentStreak:
            getEffectiveStreak(
              updatedProfile,
              today
            ),
        },

        celebration,

        xpEarned: totalEarnedXP,
      };
    }
  );
}

// LOAD DAILY CHALLENGE HISTORY

export async function getDSADailyHistory():
  Promise<DailyChallengeRecord[]> {

  const userId = requireUserId();

  const snapshot = await getDocs(
    collection(
      db,
      "users",
      userId,
      "dsaDailyChallenges"
    )
  );

  if (
    auth.currentUser?.uid !== userId
  ) {

    throw new Error(
      "Your account has changed."
    );
  }

  return snapshot.docs

    .map((item) => item.data() as DailyChallengeRecord)

    .sort(
      (first, second) =>
        second.date.localeCompare(
          first.date
        )
    );
}

// LAST SEVEN CALENDAR DAYS

export function getWeeklyChallengeProgress(
  history: DailyChallengeRecord[]
) {

  const dates: string[] = [];

  let date = getTodayDate();

  for (
    let index = 0;
    index < 7;
    index++
  ) {

    dates.unshift(date);

    date = getPreviousDate(date);
  }

  return dates.map((day) => {

    const challenge = history.find(
      (item) => item.date === day
    );

    return {

      date: day,

      completed:
        challenge?.completed ?? false,

      solvedCount:
        challenge?.completedProblemIds.length
          ?? 0,

      totalProblems: 3,
    };
  });
}
