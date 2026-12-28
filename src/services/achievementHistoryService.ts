
import {
  doc,
  getDoc,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  getTodayDate,
  getPreviousDate,
  getRewardProfile,
} from "./achievementService";

import type {
  RewardProfile,
} from "../types/achievement";

import type {
  AdaptiveDailyTarget,
} from "../types/adaptiveDSA";

import type {
  DailyChallengeRecord,
} from "./dsaDailyService";

export interface WeeklyActivity {
  date: string;
  day: string;
  completed: boolean;
  completedTasks: number;
  totalTasks: number;
  type: "learning" | "practice" | "mixed" | "none";
}

export interface AchievementDashboardData {
  profile: RewardProfile;
  weeklyActivity: WeeklyActivity[];
}

// LOAD LAST SEVEN DAYS OF ACTIVITY

export async function getActivityHistory(
  days: number = 7
): Promise<WeeklyActivity[]> {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const dates: string[] = [];

  let date = getTodayDate();

 const safeDays = Math.min(
  90,
  Math.max(1, Math.floor(days))
);

for (let index = 0; index < safeDays; index++) {

    dates.unshift(date);

    date = getPreviousDate(date);
  }

  const activity = await Promise.all(

    dates.map(async (day) => {

      const adaptiveRef = doc(
        db,
        "users",
        userId,
        "adaptiveDailyTargets",
        day
      );

      const legacyRef = doc(
        db,
        "users",
        userId,
        "dsaDailyChallenges",
        day
      );

      const rewardEventRef = doc(
        db,
        "users",
        userId,
        "rewardEvents",
        `dsa-daily-${day}`
      );

      const [
        adaptiveSnapshot,
        legacySnapshot,
        rewardEventSnapshot,
      ] = await Promise.all([
        getDoc(adaptiveRef),
        getDoc(legacyRef),
        getDoc(rewardEventRef),
      ]);

      const dayName = new Date(
        `${day}T00:00:00Z`
      ).toLocaleDateString(
        "en-IN",
        {
          weekday: "short",
          timeZone: "UTC",
        }
      );

      const adaptive = adaptiveSnapshot.exists()
        ? adaptiveSnapshot.data() as AdaptiveDailyTarget
        : null;

      const legacy = legacySnapshot.exists()
        ? legacySnapshot.data() as DailyChallengeRecord
        : null;

      const dayCompleted =
        rewardEventSnapshot.exists() ||
        adaptive?.completed === true ||
        legacy?.completed === true;

      // PREFER NEW ADAPTIVE TARGETS

      if (adaptive) {

        const completedTasks =
          adaptive.learningTasks.filter(
            (task) => task.completed
          ).length +
          adaptive.practiceTasks.filter(
            (task) => task.completed
          ).length;

        return {

          date: day,

          day: dayName,

          completed: dayCompleted,

          completedTasks,

          totalTasks: adaptive.totalTasks,

          type: adaptive.type,

        } satisfies WeeklyActivity;
      }

      // SUPPORT PREVIOUS DAILY CHALLENGES

      if (legacy) {

        return {

          date: day,

          day: dayName,

          completed: dayCompleted,

          completedTasks:
            legacy.completedProblemIds.length,

          totalTasks: 3,

          type: "practice",

        } satisfies WeeklyActivity;
      }

      // NO TARGET RECORD

      return {

        date: day,

        day: dayName,

        completed: dayCompleted,

        completedTasks: 0,

        totalTasks: 0,

        type: "none",

      } satisfies WeeklyActivity;
    })
  );

  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }

  return activity;
}

export async function getWeeklyActivity():
  Promise<WeeklyActivity[]> {

  return getActivityHistory(7);
}

// LOAD COMPLETE ACHIEVEMENT DASHBOARD

export async function getAchievementDashboard():
  Promise<AchievementDashboardData> {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const [profile, weeklyActivity] =
    await Promise.all([
      getRewardProfile(),
      getWeeklyActivity(),
    ]);

  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }

  return {
    profile,
    weeklyActivity,
  };
}
