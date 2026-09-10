"use client";

import { useState, useEffect, useRef } from "react";
import { Priority, TodoInput } from "@/types/todo";
import { parseSmartInput } from "@/lib/smartParse";
import { Plus, Calendar, Flag, Loader2, Sparkles, X, Type, AlignLeft, CheckCircle2, Mic, Crown } from "lucide-react";
import { VoiceToTask } from "./VoiceToTask";
import { useSubscription, openUpgrade, canUse } from "@/lib/subscriptionStore";
import { useSystemConfig } from "@/lib/systemConfigStore";

interface TodoFormProps {
  onAdd: (todo: TodoInput) => Promise<void>;
}

export const TodoForm = ({ onAdd }: TodoFormProps) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useSubscription();
  useSystemConfig();
  const canUseVoice = canUse("voice_to_task");

  const [detectedPriority, setDetectedPriority] = useState(false);
  const [detectedDate, setDetectedDate] = useState(false);
  const [detectedPriorityLabel, setDetectedPriorityLabel] = useState("");
  const [detectedDateLabel, setDetectedDateLabel] = useState("");

  const [priorityManuallySet, setPriorityManuallySet] = useState(false);
  const [dateManuallySet, setDateManuallySet] = useState(false);

  const [cleanTitle, setCleanTitle] = useState("");

  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleVoiceDetected = (data: {
    title: string;
    priority: Priority;
    dueDate: string;
    description?: string;
  }) => {
    setTitle(data.title);
    setPriority(data.priority);
    setPriorityManuallySet(true);
    setDueDate(data.dueDate);
    setDateManuallySet(true);
    if (data.description) {
      setDescription(data.description);
    }
  };

  useEffect(() => {
    if (!title.trim()) {
      setDetectedPriority(false);
      setDetectedDate(false);
      setDetectedPriorityLabel("");
      setDetectedDateLabel("");
      setCleanTitle("");
      if (!priorityManuallySet) setPriority("medium");
      if (!dateManuallySet) {
        setDueDate(new Date().toISOString().split("T")[0]);
      }
      return;
    }

    const result = parseSmartInput(title);

    if (result.detectedPriority && !priorityManuallySet) {
      setPriority(result.priority!);
      setDetectedPriority(true);
      setDetectedPriorityLabel(result.detectedPriorityLabel || "");
    } else if (!priorityManuallySet) {
      setDetectedPriority(false);
    }

    if (result.detectedDate && !dateManuallySet) {
      setDueDate(result.dueDate!);
      setDetectedDate(true);
      setDetectedDateLabel(result.detectedDateLabel || "");
    } else if (!dateManuallySet) {
      setDetectedDate(false);
    }

    setCleanTitle(result.cleanTitle);
  }, [title, priorityManuallySet, dateManuallySet]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const titleToSend = cleanTitle || title.trim();

      await onAdd({
        title: titleToSend,
        description: description.trim() || undefined,
        priority,
        due_date: dueDate,
      });

      setTitle("");
      setDescription("");
      setPriority("medium");
      setDueDate(new Date().toISOString().split("T")[0]);
      setDetectedPriority(false);
      setDetectedDate(false);
      setDetectedPriorityLabel("");
      setDetectedDateLabel("");
      setCleanTitle("");
      setPriorityManuallySet(false);
      setDateManuallySet(false);

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);

      titleRef.current?.focus();
    } catch (err) {
      console.error("Failed to add todo:", err);
      setError("حدث خطأ أثناء إضافة المهمة");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handlePriorityChange = (p: Priority) => {
    setPriority(p);
    setPriorityManuallySet(true);
    setDetectedPriority(false);
  };

  const handleDateChange = (date: string) => {
    setDueDate(date);
    setDateManuallySet(true);
    setDetectedDate(false);
  };

  const clearDetectedPriority = () => {
    setPriority("medium");
    setPriorityManuallySet(true);
    setDetectedPriority(false);
  };

  const clearDetectedDate = () => {
    setDueDate(new Date().toISOString().split("T")[0]);
    setDateManuallySet(true);
    setDetectedDate(false);
  };

  const priorityConfig = {
    high: {
      gradient: "from-red-500 to-rose-600",
      activeGradient: "from-red-500 to-rose-600",
      shadow: "shadow-red-500/30",
      label: "عالية",
      emoji: "🔴",
      bg: "bg-red-50 dark:bg-red-500/10",
      text: "text-red-600 dark:text-red-400",
      border: "border-red-200 dark:border-red-500/20",
    },
    medium: {
      gradient: "from-amber-400 to-yellow-500",
      activeGradient: "from-amber-400 to-yellow-500",
      shadow: "shadow-amber-500/30",
      label: "متوسطة",
      emoji: "🟡",
      bg: "bg-amber-50 dark:bg-amber-500/10",
      text: "text-amber-600 dark:text-amber-400",
      border: "border-amber-200 dark:border-amber-500/20",
    },
    low: {
      gradient: "from-emerald-400 to-green-500",
      activeGradient: "from-emerald-400 to-green-500",
      shadow: "shadow-green-500/30",
      label: "منخفضة",
      emoji: "🟢",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
      text: "text-emerald-600 dark:text-emerald-400",
      border: "border-emerald-200 dark:border-emerald-500/20",
    },
  };

  const hasDetectedValues = detectedPriority || detectedDate;

  const formatDateLabel = (dateStr: string): string => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);

    if (date.getTime() === today.getTime()) return "اليوم";
    if (date.getTime() === tomorrow.getTime()) return "غداً";
    if (date.getTime() === dayAfter.getTime()) return "بعد غد";

    const dayNames = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    const dayName = dayNames[date.getDay()];
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${dayName} ${day}/${month}`;
  };

  return (
    <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-4 md:p-6 border border-gray-200 dark:border-slate-700/50 transition-colors shadow-sm">
      <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-5 flex items-center gap-2 transition-colors">
        <div className="p-1.5 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-lg">
          <Plus className="w-4 h-4 text-white" />
        </div>
        إضافة مهمة جديدة
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title Input with Mic Button */}
        <div className="relative">
          <div className="relative flex items-center">
            <Type className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              ref={titleRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="اكتب مهمة... (مثال: ضروري إنجاز التقرير بكره)"
              className="w-full pl-24 pr-4 py-3.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all text-sm"
              required
            />
            
            {/* Right side icons */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {title.trim() && (
                <Sparkles className="w-4 h-4 text-teal-400 animate-pulse" />
              )}
              {isMounted && canUseVoice ? (
                <VoiceToTask onDetected={handleVoiceDetected} />
              ) : (
                <button
                  type="button"
                  onClick={() => openUpgrade("voice_to_task")}
                  className="relative flex-shrink-0 p-2.5 rounded-xl bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-gray-400 hover:bg-gradient-to-br hover:from-teal-500 hover:to-emerald-600 hover:text-white transition-all duration-300 group"
                  title="الإدخال الصوتي متاح في Pro"
                >
                  <span className="absolute -top-1.5 -left-1.5 p-0.5 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full shadow">
                    <Crown className="w-2.5 h-2.5 text-white" />
                  </span>
                  <Mic className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Smart Detection Badges */}
        {hasDetectedValues && (
          <div className="flex flex-wrap gap-2 animate-in slide-in-from-top-2 duration-300">
            {detectedPriority && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20 transition-all">
                <Flag className="w-3 h-3" />
                الأولوية: {detectedPriorityLabel}
                <button
                  type="button"
                  onClick={clearDetectedPriority}
                  className="ml-1 p-0.5 rounded-full hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {detectedDate && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-teal-50 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-500/20 transition-all">
                <Calendar className="w-3 h-3" />
                التاريخ: {detectedDateLabel}
                <button
                  type="button"
                  onClick={clearDetectedDate}
                  className="ml-1 p-0.5 rounded-full hover:bg-teal-100 dark:hover:bg-teal-500/20 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Description */}
        <div className="relative">
          <AlignLeft className="absolute left-3 top-3 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="وصف المهمة (اختياري)..."
            rows={2}
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all resize-none text-sm"
          />
        </div>

        {/* Due Date */}
        <div className="relative">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all text-sm"
            required
          />
          {detectedDate && (
            <span className="absolute right-10 top-1/2 -translate-y-1/2 text-xs text-teal-500 dark:text-teal-400 font-medium">
              {formatDateLabel(dueDate)}
            </span>
          )}
        </div>

        {/* Priority Buttons */}
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-300 mb-2 transition-colors">
            <Flag className="w-4 h-4 text-teal-500" />
            الأولوية
          </label>
          <div className="flex flex-col sm:flex-row rounded-xl overflow-hidden border border-gray-200 dark:border-slate-600/50 transition-colors">
            {(["high", "medium", "low"] as Priority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handlePriorityChange(p)}
                className={`flex-1 py-2.5 font-medium text-sm transition-all flex items-center justify-center gap-1.5 ${
                  priority === p
                    ? `bg-gradient-to-r ${priorityConfig[p].activeGradient} text-white shadow-lg ${priorityConfig[p].shadow}`
                    : "bg-gray-100 dark:bg-slate-700/50 hover:bg-gray-200 dark:hover:bg-slate-600/50 text-gray-500 dark:text-gray-400"
                }`}
              >
                <span>{priorityConfig[p].emoji}</span>
                <span>{priorityConfig[p].label}</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
            <X className="w-4 h-4 text-red-500" />
            <p className="text-sm text-red-600 dark:text-red-400 font-medium">{error}</p>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting || !title.trim()}
          className={`w-full py-3.5 font-bold rounded-xl shadow-lg transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${
            showSuccess
              ? "bg-gradient-to-l from-emerald-500 to-green-600 text-white shadow-emerald-500/30"
              : "bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white shadow-teal-500/20 hover:shadow-teal-500/30"
          }`}
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : showSuccess ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <Plus className="w-5 h-5" />
          )}
          {showSuccess ? "تمت الإضافة بنجاح!" : "إضافة المهمة"}
          {!showSuccess && (
            <span className="text-xs opacity-75 bg-white/10 px-2 py-0.5 rounded-md">
              Enter
            </span>
          )}
        </button>
      </form>
    </div>
  );
};
