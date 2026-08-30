"use client";

import { useMemo } from "react";
import { Todo } from "@/types/todo";
import { TeamMember } from "@/types/team";
import {
  CheckCircle,
  Clock,
  AlertTriangle,
  ListTodo,
  TrendingUp,
  Users,
} from "lucide-react";

interface AnalyticsDashboardProps {
  stats: { total: number; completed: number; active: number; progress: number };
  todos: Todo[];
  members: TeamMember[];
}

export const AnalyticsDashboard = ({
  stats,
  todos,
  members,
}: AnalyticsDashboardProps) => {
  const analytics = useMemo(() => {
    const now = new Date();

    const overdueTasks = todos.filter(
      (t) =>
        !t.is_completed &&
        t.due_date &&
        new Date(t.due_date) < new Date(now.getFullYear(), now.getMonth(), now.getDate())
    ).length;

    const pendingTasks = todos.filter((t) => !t.is_completed).length;

    const completionRate =
      stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    const high = todos.filter((t) => t.priority === "high").length;
    const medium = todos.filter((t) => t.priority === "medium").length;
    const low = todos.filter((t) => t.priority === "low").length;

    const weekData: { day: string; completed: number }[] = [];
    const weekDays = ["سبت", "أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const completedToday = todos.filter(
        (t) => t.is_completed && t.created_at?.startsWith(dateStr)
      ).length;
      weekData.push({
        day: weekDays[(d.getDay() + 1) % 7],
        completed: completedToday,
      });
    }

    const teamPerformance = members.map((member) => {
      const assigned = todos.filter(
        (t) => t.assignees?.includes(member.id)
      ).length;
      const completedByMember = todos.filter(
        (t) => t.assignees?.includes(member.id) && t.is_completed
      ).length;
      return {
        name: member.name,
        color: member.color,
        assigned,
        completed: completedByMember,
      };
    }).filter((m) => m.assigned > 0)
      .sort((a, b) => b.assigned - a.assigned)
      .slice(0, 6);

    return {
      total: stats.total,
      completed: stats.completed,
      pending: pendingTasks,
      overdue: overdueTasks,
      completionRate,
      high,
      medium,
      low,
      weekData,
      teamPerformance,
    };
  }, [todos, stats, members]);

  const kpiCards = [
    {
      icon: <ListTodo className="w-6 h-6" />,
      label: "إجمالي المهام",
      value: analytics.total,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-500/10",
      textColor: "text-blue-600 dark:text-blue-400",
    },
    {
      icon: <CheckCircle className="w-6 h-6" />,
      label: "المهام المكتملة",
      value: analytics.completed,
      subtitle: `${analytics.completionRate}%`,
      color: "from-emerald-500 to-emerald-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-500/10",
      textColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      icon: <Clock className="w-6 h-6" />,
      label: "المهام المعلقة",
      value: analytics.pending,
      color: "from-amber-500 to-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-500/10",
      textColor: "text-amber-600 dark:text-amber-400",
    },
    {
      icon: <AlertTriangle className="w-6 h-6" />,
      label: "المهام المتأخرة",
      value: analytics.overdue,
      color: "from-red-500 to-red-600",
      bgColor: "bg-red-50 dark:bg-red-500/10",
      textColor: "text-red-600 dark:text-red-400",
    },
  ];

  const donutTotal = analytics.high + analytics.medium + analytics.low || 1;
  const highPct = (analytics.high / donutTotal) * 100;
  const mediumPct = (analytics.medium / donutTotal) * 100;
  const lowPct = (analytics.low / donutTotal) * 100;
  const circumference = 2 * Math.PI * 60;

  const maxWeek = Math.max(...analytics.weekData.map((d) => d.completed), 1);
  const maxTeam = Math.max(
    ...analytics.teamPerformance.map((m) => m.assigned),
    1
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
          >
              <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              <div
                className={`p-3 bg-gradient-to-br ${card.color} rounded-xl text-white shadow-lg`}
              >
                {card.icon}
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">
                  {card.label}
                </p>
                <div className="flex items-baseline gap-2">
                  <p className={`text-xl sm:text-2xl font-bold ${card.textColor}`}>
                    {card.value}
                  </p>
                  {card.subtitle && (
                    <span className="text-xs font-medium text-emerald-500 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                      {card.subtitle}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Priority Distribution Donut Chart */}
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <h3 className="text-base font-bold text-gray-800 dark:text-white mb-5">
            توزيع الأولويات
          </h3>

          <div className="flex items-center justify-center">
            <div className="relative">
              <svg width="180" height="180" viewBox="0 0 180 180">
                <circle
                  cx="90"
                  cy="90"
                  r="60"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="18"
                  className="text-gray-100 dark:text-slate-700/50"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="60"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="18"
                  strokeDasharray={`${(highPct / 100) * circumference} ${circumference}`}
                  strokeDashoffset="0"
                  transform="rotate(-90 90 90)"
                  strokeLinecap="round"
                  className="transition-all duration-700"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="60"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="18"
                  strokeDasharray={`${(mediumPct / 100) * circumference} ${circumference}`}
                  strokeDashoffset={`${-(highPct / 100) * circumference}`}
                  transform="rotate(-90 90 90)"
                  strokeLinecap="round"
                  className="transition-all duration-700"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="60"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="18"
                  strokeDasharray={`${(lowPct / 100) * circumference} ${circumference}`}
                  strokeDashoffset={`${-((highPct + mediumPct) / 100) * circumference}`}
                  transform="rotate(-90 90 90)"
                  strokeLinecap="round"
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className="text-2xl font-bold text-gray-800 dark:text-white">
                  {donutTotal}
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  إجمالي
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 sm:gap-5 mt-5">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 shadow-sm" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                عالية ({analytics.high})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500 shadow-sm" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                متوسطة ({analytics.medium})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm" />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                منخفضة ({analytics.low})
              </span>
            </div>
          </div>
        </div>

        {/* Weekly Completion Trend */}
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-bold text-gray-800 dark:text-white">
              معدل الإنجاز الأسبوعي
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>آخر 7 أيام</span>
            </div>
          </div>

          <svg
            viewBox="0 0 700 200"
            className="w-full h-48"
            preserveAspectRatio="xMidYMid meet"
          >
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

            {analytics.weekData.map((d, i) => {
              const x = i * 100 + 20;
              const barWidth = 40;
              const barHeight =
                maxWeek > 0 ? (d.completed / maxWeek) * 150 : 0;

              return (
                <g key={i}>
                  <rect
                    x={x}
                    y={180 - barHeight}
                    width={barWidth}
                    height={barHeight}
                    rx="6"
                    fill="url(#weeklyGradient)"
                    className="transition-all duration-500"
                  />
                  {d.completed > 0 && (
                    <text
                      x={x + barWidth / 2}
                      y={175 - barHeight}
                      textAnchor="middle"
                      className="fill-teal-600 dark:fill-teal-400 text-[12px] font-bold"
                    >
                      {d.completed}
                    </text>
                  )}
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
                id="weeklyGradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#14b8a6" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Team Performance */}
      {analytics.teamPerformance.length > 0 && (
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <div className="flex items-center gap-2 mb-5">
            <Users className="w-5 h-5 text-teal-500 dark:text-teal-400" />
            <h3 className="text-base font-bold text-gray-800 dark:text-white">
              أداء أعضاء الفريق
            </h3>
          </div>

          <div className="space-y-4">
            {analytics.teamPerformance.map((member) => (
              <div key={member.name}>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-2 gap-1">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md shrink-0"
                      style={{ backgroundColor: member.color }}
                    >
                      {member.name[0]}
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {member.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs flex-wrap">
                    <span className="text-gray-500 dark:text-gray-400">
                      {member.assigned} مسندة
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {member.completed} مكتملة
                    </span>
                  </div>
                </div>
                <div className="relative h-3 bg-gray-100 dark:bg-slate-700/50 rounded-full overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${(member.assigned / maxTeam) * 100}%`,
                      backgroundColor: member.color,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-emerald-400 dark:bg-emerald-500 transition-all duration-700 ease-out"
                    style={{
                      width: `${(member.completed / maxTeam) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5 mt-4 pt-4 border-t border-gray-100 dark:border-slate-700/50">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-full bg-gray-300 dark:bg-slate-600" />
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                المسندة
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-full bg-emerald-400" />
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                المكتملة
              </span>
            </div>
          </div>
        </div>
      )}

      {/* No team data placeholder */}
      {analytics.teamPerformance.length === 0 && (
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-5 h-5 text-teal-500 dark:text-teal-400" />
            <h3 className="text-base font-bold text-gray-800 dark:text-white">
              أداء أعضاء الفريق
            </h3>
          </div>
          <div className="text-center py-8">
            <p className="text-sm text-gray-400 dark:text-gray-500">
              أضف مهام لأعضاء الفريق لرؤية إحصائيات الأداء
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
