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
} from "lucide-react";
import { usePomodoro } from "@/hooks/usePomodoro";

interface FocusModalProps {
  todo: Todo;
  isOpen: boolean;
  onClose: () => void;
  onUpdateSubTasks: (id: string, subTasks: SubTask[]) => Promise<void>;
  onFocusComplete: (todoId: string, minutes: number) => Promise<void>;
}

const QUICK_DURATIONS = [15, 25, 45, 60];

export const FocusModal = ({
  todo,
  isOpen,
  onClose,
  onUpdateSubTasks,
  onFocusComplete,
}: FocusModalProps) => {
  const [subTasks, setSubTasks] = useState<SubTask[]>(todo.sub_tasks || []);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);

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

        <div className="mt-6 flex items-center justify-center gap-6 text-white/60 text-sm">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>
              {Math.floor((todo.focus_minutes || 0) / 60)} ساعة{" "}
              {(todo.focus_minutes || 0) % 60} دقيقة
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4" />
            <span>{todo.pomodoro_sessions || 0} جلسة مكتملة</span>
          </div>
        </div>
      </div>
    </div>
  );
};
