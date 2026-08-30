"use client";

import { useState, useCallback } from "react";
import { Todo } from "@/types/todo";
import { Sparkles, Loader2, X, ChevronDown, ChevronUp } from "lucide-react";

interface AISchedulerProps {
  todos: Todo[];
  onUpdate: (id: string, updates: Partial<Todo>) => Promise<void>;
}

interface ScheduleProposal {
  todoId: string;
  title: string;
  currentDueDate: string | null;
  proposedDate: string;
  reason: string;
}

export const AIScheduler = ({ todos, onUpdate }: AISchedulerProps) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [proposals, setProposals] = useState<ScheduleProposal[]>([]);
  const [showPanel, setShowPanel] = useState(false);

  const analyzeTasks = useCallback(() => {
    setIsAnalyzing(true);
    setShowPanel(true);

    // Simulate AI analysis
    setTimeout(() => {
      const today = new Date();
      const activeTasks = todos.filter(
        (t) =>
          !t.is_completed &&
          t.due_date &&
          new Date(t.due_date).getTime() <= today.getTime()
      );

      const overdueTasks = activeTasks.filter((t) => {
        const due = new Date(t.due_date!);
        return due.getTime() < today.getTime();
      });

      const highPriorityOverdue = overdueTasks.filter(
        (t) => t.priority === "high"
      );
      const mediumPriorityOverdue = overdueTasks.filter(
        (t) => t.priority === "medium"
      );
      const lowPriorityOverdue = overdueTasks.filter(
        (t) => t.priority === "low"
      );

      const newProposals: ScheduleProposal[] = [];

      // High priority: reschedule to today or tomorrow
      highPriorityOverdue.forEach((task, i) => {
        const proposedDate = new Date(today);
        proposedDate.setDate(today.getDate() + (i % 2));
        newProposals.push({
          todoId: task.id,
          title: task.title,
          currentDueDate: task.due_date,
          proposedDate: proposedDate.toISOString().split("T")[0],
          reason: "أولوية عالية — يُنصح بإتمامه اليوم أو غداً",
        });
      });

      // Medium priority: spread across next 3 days
      mediumPriorityOverdue.forEach((task, i) => {
        const proposedDate = new Date(today);
        proposedDate.setDate(today.getDate() + 2 + (i % 3));
        newProposals.push({
          todoId: task.id,
          title: task.title,
          currentDueDate: task.due_date,
          proposedDate: proposedDate.toISOString().split("T")[0],
          reason: "أولوية متوسطة — توزيع متوازن على الأيام القادمة",
        });
      });

      // Low priority: push to next week
      lowPriorityOverdue.forEach((task, i) => {
        const proposedDate = new Date(today);
        proposedDate.setDate(today.getDate() + 5 + (i % 3));
        newProposals.push({
          todoId: task.id,
          title: task.title,
          currentDueDate: task.due_date,
          proposedDate: proposedDate.toISOString().split("T")[0],
          reason: "أولوية منخفضة — يمكن تأجيلها للأسبوع القادم",
        });
      });

      // Also suggest scheduling tasks with no due date
      const noDueDate = todos.filter(
        (t) => !t.is_completed && !t.due_date
      );
      noDueDate.slice(0, 3).forEach((task, i) => {
        const proposedDate = new Date(today);
        proposedDate.setDate(today.getDate() + 1 + i);
        newProposals.push({
          todoId: task.id,
          title: task.title,
          currentDueDate: null,
          proposedDate: proposedDate.toISOString().split("T")[0],
          reason: "بدون تاريخ استحقاق — يُنصح بتحديد موعد",
        });
      });

      setProposals(newProposals);
      setIsAnalyzing(false);
    }, 1500);
  }, [todos]);

  const applyProposal = async (proposal: ScheduleProposal) => {
    await onUpdate(proposal.todoId, {
      due_date: proposal.proposedDate,
    });
    setProposals((prev) => prev.filter((p) => p.todoId !== proposal.todoId));
  };

  const applyAll = async () => {
    for (const proposal of proposals) {
      await onUpdate(proposal.todoId, {
        due_date: proposal.proposedDate,
      });
    }
    setProposals([]);
    setShowPanel(false);
  };

  const dismissAll = () => {
    setProposals([]);
    setShowPanel(false);
  };

  return (
    <div className="relative">
      <button
        onClick={analyzeTasks}
        disabled={isAnalyzing}
        className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-l from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white text-sm font-medium shadow-md shadow-purple-500/20 transition-all disabled:opacity-70"
      >
        {isAnalyzing ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        إعادة تنظيم اليوم بالذكاء الاصطناعي
      </button>

      {/* Results Panel */}
      {showPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={dismissAll}
          />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl p-6 mx-4 w-full max-w-lg max-h-[80vh] overflow-y-auto border border-gray-200 dark:border-slate-700 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-purple-100 dark:bg-purple-500/10 rounded-lg">
                  <Sparkles className="w-5 h-5 text-purple-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-800 dark:text-white">
                    اقتراحات إعادة التنظيم
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {proposals.length} مهمة تحتاج لإعادة جدولة
                  </p>
                </div>
              </div>
              <button
                onClick={dismissAll}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isAnalyzing ? (
              <div className="text-center py-12">
                <Loader2 className="w-10 h-10 mx-auto text-purple-500 animate-spin mb-4" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  جارٍ تحليل المهام وتوزيعها...
                </p>
              </div>
            ) : proposals.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 mx-auto bg-emerald-100 dark:bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-4">
                  <span className="text-3xl">✨</span>
                </div>
                <h4 className="text-base font-semibold text-gray-800 dark:text-white mb-1">
                  كل شيء مرتّب!
                </h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  لا توجد مهام متأخرة تحتاج لإعادة جدولة
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2 mb-4">
                  {proposals.map((p) => (
                    <div
                      key={p.todoId}
                      className="p-3 rounded-xl border border-gray-200 dark:border-slate-600/30 bg-gray-50 dark:bg-slate-700/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 dark:text-white truncate">
                            {p.title}
                          </p>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                            {p.reason}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 text-[10px]">
                            {p.currentDueDate && (
                              <span className="text-red-500 line-through">
                                {p.currentDueDate}
                              </span>
                            )}
                            <span className="text-teal-500 font-medium">
                              ← {p.proposedDate}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => applyProposal(p)}
                          className="text-[10px] px-2 py-1 rounded-lg bg-teal-100 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400 hover:bg-teal-200 dark:hover:bg-teal-500/20 transition-colors font-medium shrink-0"
                        >
                          تطبيق
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={dismissAll}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-slate-600/50 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors text-sm font-medium"
                  >
                    تجاهل الكل
                  </button>
                  <button
                    onClick={applyAll}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-l from-purple-500 to-indigo-600 text-white font-medium text-sm hover:from-purple-600 hover:to-indigo-700 transition-all shadow-md"
                  >
                    تطبيق الكل ({proposals.length})
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
