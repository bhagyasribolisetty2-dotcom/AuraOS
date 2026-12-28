
import type {
  Achievement,
} from "../types/achievement";

export const streakAchievements: Achievement[] = [
  {
    id: "first-step",
    title: "The First Step",
    description:
      "Complete your first daily DSA target.",
    category: "consistency",
    rarity: "bronze",
    icon: "🥉",
    xpReward: 25,
    requiredStreak: 1,
    celebration: "balloons",
  },

  {
    id: "momentum-builder",
    title: "Momentum Builder",
    description:
      "Complete daily targets for 3 consecutive days.",
    category: "consistency",
    rarity: "bronze",
    icon: "🔥",
    xpReward: 75,
    requiredStreak: 3,
    celebration: "confetti",
  },

  {
    id: "weekly-warrior",
    title: "Weekly Warrior",
    description:
      "Maintain a 7-day DSA streak.",
    category: "consistency",
    rarity: "gold",
    icon: "🏆",
    xpReward: 200,
    requiredStreak: 7,
    celebration: "trophy",
  },

  {
    id: "unstoppable",
    title: "Unstoppable",
    description:
      "Maintain a 14-day DSA streak.",
    category: "consistency",
    rarity: "silver",
    icon: "🛡️",
    xpReward: 400,
    requiredStreak: 14,
    celebration: "fireworks",
  },

  {
    id: "monthly-master",
    title: "Master of Consistency",
    description:
      "Complete daily targets for 30 consecutive days.",
    category: "consistency",
    rarity: "platinum",
    icon: "👑",
    xpReward: 1000,
    requiredStreak: 30,
    celebration: "crown",
  },

  {
    id: "diamond-learner",
    title: "Diamond Learner",
    description:
      "Maintain a 60-day DSA streak.",
    category: "consistency",
    rarity: "legendary",
    icon: "💎",
    xpReward: 2000,
    requiredStreak: 60,
    celebration: "fireworks",
  },

  {
    id: "legendary-learner",
    title: "Legendary Learner",
    description:
      "Maintain a 100-day DSA streak.",
    category: "consistency",
    rarity: "legendary",
    icon: "🌟",
    xpReward: 5000,
    requiredStreak: 100,
    celebration: "fireworks",
  },
];

export const XP_REWARDS = {
  easyProblem: 10,
  mediumProblem: 20,
  hardProblem: 30,
  dailyTarget: 50,
  programmingConcept: 20,
  academicConcept: 20,
  perfectQuiz: 30,
} as const;

export function getAchievement(
  achievementId: string
): Achievement | undefined {
  return streakAchievements.find(
    (achievement) =>
      achievement.id === achievementId
  );
}

export function getStudentLevel(
  totalXP: number
): number {
  return Math.floor(
    Math.max(0, totalXP) / 500
  ) + 1;
}

export function getLevelTitle(
  level: number
): string {
  if (level >= 50) return "Legendary Scholar";
  if (level >= 30) return "Master Mind";
  if (level >= 20) return "Knowledge Warrior";
  if (level >= 15) return "Algorithm Champion";
  if (level >= 10) return "Skill Master";
  if (level >= 5) return "Code Explorer";
  if (level >= 3) return "Rising Learner";

  return "Beginner";
}

export function getLevelProgress(
  totalXP: number
): number {
  return (Math.max(0, totalXP) % 500) / 500 * 100;
}
