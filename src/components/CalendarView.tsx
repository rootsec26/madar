"use client";

import { useMemo, useState } from "react";
import { Todo } from "@/types/todo";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Calendar,
  Flag,
  Check,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ar } from "date-fns/locale";

interface CalendarViewProps {
  todos: Todo[];
}

export const CalendarView = ({ todos }: CalendarViewProps) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthName = currentDate.toLocaleDateString("ar", {
    month: "long",
    year: "numeric",
  });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const tasksByDate = useMemo(() => {
    const map: Record<string, Todo[]> = {};
    todos.forEach((todo) => {
      if (todo.due_date) {
        const key = todo.due_date.split("T")[0];
        if (!map[key]) map[key] = [];
        map[key].push(todo);
      }
    });
    return map;
  }, [todos]);

  const days = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    days.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(d);
  }

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(todayStr);
  };

  const selectedDayTasks = selectedDate ? tasksByDate[selectedDate] || [] : [];

  const weekDays = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

  return (
    <div className="space-y-6">
      {/* Calendar Card */}
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-gray-800 dark:text-white">
              {monthName}
            </h2>
            <button
              onClick={goToToday}
              className="text-xs px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400 hover:bg-teal-200 dark:hover:bg-teal-500/20 transition-colors font-medium"
            >
              اليوم
            </button>
          </div>
          <div className="flex gap-1">
            <button
              onClick={prevMonth}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={nextMonth}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-500 dark:text-gray-400 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-2">
          {weekDays.map((day) => (
            <div
              key={day}
              className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 py-2"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {days.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} />;

            const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const dayTasks = tasksByDate[dateStr] || [];
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            const hasTasks = dayTasks.length > 0;
            const completedCount = dayTasks.filter(
              (t) => t.is_completed
            ).length;

            return (
              <button
                key={day}
                onClick={() => setSelectedDate(dateStr)}
                className={`relative p-1.5 sm:p-2 min-h-[56px] sm:min-h-[72px] rounded-xl border text-right transition-all duration-200 ${
                  isSelected
                    ? "bg-teal-100 dark:bg-teal-500/15 border-teal-400 dark:border-teal-500/40 ring-1 ring-teal-300 dark:ring-teal-500/30"
                    : isToday
                    ? "bg-teal-50 dark:bg-teal-500/10 border-teal-300 dark:border-teal-500/30"
                    : hasTasks
                    ? "bg-gray-50 dark:bg-slate-700/30 border-gray-200 dark:border-slate-600/30 hover:border-gray-300 dark:hover:border-slate-500/40"
                    : "border-transparent hover:bg-gray-50 dark:hover:bg-slate-700/20 hover:border-gray-200 dark:hover:border-slate-600/30"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-sm font-medium ${
                      isToday
                        ? "text-teal-600 dark:text-teal-400 font-bold"
                        : isSelected
                        ? "text-teal-700 dark:text-teal-300 font-semibold"
                        : "text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {day}
                  </span>
                  {hasTasks && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        completedCount === dayTasks.length
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                          : "bg-gray-200 dark:bg-slate-600 text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      {completedCount}/{dayTasks.length}
                    </span>
                  )}
                </div>
                {hasTasks && (
                  <div className="mt-1.5 space-y-0.5">
                    {dayTasks.slice(0, 3).map((task) => (
                      <div
                        key={task.id}
                        className={`text-[9px] px-1 py-0.5 rounded truncate leading-tight ${
                          task.is_completed
                            ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 line-through"
                            : task.priority === "high"
                            ? "bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400"
                            : task.priority === "medium"
                            ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400"
                            : "bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400"
                        }`}
                      >
                        {task.title}
                      </div>
                    ))}
                    {dayTasks.length > 3 && (
                      <span className="text-[8px] text-gray-400 dark:text-gray-500 block">
                        +{dayTasks.length - 3} أخرى
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-2 sm:gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-slate-700/50">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-red-400" />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              مهمة مهمة
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-amber-400" />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              متوسطة
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-blue-400" />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              منخفضة
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-emerald-400" />
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              مكتملة
            </span>
          </div>
        </div>
      </div>

      {/* Day Detail Panel */}
      {selectedDate && (
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 w-full max-w-full box-border overflow-hidden transition-colors">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-teal-500" />
              <h3 className="text-base font-bold text-gray-800 dark:text-white">
                {(() => {
                  try {
                    return format(parseISO(selectedDate), "EEEE dd MMMM yyyy", {
                      locale: ar,
                    });
                  } catch {
                    return selectedDate;
                  }
                })()}
              </h3>
            </div>
            <button
              onClick={() => setSelectedDate(null)}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {selectedDayTasks.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="w-12 h-12 mx-auto text-gray-300 dark:text-slate-600 mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                لا توجد مهام في هذا اليوم
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedDayTasks.map((task) => (
                <div
                  key={task.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                    task.is_completed
                      ? "bg-emerald-50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20"
                      : "bg-gray-50 dark:bg-slate-700/30 border-gray-200 dark:border-slate-600/30"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                      task.is_completed
                        ? "bg-teal-500 border-teal-500"
                        : "border-gray-300 dark:border-slate-500"
                    }`}
                  >
                    {task.is_completed && (
                      <Check className="w-3 h-3 text-white" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.is_completed
                          ? "line-through text-gray-400 dark:text-gray-500"
                          : "text-gray-800 dark:text-white"
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {task.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                      task.priority === "high"
                        ? "bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"
                        : task.priority === "medium"
                        ? "bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : "bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    <Flag className="w-2.5 h-2.5" />
                    {task.priority === "high"
                      ? "عالية"
                      : task.priority === "medium"
                      ? "متوسطة"
                      : "منخفضة"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
