
export type AchievementCategory =
  | "dsa"
  | "programming"
  | "academic"
  | "quiz"
  | "planner"
  | "consistency";

export type AchievementRarity =
  | "bronze"
  | "silver"
  | "gold"
  | "platinum"
  | "legendary";

export type CelebrationEffect =
  | "sparkles"
  | "balloons"
  | "confetti"
  | "fireworks"
  | "trophy"
  | "crown";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  xpReward: number;
  requiredStreak: number;
  celebration: CelebrationEffect;
}

export interface UnlockedAchievement {
  achievementId: string;
  unlockedAt: string;
}

export interface RewardProfile {
  totalXP: number;
  currentStreak: number;
  longestStreak: number;
  totalCompletedDays: number;
  lastCompletedDate: string | null;
  unlockedAchievements: UnlockedAchievement[];
  updatedAt: string | null;
}

export interface CelebrationData {
  title: string;
  message: string;
  icon: string;
  xpEarned: number;
  streak: number;
  effect: CelebrationEffect;
  achievements: Achievement[];
}

export interface DailyRewardResult {
  newlyCompleted: boolean;
  profile: RewardProfile;
  celebration: CelebrationData | null;
}
