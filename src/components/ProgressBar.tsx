"use client";

import { useState, useEffect } from "react";

interface ProgressBarProps {
  progress: number;
  total: number;
  completed: number;
}

export const ProgressBar = ({
  progress,
  total,
  completed,
}: ProgressBarProps) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 h-full w-full max-w-full box-border overflow-hidden transition-colors animate-pulse">
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <div className="w-[130px] h-[130px] rounded-full bg-gray-200 dark:bg-slate-700/50 shrink-0" />
          <div className="flex-1 space-y-4">
            <div className="h-3 bg-gray-200 dark:bg-slate-700/50 rounded-full w-1/3" />
            <div className="h-2.5 bg-gray-200 dark:bg-slate-700/50 rounded-full w-full" />
            <div className="flex flex-wrap gap-3 sm:gap-4">
              <div className="h-4 bg-gray-200 dark:bg-slate-700/50 rounded-full w-24" />
              <div className="h-4 bg-gray-200 dark:bg-slate-700/50 rounded-full w-28" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 h-full w-full max-w-full box-border overflow-hidden transition-colors">
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
        {/* Circular Progress */}
        <div className="relative shrink-0">
          <svg width="130" height="130" className="-rotate-90">
            <circle
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke="rgba(20, 184, 166, 0.1)"
              strokeWidth="10"
            />
            <circle
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke="url(#progressGradient)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-700 ease-out"
            />
            <defs>
              <linearGradient
                id="progressGradient"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#14b8a6" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-3xl font-bold text-gray-800 dark:text-white transition-colors">
              {progress}%
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="flex-1 space-y-4">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 transition-colors">
              تقدم المهام اليوم
            </p>
            <div className="w-full bg-gray-200 dark:bg-slate-700/50 rounded-full h-2.5 overflow-hidden transition-colors">
              <div
                className="h-full bg-gradient-to-l from-teal-500 to-cyan-400 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-teal-400 rounded-full" />
              <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 transition-colors">
                مكتملة:{" "}
                <span className="font-bold text-gray-800 dark:text-white transition-colors">
                  {completed}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-gray-400 dark:bg-slate-500 rounded-full" />
              <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 transition-colors">
                إجمالي المهام:{" "}
                <span className="font-bold text-gray-800 dark:text-white transition-colors">
                  {total}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
