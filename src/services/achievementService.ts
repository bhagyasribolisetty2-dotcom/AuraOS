
import {
  doc,
  getDoc,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  streakAchievements,
  XP_REWARDS,
} from "../data/achievements";

import type {
  RewardProfile,
  DailyRewardResult,
} from "../types/achievement";

// INDIAN STANDARD TIME DATE

export function getTodayDate(
  date: Date = new Date()
): string {

  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

// PREVIOUS CALENDAR DATE

export function getPreviousDate(
  date: string
): string {

  const previous = new Date(
    `${date}T00:00:00Z`
  );

  previous.setUTCDate(
    previous.getUTCDate() - 1
  );

  return previous
    .toISOString()
    .slice(0, 10);
}

// INITIAL REWARD PROFILE

export function createRewardProfile():
  RewardProfile {

  return {
    totalXP: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalCompletedDays: 0,
    lastCompletedDate: null,
    unlockedAchievements: [],
    updatedAt: null,
  };
}

// FIREBASE REFERENCE

export function getRewardReference(
  userId: string
) {

  return doc(
    db,
    "users",
    userId,
    "rewards",
    "profile"
  );
}

// LOAD STUDENT REWARDS

export async function getRewardProfile():
  Promise<RewardProfile> {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Please sign in first."
    );
  }

  const snapshot = await getDoc(
    getRewardReference(user.uid)
  );

  const profile: RewardProfile =
    snapshot.exists()
      ? {
          ...createRewardProfile(),
          ...snapshot.data(),
        }
      : createRewardProfile();

  if (
    auth.currentUser?.uid !== user.uid
  ) {
    throw new Error(
      "Your account has changed."
    );
  }

  return {
    ...profile,
    currentStreak:
      getEffectiveStreak(profile),
  };
}

// CHECK WHETHER STREAK IS STILL ACTIVE

export function getEffectiveStreak(
  profile: RewardProfile,
  today: string = getTodayDate()
): number {

  if (
    profile.lastCompletedDate === today ||
    profile.lastCompletedDate ===
      getPreviousDate(today)
  ) {
    return profile.currentStreak;
  }

  return 0;
}

// CALCULATE DAILY COMPLETION REWARDS

export function calculateDailyReward(
  previous: RewardProfile,
  date: string,
  now: string = new Date().toISOString()
): DailyRewardResult {

  // PREVENT DUPLICATE OR OUT-OF-ORDER REWARDS

  if (
    previous.lastCompletedDate &&
    previous.lastCompletedDate >= date
  ) {

    return {
      newlyCompleted: false,
      profile: previous,
      celebration: null,
    };
  }

  // CALCULATE CONSECUTIVE STREAK

  const currentStreak =
    previous.lastCompletedDate ===
      getPreviousDate(date)
      ? previous.currentStreak + 1
      : 1;

  const longestStreak = Math.max(
    previous.longestStreak,
    currentStreak
  );

  // IDENTIFY PREVIOUSLY UNLOCKED TROPHIES

  const unlockedIds = new Set(
    previous.unlockedAchievements.map(
      (item) => item.achievementId
    )
  );

  // FIND NEW MILESTONE ACHIEVEMENTS

  const newAchievements =
    streakAchievements.filter(
      (achievement) =>
        currentStreak >=
          achievement.requiredStreak &&
        !unlockedIds.has(achievement.id)
    );

  // CALCULATE BONUS EXPERIENCE POINTS

  const achievementXP =
    newAchievements.reduce(
      (total, achievement) =>
        total + achievement.xpReward,
      0
    );

  const xpEarned =
    XP_REWARDS.dailyTarget +
    achievementXP;

  // UPDATE REWARD PROFILE

  const profile: RewardProfile = {

    ...previous,

    totalXP:
      previous.totalXP + xpEarned,

    currentStreak,

    longestStreak,

    totalCompletedDays:
      previous.totalCompletedDays + 1,

    lastCompletedDate: date,

    unlockedAchievements: [

      ...previous.unlockedAchievements,

      ...newAchievements.map(
        (achievement) => ({
          achievementId: achievement.id,
          unlockedAt: now,
        })
      ),

    ],

    updatedAt: now,
  };

  // HIGHEST NEW ACHIEVEMENT

  const highestAchievement =
    newAchievements[
      newAchievements.length - 1
    ];

  return {

    newlyCompleted: true,

    profile,

    celebration: {

      title:
        highestAchievement?.title ??
        "Daily Champion!",

      message:
        highestAchievement?.description ??
        "You completed all three daily DSA problems!",

      icon:
        highestAchievement?.icon ??
        "🎉",

      xpEarned,

      streak: currentStreak,

      effect:
        highestAchievement?.celebration ??
        "balloons",

      achievements: newAchievements,

    },
  };
}
