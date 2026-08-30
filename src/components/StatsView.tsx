"use client";

import { useMemo } from "react";
import { Todo } from "@/types/todo";
import {
  CheckCircle,
  Clock,
  AlertTriangle,
  TrendingUp,
  Target,
  Flame,
  Trophy,
  Zap,
} from "lucide-react";

interface StatsViewProps {
  stats: { total: number; completed: number; active: number; progress: number };
  todos: Todo[];
}

export const StatsView = ({ stats, todos }: StatsViewProps) => {
  const weekData = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const weekDays = ["سبت", "أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];
    const result: { day: string; completed: number; created: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];

      const completedToday = todos.filter(
        (t) =>
          t.is_completed &&
          t.created_at &&
          t.created_at.startsWith(dateStr)
      ).length;

      const createdToday = todos.filter(
        (t) => t.created_at && t.created_at.startsWith(dateStr)
      ).length;

      result.push({
        day: weekDays[(d.getDay() + 1) % 7],
        completed: completedToday,
        created: createdToday,
      });
    }

    return result;
  }, [todos]);

  const maxBar = Math.max(...weekData.map((d) => Math.max(d.completed, d.created)), 1);

  const additionalStats = useMemo(() => {
    const high = todos.filter((t) => t.priority === "high").length;
    const medium = todos.filter((t) => t.priority === "medium").length;
    const low = todos.filter((t) => t.priority === "low").length;
    const totalFocusMinutes = todos.reduce(
      (sum, t) => sum + (t.focus_minutes || 0),
      0
    );
    const totalSessions = todos.reduce(
      (sum, t) => sum + (t.pomodoro_sessions || 0),
      0
    );

    // Most productive day this week
    const dailyCounts: Record<string, number> = {};
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const count = todos.filter(
        (t) => t.is_completed && t.created_at?.startsWith(dateStr)
      ).length;
      const dayName = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][
        d.getDay()
      ];
      dailyCounts[dayName] = count;
    }
    const mostProductiveDay =
      Object.entries(dailyCounts).sort(([, a], [, b]) => b - a)[0]?.[0] ||
      "—";

    // Average completion time (based on created_at)
    const completedTasks = todos.filter((t) => t.is_completed);
    const avgFocusPerTask =
      completedTasks.length > 0
        ? Math.round(totalFocusMinutes / completedTasks.length)
        : 0;

    // Completion rate
    const completionRate =
      stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    return {
      high,
      medium,
      low,
      totalFocusMinutes,
      totalSessions,
      mostProductiveDay,
      avgFocusPerTask,
      completionRate,
    };
  }, [todos, stats]);

  // Donut chart data
  const donutData = useMemo(() => {
    const total = additionalStats.high + additionalStats.medium + additionalStats.low || 1;
    const highPct = (additionalStats.high / total) * 100;
    const mediumPct = (additionalStats.medium / total) * 100;
    const lowPct = (additionalStats.low / total) * 100;

    return { highPct, mediumPct, lowPct, total };
  }, [additionalStats]);

  const summaryCards = [
    {
      icon: <Trophy className="w-5 h-5" />,
      label: "أكثر يوم إنتاجية",
      value: additionalStats.mostProductiveDay,
      color: "from-amber-500 to-orange-500",
    },
    {
      icon: <Target className="w-5 h-5" />,
      label: "معدل الإنجاز",
      value: `${additionalStats.completionRate}%`,
      color: "from-teal-500 to-emerald-500",
    },
    {
      icon: <Clock className="w-5 h-5" />,
      label: "متوسط وقت التركيز",
      value: `${additionalStats.avgFocusPerTask} د`,
      color: "from-purple-500 to-indigo-500",
    },
    {
      icon: <Zap className="w-5 h-5" />,
      label: "إجمالي جلسات البومودورو",
      value: `${additionalStats.totalSessions}`,
      color: "from-cyan-500 to-blue-500",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Weekly Bar Chart */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-2">
          <h3 className="text-base font-bold text-gray-800 dark:text-white">
            إنجاز المهام هذا الأسبوع
          </h3>
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
              <span className="text-gray-500 dark:text-gray-400">مكتملة</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-slate-600" />
              <span className="text-gray-500 dark:text-gray-400">منشأة</span>
            </div>
          </div>
        </div>

        {/* SVG Bar Chart */}
        <div className="relative">
          <svg
            viewBox="0 0 700 200"
            className="w-full h-48"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Grid lines */}
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1="0"
                y1={i * 45 + 10}
                x2="700"
                y2={i * 45 + 10}
                stroke="currentColor"
                className="text-gray-100 dark:text-slate-700/50"
                strokeWidth="1"
              />
            ))}

            {weekData.map((d, i) => {
              const x = i * 100 + 15;
              const barWidth = 30;
              const createdHeight =
                maxBar > 0 ? (d.created / maxBar) * 150 : 0;
              const completedHeight =
                maxBar > 0 ? (d.completed / maxBar) * 150 : 0;

              return (
                <g key={i}>
                  {/* Created bar (background) */}
                  <rect
                    x={x}
                    y={180 - createdHeight}
                    width={barWidth}
                    height={createdHeight}
                    rx="4"
                    fill="currentColor"
                    className="text-gray-200 dark:text-slate-600/50"
                  />
                  {/* Completed bar */}
                  <rect
                    x={x}
                    y={180 - completedHeight}
                    width={barWidth}
                    height={completedHeight}
                    rx="4"
                    fill="url(#barGradient)"
                  />
                  {/* Value on top */}
                  {d.completed > 0 && (
                    <text
                      x={x + barWidth / 2}
                      y={175 - completedHeight}
                      textAnchor="middle"
                      className="fill-teal-600 dark:fill-teal-400 text-[11px] font-bold"
                    >
                      {d.completed}
                    </text>
                  )}
                  {/* Day label */}
                  <text
                    x={x + barWidth / 2}
                    y="198"
                    textAnchor="middle"
                    className="fill-gray-500 dark:fill-gray-400 text-[11px]"
                  >
                    {d.day}
                  </text>
                </g>
              );
            })}

            <defs>
              <linearGradient
                id="barGradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#14b8a6" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors"
          >
            <div className="flex items-center gap-3 flex-wrap">
              <div
                className={`p-2.5 bg-gradient-to-br ${card.color} rounded-xl text-white shadow-lg`}
              >
                {card.icon}
              </div>
              <div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
                  {card.label}
                </p>
                <p className="text-base sm:text-lg font-bold text-gray-800 dark:text-white">
                  {card.value}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Row: Donut + Stat Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Donut Chart - Priority Distribution */}
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <h3 className="text-base font-bold text-gray-800 dark:text-white mb-5">
            توزيع المهام حسب الأولوية
          </h3>

          <div className="flex items-center justify-center">
            <div className="relative">
              <svg width="180" height="180" viewBox="0 0 180 180">
                {/* Background circle */}
                <circle
                  cx="90"
                  cy="90"
                  r="70"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="20"
                  className="text-gray-100 dark:text-slate-700/50"
                />
                {/* High priority */}
                <circle
                  cx="90"
                  cy="90"
                  r="70"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="20"
                  strokeDasharray={`${(donutData.highPct / 100) * 440} 440`}
                  strokeDashoffset="0"
                  transform="rotate(-90 90 90)"
                  className="transition-all duration-700"
                />
                {/* Medium priority */}
                <circle
                  cx="90"
                  cy="90"
                  r="70"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="20"
                  strokeDasharray={`${(donutData.mediumPct / 100) * 440} 440`}
                  strokeDashoffset={`${-(donutData.highPct / 100) * 440}`}
                  transform="rotate(-90 90 90)"
                  className="transition-all duration-700"
                />
                {/* Low priority */}
                <circle
                  cx="90"
                  cy="90"
                  r="70"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="20"
                  strokeDasharray={`${(donutData.lowPct / 100) * 440} 440`}
                  strokeDashoffset={`${-((donutData.highPct + donutData.mediumPct) / 100) * 440}`}
                  transform="rotate(-90 90 90)"
                  className="transition-all duration-700"
                />
              </svg>
              {/* Center text */}
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className="text-2xl font-bold text-gray-800 dark:text-white">
                  {donutData.total}
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  إجمالي
                </span>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex justify-center gap-4 mt-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                عالية ({additionalStats.high})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                متوسطة ({additionalStats.medium})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                منخفضة ({additionalStats.low})
              </span>
            </div>
          </div>
        </div>

        {/* Detailed Stats */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <h3 className="text-base font-bold text-gray-800 dark:text-white mb-5">
            تفاصيل الأداء
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {[
              {
                icon: <CheckCircle className="w-6 h-6" />,
                label: "إجمالي المهام",
                value: stats.total,
                color: "from-blue-500 to-blue-600",
                textColor: "text-blue-600 dark:text-blue-400",
              },
              {
                icon: <Target className="w-6 h-6" />,
                label: "المهام المكتملة",
                value: stats.completed,
                color: "from-emerald-500 to-emerald-600",
                textColor: "text-emerald-600 dark:text-emerald-400",
              },
              {
                icon: <Flame className="w-6 h-6" />,
                label: "وقت التركيز الكلي",
                value: `${additionalStats.totalFocusMinutes} د`,
                color: "from-purple-500 to-purple-600",
                textColor: "text-purple-600 dark:text-purple-400",
              },
              {
                icon: <TrendingUp className="w-6 h-6" />,
                label: "جلسات البومودورو",
                value: additionalStats.totalSessions,
                color: "from-teal-500 to-teal-600",
                textColor: "text-teal-600 dark:text-teal-400",
              },
              {
                icon: <AlertTriangle className="w-6 h-6" />,
                label: "مهام عالية الأولوية",
                value: additionalStats.high,
                color: "from-red-500 to-red-600",
                textColor: "text-red-600 dark:text-red-400",
              },
              {
                icon: <Clock className="w-6 h-6" />,
                label: "مهام نشطة",
                value: stats.active,
                color: "from-amber-500 to-amber-600",
                textColor: "text-amber-600 dark:text-amber-400",
              },
            ].map((card) => (
              <div
                key={card.label}
                className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-700/30 border border-gray-100 dark:border-slate-600/30 transition-colors"
              >
                <div
                  className={`p-2.5 bg-gradient-to-br ${card.color} rounded-xl text-white shadow-md`}
                >
                  {card.icon}
                </div>
                <div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {card.label}
                  </p>
                  <p
                    className={`text-xl font-bold ${card.textColor}`}
                  >
                    {card.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Priority bars */}
          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-slate-700/50">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
              توزيع الأولويات
            </h4>
            <div className="space-y-3">
              {[
                {
                  label: "عالية",
                  count: additionalStats.high,
                  color: "bg-red-500",
                  lightColor: "bg-red-100 dark:bg-red-500/10",
                  max: Math.max(additionalStats.high, additionalStats.medium, additionalStats.low, 1),
                },
                {
                  label: "متوسطة",
                  count: additionalStats.medium,
                  color: "bg-amber-500",
                  lightColor: "bg-amber-100 dark:bg-amber-500/10",
                  max: Math.max(additionalStats.high, additionalStats.medium, additionalStats.low, 1),
                },
                {
                  label: "منخفضة",
                  count: additionalStats.low,
                  color: "bg-emerald-500",
                  lightColor: "bg-emerald-100 dark:bg-emerald-500/10",
                  max: Math.max(additionalStats.high, additionalStats.medium, additionalStats.low, 1),
                },
              ].map((p) => (
                <div key={p.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600 dark:text-gray-300 text-xs">
                      {p.label}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400 text-xs font-medium">
                      {p.count} مهمة
                    </span>
                  </div>
                  <div
                    className={`w-full ${p.lightColor} rounded-full h-2.5 overflow-hidden`}
                  >
                    <div
                      className={`h-full ${p.color} rounded-full transition-all duration-700 ease-out`}
                      style={{
                        width: `${(p.count / p.max) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
