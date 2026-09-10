"use client";

import { useState, useEffect } from "react";
import { Todo, SubTask } from "@/types/todo";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Check,
  Clock,
  Target,
  Coffee,
  Plus,
  Minus,
  DollarSign,
  User,
  Timer,
} from "lucide-react";
import { usePomodoro } from "@/hooks/usePomodoro";

interface FocusModalProps {
  todo: Todo;
  isOpen: boolean;
  onClose: () => void;
  onUpdateSubTasks: (id: string, subTasks: SubTask[]) => Promise<void>;
  onFocusComplete: (todoId: string, minutes: number) => Promise<void>;
  onUpdate: (id: string, updates: Partial<Todo>) => Promise<void> | void;
}

const QUICK_DURATIONS = [15, 25, 45, 60];

export const FocusModal = ({
  todo,
  isOpen,
  onClose,
  onUpdateSubTasks,
  onFocusComplete,
  onUpdate,
}: FocusModalProps) => {
  const [subTasks, setSubTasks] = useState<SubTask[]>(todo.sub_tasks || []);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [billingClient, setBillingClient] = useState(todo.client_name || "");
  const [billingRate, setBillingRate] = useState(
    String(todo.hourly_rate ?? "")
  );
  const [manualMinutes, setManualMinutes] = useState("");
  const [isSavingBilling, setIsSavingBilling] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [billingSaved, setBillingSaved] = useState(false);

  const handlePomodoroComplete = async (durationMinutes: number) => {
    await onFocusComplete(todo.id, durationMinutes);
  };

  const pomodoro = usePomodoro({
    initialMinutes: 25,
    onComplete: handlePomodoroComplete,
  });

  const [customInputValue, setCustomInputValue] = useState(
    pomodoro.durationMinutes.toString()
  );

  const handleQuickDuration = (minutes: number) => {
    if (!pomodoro.isEditable) return;
    pomodoro.setDuration(minutes);
    setCustomInputValue(minutes.toString());
    setIsCustomMode(false);
  };

  const handleCustomInputChange = (value: string) => {
    setCustomInputValue(value);
    const num = parseInt(value, 10);
    if (!isNaN(num) && num >= 1 && num <= 120) {
      pomodoro.setDuration(num);
    }
  };

  const handleCustomInputBlur = () => {
    const num = parseInt(customInputValue, 10);
    if (isNaN(num) || num < 1 || num > 120) {
      setCustomInputValue(pomodoro.durationMinutes.toString());
    } else {
      pomodoro.setDuration(num);
    }
    setIsCustomMode(false);
  };

  const handleIncrement = (amount: number) => {
    if (!pomodoro.isEditable) return;
    const newDuration = pomodoro.durationMinutes + amount;
    pomodoro.setDuration(newDuration);
    setCustomInputValue(newDuration.toString());
  };

  const handleToggleSubTask = (subTaskId: string) => {
    const updated = subTasks.map((s) =>
      s.id === subTaskId ? { ...s, is_completed: !s.is_completed } : s
    );
    setSubTasks(updated);
    onUpdateSubTasks(todo.id, updated);
  };

  const handleAddSubTask = () => {
    if (!newSubTaskTitle.trim()) return;
    const newSubTask: SubTask = {
      id: crypto.randomUUID(),
      title: newSubTaskTitle.trim(),
      is_completed: false,
    };
    const updated = [...subTasks, newSubTask];
    setSubTasks(updated);
    onUpdateSubTasks(todo.id, updated);
    setNewSubTaskTitle("");
  };

  const handleDeleteSubTask = (subTaskId: string) => {
    const updated = subTasks.filter((s) => s.id !== subTaskId);
    setSubTasks(updated);
    onUpdateSubTasks(todo.id, updated);
  };

  const handleClose = () => {
    pomodoro.stopAlert();
    onClose();
  };

  const handleSaveBilling = async () => {
    setIsSavingBilling(true);
    setBillingError(null);
    setBillingSaved(false);
    try {
      const rate = billingRate.trim() === "" ? 0 : Number(billingRate);
      if (Number.isNaN(rate) || rate < 0) {
        setBillingError("أدخل سعراً صحيحاً بالساعة ($)");
        return;
      }
      await onUpdate(todo.id, {
        client_name: billingClient.trim() || null,
        hourly_rate: rate,
      });
      setBillingSaved(true);
      setTimeout(() => setBillingSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save billing info:", err);
      setBillingError("حدث خطأ أثناء حفظ بيانات الفوترة");
    } finally {
      setIsSavingBilling(false);
    }
  };

  const handleLogManualTime = async () => {
    const minutes = parseInt(manualMinutes, 10);
    if (Number.isNaN(minutes) || minutes <= 0) return;
    setBillingError(null);
    try {
      const currentSeconds = todo.total_seconds_worked || 0;
      await onUpdate(todo.id, {
        total_seconds_worked: currentSeconds + minutes * 60,
      });
      setManualMinutes("");
    } catch (err) {
      console.error("Failed to log worked time:", err);
      setBillingError("حدث خطأ أثناء تسجيل الوقت");
    }
  };

  const totalSeconds = todo.total_seconds_worked || 0;
  const totalHours =
    Math.floor(totalSeconds / 3600) + (totalSeconds % 3600) / 3600;
  const hourlyRate = todo.hourly_rate || 0;
  const earnedAmount = hourlyRate > 0 ? totalHours * hourlyRate : 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-gray-900 via-indigo-950 to-gray-900 flex flex-col items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-20 left-20 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-lg">
        <button
          onClick={handleClose}
          className="absolute -top-12 left-0 text-white/60 hover:text-white transition-colors p-2"
          title="إغلاق وضع التركيز"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-white/80 text-sm mb-4">
            <Target className="w-4 h-4" />
            وضع التركيز
          </div>
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">
            {todo.title}
          </h2>
          {todo.description && (
            <p className="text-white/60 text-sm">{todo.description}</p>
          )}
        </div>

        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 mb-6">
          <div className="relative w-48 h-48 mx-auto mb-6">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="96"
                cy="96"
                r="88"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="96"
                cy="96"
                r="88"
                stroke="url(#gradient)"
                strokeWidth="8"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 88}`}
                strokeDashoffset={`${2 * Math.PI * 88 * (1 - pomodoro.progress / 100)}`}
                className="transition-all duration-1000"
              />
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#c084fc" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-mono font-bold text-white tracking-wider">
                {pomodoro.formattedTime}
              </span>
              <span className="text-white/60 text-sm mt-1">
                {pomodoro.state === "completed"
                  ? "تم الانتهاء!"
                  : pomodoro.state === "running"
                  ? "جاري التركيز..."
                  : pomodoro.state === "paused"
                  ? "متوقف مؤقتاً"
                  : "جاهز للبدء"}
              </span>
            </div>
          </div>

          {pomodoro.isEditable && (
            <div className="mb-6">
              <div className="flex items-center justify-center gap-2 mb-3">
                {QUICK_DURATIONS.map((duration) => (
                  <button
                    key={duration}
                    onClick={() => handleQuickDuration(duration)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      pomodoro.durationMinutes === duration && !isCustomMode
                        ? "bg-indigo-500 text-white shadow-lg"
                        : "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
                    }`}
                  >
                    {duration} دقيقة
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => handleIncrement(-5)}
                  disabled={pomodoro.durationMinutes <= 5}
                  className="p-1.5 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customInputValue}
                    onChange={(e) => handleCustomInputChange(e.target.value)}
                    onFocus={() => setIsCustomMode(true)}
                    onBlur={handleCustomInputBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-12 text-center bg-transparent text-white font-mono text-lg focus:outline-none"
                  />
                  <span className="text-white/60 text-sm">دقيقة</span>
                </div>

                <button
                  onClick={() => handleIncrement(5)}
                  disabled={pomodoro.durationMinutes >= 120}
                  className="p-1.5 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-4">
            {pomodoro.state === "idle" && (
              <button
                onClick={pomodoro.start}
                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-xl hover:scale-105"
              >
                <Play className="w-5 h-5" />
                ابدأ الجلسة
              </button>
            )}

            {pomodoro.state === "running" && (
              <button
                onClick={pomodoro.pause}
                className="flex items-center gap-2 px-6 py-3 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 rounded-xl font-medium transition-all border border-yellow-500/30"
              >
                <Pause className="w-5 h-5" />
                إيقاف مؤقت
              </button>
            )}

            {pomodoro.state === "paused" && (
              <>
                <button
                  onClick={pomodoro.resume}
                  className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-xl"
                >
                  <Play className="w-5 h-5" />
                  استئناف
                </button>
                <button
                  onClick={pomodoro.reset}
                  className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-medium transition-all"
                >
                  <RotateCcw className="w-5 h-5" />
                  إعادة
                </button>
              </>
            )}

            {pomodoro.state === "completed" && (
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-2 text-green-400">
                  <Coffee className="w-6 h-6" />
                  <span className="text-lg font-medium">
                    أحسنت! استرح قليلاً
                  </span>
                </div>
                <button
                  onClick={pomodoro.reset}
                  className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-medium transition-all"
                >
                  <RotateCcw className="w-5 h-5" />
                  جلسة جديدة
                </button>
              </div>
            )}

            <button
              onClick={pomodoro.toggleSound}
              className={`p-3 rounded-xl transition-all ${
                pomodoro.soundEnabled
                  ? "bg-white/20 text-white"
                  : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
              }`}
              title={pomodoro.soundEnabled ? "إيقاف الصوت" : "تشغيل صوت هادئ"}
            >
              {pomodoro.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
          <h3 className="text-white font-medium mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            المهام الفرعية ({subTasks.filter((s) => s.is_completed).length}/
            {subTasks.length})
          </h3>

          <div className="space-y-2 max-h-48 overflow-y-auto mb-4">
            {subTasks.map((subTask) => (
              <div
                key={subTask.id}
                className="flex items-center gap-3 group"
              >
                <button
                  onClick={() => handleToggleSubTask(subTask.id)}
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all shrink-0 ${
                    subTask.is_completed
                      ? "bg-green-500 border-green-500"
                      : "border-white/30 hover:border-white/60"
                  }`}
                >
                  {subTask.is_completed && (
                    <Check className="w-3 h-3 text-white" />
                  )}
                </button>
                <span
                  className={`flex-1 text-sm ${
                    subTask.is_completed
                      ? "line-through text-white/40"
                      : "text-white/90"
                  }`}
                >
                  {subTask.title}
                </span>
                <button
                  onClick={() => handleDeleteSubTask(subTask.id)}
                  className="p-1 text-white/40 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                  title="حذف"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newSubTaskTitle}
              onChange={(e) => setNewSubTaskTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddSubTask()}
              placeholder="إضافة مهمة فرعية..."
              className="flex-1 px-3 py-2 text-sm rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
            />
            <button
              onClick={handleAddSubTask}
              disabled={!newSubTaskTitle.trim()}
              className="px-3 py-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
              title="إضافة"
            >
              <Check className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Freelance Billing Panel */}
        <div className="mt-4 bg-white/10 backdrop-blur-lg rounded-2xl p-6">
          <h3 className="text-white font-medium mb-4 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-teal-400" />
            الفوترة ($/ساعة)
          </h3>

          <div className="space-y-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs text-white/60 mb-1.5">
                <User className="w-3.5 h-3.5" />
                اسم العميل (اختياري)
              </label>
              <input
                type="text"
                value={billingClient}
                onChange={(e) => setBillingClient(e.target.value)}
                placeholder="مثال: Acme Corp"
                className="w-full px-3 py-2 text-sm rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-teal-400/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs text-white/60 mb-1.5">
                  <DollarSign className="w-3.5 h-3.5" />
                  السعر بالساعة ($/س)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={billingRate}
                  onChange={(e) => setBillingRate(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-teal-400/60"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs text-white/60 mb-1.5">
                  <Timer className="w-3.5 h-3.5" />
                  تسجيل وقت يدوي (د)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={manualMinutes}
                    onChange={(e) => setManualMinutes(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && handleLogManualTime()
                    }
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 focus:outline-none focus:border-teal-400/60"
                  />
                  <button
                    onClick={handleLogManualTime}
                    disabled={!manualMinutes || Number(manualMinutes) <= 0}
                    className="px-3 py-2 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    إضافة
                  </button>
                </div>
              </div>
            </div>

            {/* Live totals */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-white/50">الوقت المُسجَّل</p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {totalHours.toFixed(2)} ساعة
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-white/50">السعر</p>
                <p className="text-sm font-bold text-teal-300 mt-0.5">
                  ${hourlyRate} / س
                </p>
              </div>
              <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-400/20">
                <p className="text-[10px] text-teal-200/60">الإجمالي</p>
                <p className="text-sm font-bold text-teal-300 mt-0.5">
                  ${earnedAmount.toFixed(2)}
                </p>
              </div>
            </div>

            {billingError && (
              <p className="text-xs text-red-400">{billingError}</p>
            )}

            <button
              onClick={handleSaveBilling}
              disabled={isSavingBilling}
              className={`w-full py-2.5 rounded-xl text-sm font-medium transition-all disabled:opacity-60 ${
                billingSaved
                  ? "bg-emerald-500 text-white"
                  : "bg-white/10 hover:bg-white/20 text-white"
              }`}
            >
              {isSavingBilling
                ? "جارٍ الحفظ..."
                : billingSaved
                ? "تم الحفظ ✓"
                : "حفظ بيانات الفوترة"}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-white/60 text-sm">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>
              {Math.floor(totalSeconds / 3600)} ساعة{" "}
              {Math.floor((totalSeconds % 3600) / 60)} دقيقة
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4" />
            <span>{todo.pomodoro_sessions || 0} جلسة مكتملة</span>
          </div>
          {hourlyRate > 0 && (
            <div className="flex items-center gap-2 text-teal-400">
              <DollarSign className="w-4 h-4" />
              <span>${earnedAmount.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
