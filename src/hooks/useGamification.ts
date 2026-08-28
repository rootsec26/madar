"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GamificationData,
  XPBreakdown,
  calculateLevel,
  calculateLevelProgressPercent,
  calculateStreak,
  getTotalXPFromBreakdown,
} from "@/types/gamification";

const STORAGE_KEY = "gamification-data";

const getStoredData = (): GamificationData => {
  if (typeof window === "undefined") {
    return { totalXP: 0, dailyStreak: 0, lastCompletedDate: null, level: 1 };
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored) as GamificationData;
      return {
        ...data,
        level: calculateLevel(data.totalXP),
      };
    }
  } catch {
    // Ignore parse errors
  }

  return { totalXP: 0, dailyStreak: 0, lastCompletedDate: null, level: 1 };
};

export const useGamification = () => {
  const [data, setData] = useState<GamificationData>(getStoredData);
  const [pendingXP, setPendingXP] = useState<XPBreakdown | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const addXP = useCallback((breakdown: XPBreakdown) => {
    const xpGained = getTotalXPFromBreakdown(breakdown);

    if (xpGained === 0) return;

    setData((prev) => {
      const { newStreak } = calculateStreak(
        prev.lastCompletedDate,
        prev.dailyStreak
      );
      const today = new Date().toISOString().split("T")[0];

      return {
        ...prev,
        totalXP: prev.totalXP + xpGained,
        dailyStreak: newStreak,
        lastCompletedDate: today,
        level: calculateLevel(prev.totalXP + xpGained),
      };
    });

    setPendingXP(breakdown);
  }, []);

  const clearPendingXP = useCallback(() => {
    setPendingXP(null);
  }, []);

  const levelProgressPercent = calculateLevelProgressPercent(data.totalXP);

  return {
    totalXP: data.totalXP,
    dailyStreak: data.dailyStreak,
    level: data.level,
    levelProgressPercent,
    pendingXP,
    addXP,
    clearPendingXP,
  };
};
