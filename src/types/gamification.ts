import { Priority } from "./todo";

export interface GamificationData {
  totalXP: number;
  dailyStreak: number;
  lastCompletedDate: string | null;
  level: number;
}

export interface XPBreakdown {
  taskCompletion: number;
  subTasksBonus: number;
  focusSessionBonus: number;
}

export const XP_REWARDS: Record<Priority, number> = {
  low: 10,
  medium: 15,
  high: 25,
};

export const SUBTASKS_BONUS = 20;
export const FOCUS_SESSION_BONUS = 30;
export const XP_PER_LEVEL = 100;

export const calculateLevel = (totalXP: number): number => {
  return Math.floor(totalXP / XP_PER_LEVEL) + 1;
};

export const calculateLevelProgress = (totalXP: number): number => {
  return totalXP % XP_PER_LEVEL;
};

export const calculateLevelProgressPercent = (totalXP: number): number => {
  return (calculateLevelProgress(totalXP) / XP_PER_LEVEL) * 100;
};

export const calculateStreak = (
  lastCompletedDate: string | null,
  currentStreak: number
): { newStreak: number; isNewDay: boolean } => {
  const today = new Date().toISOString().split("T")[0];

  if (!lastCompletedDate) {
    return { newStreak: 1, isNewDay: true };
  }

  if (lastCompletedDate === today) {
    return { newStreak: currentStreak, isNewDay: false };
  }

  const lastDate = new Date(lastCompletedDate);
  const todayDate = new Date(today);
  const diffDays = Math.floor(
    (todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 1) {
    return { newStreak: currentStreak + 1, isNewDay: true };
  }

  if (diffDays > 1) {
    return { newStreak: 1, isNewDay: true };
  }

  return { newStreak: currentStreak, isNewDay: false };
};

export const calculateTaskXP = (
  priority: Priority,
  subTasks: { is_completed: boolean }[] | null,
  allSubTasksCompleted: boolean
): XPBreakdown => {
  const taskCompletion = XP_REWARDS[priority];
  const subTasksBonus =
    subTasks && subTasks.length > 0 && allSubTasksCompleted ? SUBTASKS_BONUS : 0;

  return {
    taskCompletion,
    subTasksBonus,
    focusSessionBonus: 0,
  };
};

export const calculateFocusXP = (): XPBreakdown => {
  return {
    taskCompletion: 0,
    subTasksBonus: 0,
    focusSessionBonus: FOCUS_SESSION_BONUS,
  };
};

export const formatXPBreakdown = (breakdown: XPBreakdown): string => {
  const parts: string[] = [];
  if (breakdown.taskCompletion > 0) {
    parts.push(`+${breakdown.taskCompletion} XP`);
  }
  if (breakdown.subTasksBonus > 0) {
    parts.push(`+${breakdown.subTasksBonus} XP (مهام فرعية)`);
  }
  if (breakdown.focusSessionBonus > 0) {
    parts.push(`+${breakdown.focusSessionBonus} XP (جلسة تركيز)`);
  }
  return parts.join(" | ");
};

export const getTotalXPFromBreakdown = (breakdown: XPBreakdown): number => {
  return breakdown.taskCompletion + breakdown.subTasksBonus + breakdown.focusSessionBonus;
};
