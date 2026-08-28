"use client";

import { Flame, Star, Trophy, Zap } from "lucide-react";

interface TopStatsBarProps {
  totalXP: number;
  dailyStreak: number;
  level: number;
  levelProgressPercent: number;
}

export const TopStatsBar = ({
  totalXP,
  dailyStreak,
  level,
  levelProgressPercent,
}: TopStatsBarProps) => {
  return (
    <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl p-4 shadow-lg border border-gray-200/50 dark:border-gray-700/50 mb-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-orange-400 to-red-500 rounded-xl shadow-md">
            <Flame className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">السلسلة اليومية</p>
            <p className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {dailyStreak} <span className="text-sm font-normal">يوم 🔥</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-yellow-400 to-amber-500 rounded-xl shadow-md">
            <Star className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">إجمالي النقاط</p>
            <p className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {totalXP} <span className="text-sm font-normal">⭐️ XP</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-md">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-500 dark:text-gray-400">المستوى</p>
              <p className="text-sm font-bold text-purple-600 dark:text-purple-400">
                <Trophy className="w-3 h-3 inline ml-1" />
                {level}
              </p>
            </div>
            <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${levelProgressPercent}%` }}
              />
            </div>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
              {Math.round(levelProgressPercent)}% للمستوى التالي
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
