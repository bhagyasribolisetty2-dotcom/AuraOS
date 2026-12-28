
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "./firebase";

import {
  getActivityHistory,
} from "./achievementHistoryService";

import {
  getTodayDate,
  getPreviousDate,
} from "./achievementService";

export type AnalyticsPeriod = 7 | 30 | 90;

export async function getAdvancedDSAAnalytics(
  period: AnalyticsPeriod
) {

  const userId = auth.currentUser?.uid;

  if (!userId) {
    throw new Error("Please sign in first.");
  }

  const today = getTodayDate();

  let startDate = today;

  for (
    let index = 1;
    index < period;
    index++
  ) {
    startDate = getPreviousDate(startDate);
  }

  const rewardCollection = collection(
    db,
    "users",
    userId,
    "rewardEvents"
  );

  const rewardQuery = query(
    rewardCollection,
    where("date", ">=", startDate),
    where("date", "<=", today)
  );

  const [activity, rewardSnapshot] =
    await Promise.all([
      getActivityHistory(period),
      getDocs(rewardQuery),
    ]);

  if (auth.currentUser?.uid !== userId) {
    throw new Error("Your account has changed.");
  }

  const xpByDate: Record<string, number> = {};

  const supportedRewardTypes = new Set([
    "dsa-concept",
    "dsa-problem",
    "daily-dsa-target",
    "adaptive-dsa-target",
  ]);

  rewardSnapshot.forEach((snapshot) => {

    const event = snapshot.data();

    if (
      !supportedRewardTypes.has(event.type)
    ) {
      return;
    }

    const date = event.date;

    const xp = Number(event.xp ?? 0);

    if (
      typeof date !== "string" ||
      !Number.isFinite(xp) ||
      xp < 0
    ) {
      return;
    }

    xpByDate[date] =
      (xpByDate[date] ?? 0) + xp;
  });

  const history = activity.map((day) => ({
    ...day,
    xp: xpByDate[day.date] ?? 0,
  }));

  const activeDays = history.filter(
    (day) =>
      day.completedTasks > 0 ||
      day.completed ||
      day.xp > 0
  ).length;

  const completedDays = history.filter(
    (day) => day.completed
  ).length;

  const totalActivities = history.reduce(
    (total, day) =>
      total + day.completedTasks,
    0
  );

  const totalAssignedActivities =
    history.reduce(
      (total, day) =>
        total + day.totalTasks,
      0
    );

  const totalXP = history.reduce(
    (total, day) => total + day.xp,
    0
  );

  const consistency = Math.round(
    activeDays / period * 100
  );

  const completionRate =
    totalAssignedActivities > 0
      ? Math.round(
          totalActivities /
          totalAssignedActivities *
          100
        )
      : 0;

  return {
    period,
    startDate,
    endDate: today,
    activeDays,
    completedDays,
    totalActivities,
    totalAssignedActivities,
    totalXP,
    consistency,
    completionRate,
    history,
  };
}

export type AdvancedDSAAnalyticsData =
  Awaited<
    ReturnType<typeof getAdvancedDSAAnalytics>
  >;
