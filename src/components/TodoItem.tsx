"use client";

import { useState } from "react";
import { Todo, Priority, SubTask, Attachment } from "@/types/todo";
import { TeamMember } from "@/types/team";
import { TeamMemberAvatar } from "./TeamMemberAvatar";
import {
  Trash2,
  Edit2,
  Check,
  X,
  Calendar,
  Flag,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Plus,
  Target,
  Clock,
  Paperclip,
  File,
  Code,
  LayoutList,
  MessageCircle,
  Users,
  DollarSign,
  User,
} from "lucide-react";
import { format, isPast, isToday, parseISO } from "date-fns";
import { ar } from "date-fns/locale";
import { useTaskBreakdown } from "@/hooks/useTaskBreakdown";
import { FocusModal } from "./FocusModal";
import { DocumentAnalyzer } from "./DocumentAnalyzer";
import { TaskDetailModal } from "./TaskDetailModal";
import { consumeAiCall, openUpgrade } from "@/lib/subscriptionStore";

const FILE_ICONS: Record<string, typeof File> = {
  pdf: File,
  txt: File,
  md: File,
  js: Code,
  ts: Code,
  tsx: Code,
  jsx: Code,
  py: Code,
  java: Code,
  cpp: Code,
  c: Code,
  html: Code,
  css: Code,
  json: Code,
  png: File,
  jpg: File,
  jpeg: File,
  gif: File,
  svg: File,
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Todo>) => Promise<void> | void;
  onUpdateSubTasks: (id: string, subTasks: SubTask[]) => Promise<void>;
  onUpdateAttachments: (id: string, attachments: Attachment[]) => Promise<void>;
  onUpdateAssignees: (id: string, assignees: string[]) => Promise<void>;
  onFocusComplete: (todoId: string, minutes: number) => Promise<void>;
  teamMembers: TeamMember[];
  currentMember: TeamMember | null;
  onSetCurrentMember: (member: TeamMember) => void;
  onSearchMembers?: (query: string) => Promise<TeamMember[]>;
}

export const TodoItem = ({
  todo,
  onToggle,
  onDelete,
  onUpdate,
  onUpdateSubTasks,
  onUpdateAttachments,
  onUpdateAssignees,
  onFocusComplete,
  teamMembers,
  currentMember,
  onSetCurrentMember,
  onSearchMembers,
}: TodoItemProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [editTitle, setEditTitle] = useState(todo.title);
  const [editDescription, setEditDescription] = useState(
    todo.description || ""
  );
  const [editPriority, setEditPriority] = useState(todo.priority);
  const [editDueDate, setEditDueDate] = useState(todo.due_date || "");
  const [editClientName, setEditClientName] = useState(todo.client_name || "");
  const [editHourlyRate, setEditHourlyRate] = useState(
    String(todo.hourly_rate ?? "")
  );

  const [showSubTasks, setShowSubTasks] = useState(false);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [showFocusModal, setShowFocusModal] = useState(false);
  const [showAnalyzer, setShowAnalyzer] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const {
    isBreaking,
    breakdownError,
    breakdownTask,
    clearError,
  } = useTaskBreakdown();

  const subTasks: SubTask[] = todo.sub_tasks || [];
  const completedSubTasks = subTasks.filter((s) => s.is_completed).length;
  const subTasksProgress =
    subTasks.length > 0
      ? Math.round((completedSubTasks / subTasks.length) * 100)
      : 0;

  const assigneeIds: string[] = todo.assignees || [];
  const assignedMembers = teamMembers.filter((m) =>
    assigneeIds.includes(m.id)
  );

  const handleSave = async () => {
    if (!editTitle.trim() || isBusy) return;
    setIsBusy(true);
    try {
      await onUpdate(todo.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        priority: editPriority,
        due_date: editDueDate || null,
        client_name: editClientName.trim() || null,
        hourly_rate:
          editHourlyRate.trim() === "" ? 0 : Number(editHourlyRate) || 0,
      });
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to update todo:", error);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancel = () => {
    setEditTitle(todo.title);
    setEditDescription(todo.description || "");
    setEditPriority(todo.priority);
    setEditDueDate(todo.due_date || "");
    setEditClientName(todo.client_name || "");
    setEditHourlyRate(String(todo.hourly_rate ?? ""));
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await onDelete(todo.id);
    } catch (error) {
      console.error("Failed to delete todo:", error);
      setIsBusy(false);
    }
  };

  const handleBreakdown = async () => {
    if (consumeAiCall() === "limited") {
      openUpgrade("unlimited_ai");
      return;
    }
    await breakdownTask(todo.id, todo.title, async (newSubTasks) => {
      await onUpdateSubTasks(todo.id, newSubTasks);
      setShowSubTasks(true);
    });
  };

  const handleToggleSubTask = async (subTaskId: string) => {
    const updated = subTasks.map((s) =>
      s.id === subTaskId ? { ...s, is_completed: !s.is_completed } : s
    );
    await onUpdateSubTasks(todo.id, updated);
  };

  const handleAddSubTask = async () => {
    if (!newSubTaskTitle.trim()) return;
    const newSubTask: SubTask = {
      id: crypto.randomUUID(),
      title: newSubTaskTitle.trim(),
      is_completed: false,
    };
    await onUpdateSubTasks(todo.id, [...subTasks, newSubTask]);
    setNewSubTaskTitle("");
  };

  const handleDeleteSubTask = async (subTaskId: string) => {
    const updated = subTasks.filter((s) => s.id !== subTaskId);
    await onUpdateSubTasks(todo.id, updated);
  };

  const handleAddAnalyzerSubTasks = async (newSubTasks: SubTask[]) => {
    const merged = [...subTasks, ...newSubTasks];
    await onUpdateSubTasks(todo.id, merged);
    setShowSubTasks(true);
  };

  const handleSaveAttachment = async (attachment: Attachment) => {
    const currentAttachments = todo.attachments || [];
    await onUpdateAttachments(todo.id, [...currentAttachments, attachment]);
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    const currentAttachments = todo.attachments || [];
    const updated = currentAttachments.filter((a) => a.id !== attachmentId);
    await onUpdateAttachments(todo.id, updated);
  };

  const priorityConfig = {
    high: {
      color: "bg-red-500",
      text: "عالية",
      textColor: "text-red-600 dark:text-red-400",
    },
    medium: {
      color: "bg-amber-500",
      text: "متوسطة",
      textColor: "text-amber-600 dark:text-amber-400",
    },
    low: {
      color: "bg-emerald-500",
      text: "منخفضة",
      textColor: "text-emerald-600 dark:text-emerald-400",
    },
  };

  const dueDate = todo.due_date ? parseISO(todo.due_date) : null;
  const isOverdue =
    dueDate && isPast(dueDate) && !isToday(dueDate) && !todo.is_completed;
  const isDueToday = dueDate && isToday(dueDate);

  return (
    <>
      <div
        className={`bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-5 border border-gray-200 dark:border-slate-700/50 transition-all duration-300 hover:shadow-md dark:hover:border-slate-600/50 cursor-pointer ${
          todo.is_completed ? "opacity-60" : ""
        } ${isOverdue ? "border-r-2 border-r-red-500" : ""}`}
        onClick={() => !isEditing && setShowDetailModal(true)}
      >
        {isEditing ? (
          <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white transition-colors"
              autoFocus
            />
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white resize-none transition-colors"
              placeholder="وصف المهمة..."
            />
            <div className="flex flex-wrap gap-2 items-center">
              {(["high", "medium", "low"] as Priority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setEditPriority(p)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium ${
                    editPriority === p
                      ? priorityConfig[p].color + " text-white"
                      : "bg-gray-200 dark:bg-slate-700/50 text-gray-600 dark:text-gray-400"
                  }`}
                >
                  {priorityConfig[p].text}
                </button>
              ))}
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-slate-700/50 text-xs text-gray-700 dark:text-gray-300 transition-colors"
              />
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gray-100 dark:bg-slate-700/50">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <input
                  type="text"
                  value={editClientName}
                  onChange={(e) => setEditClientName(e.target.value)}
                  placeholder="اسم العميل"
                  className="bg-transparent text-xs text-gray-700 dark:text-gray-300 focus:outline-none w-28"
                />
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gray-100 dark:bg-slate-700/50">
                <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={editHourlyRate}
                  onChange={(e) => setEditHourlyRate(e.target.value)}
                  placeholder="0.00"
                  className="bg-transparent text-xs text-gray-700 dark:text-gray-300 focus:outline-none w-16"
                />
                <span className="text-[10px] text-gray-400">$/س</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={isBusy}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1 transition-colors disabled:opacity-60"
              >
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                حفظ
              </button>
              <button
                onClick={handleCancel}
                className="flex-1 py-2 bg-gray-400 dark:bg-slate-600 hover:bg-gray-500 dark:hover:bg-slate-500 text-white rounded-xl flex items-center justify-center gap-1 transition-colors"
              >
                <X className="w-4 h-4" />
                إلغاء
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-start gap-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(todo.id);
                }}
                className={`mt-1 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all shrink-0 ${
                  todo.is_completed
                    ? "bg-teal-500 border-teal-500"
                    : "border-gray-300 dark:border-slate-500 hover:border-teal-400"
                }`}
              >
                {todo.is_completed && <Check className="w-4 h-4 text-white" />}
              </button>

              <div className="flex-1">
                <h3
                  className={`text-base font-semibold ${
                    todo.is_completed
                      ? "line-through text-gray-400 dark:text-gray-500"
                      : "text-gray-800 dark:text-white"
                  } transition-colors`}
                >
                  {todo.title}
                </h3>
                {todo.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 transition-colors">
                    {todo.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mt-3">
                  <span
                    className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${priorityConfig[todo.priority].textColor} bg-gray-100 dark:bg-slate-700/50 transition-colors`}
                  >
                    <Flag className="w-3 h-3" />
                    {priorityConfig[todo.priority].text}
                  </span>
                  {dueDate && (
                    <span
                      className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                        isOverdue
                          ? "bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"
                          : isDueToday
                          ? "bg-teal-100 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400"
                          : "bg-gray-100 dark:bg-slate-700/50 text-gray-500 dark:text-gray-400"
                      } transition-colors`}
                    >
                      <Calendar className="w-3 h-3" />
                      {format(dueDate, "dd MMM", { locale: ar })}
                      {isOverdue && " (متأخرة)"}
                      {isDueToday && " (اليوم)"}
                    </span>
                  )}
                  {subTasks.length > 0 && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 transition-colors">
                      {completedSubTasks}/{subTasks.length}
                    </span>
                  )}
                  {(todo.focus_minutes || 0) > 0 && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 transition-colors">
                      <Clock className="w-3 h-3" />
                      {Math.floor((todo.focus_minutes || 0) / 60)}س{" "}
                      {(todo.focus_minutes || 0) % 60}د
                    </span>
                  )}
                  {(todo.pomodoro_sessions || 0) > 0 && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 transition-colors">
                      <Target className="w-3 h-3" />
                      {todo.pomodoro_sessions} جلسة
                    </span>
                  )}
                  {todo.client_name && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 transition-colors">
                      <User className="w-3 h-3" />
                      {todo.client_name}
                    </span>
                  )}
                  {(todo.hourly_rate || 0) > 0 && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 transition-colors">
                      <DollarSign className="w-3 h-3" />
                      ${todo.hourly_rate}/س
                    </span>
                  )}
                  {(todo.hourly_rate || 0) > 0 &&
                    (todo.total_seconds_worked || 0) > 0 && (
                      <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400 transition-colors">
                        <DollarSign className="w-3 h-3" />
                        $
                        {(
                          ((todo.total_seconds_worked || 0) / 3600) *
                          (todo.hourly_rate || 0)
                        ).toFixed(2)}
                      </span>
                    )}
                </div>

                {/* Assignee Avatars on Card */}
                {assignedMembers.length > 0 && (
                  <div className="flex items-center gap-1 mt-2.5">
                    <Users className="w-3 h-3 text-gray-400 dark:text-gray-500" />
                    <div className="flex -space-x-1.5">
                      {assignedMembers.slice(0, 4).map((member) => (
                        <TeamMemberAvatar
                          key={member.id}
                          member={member}
                          size="sm"
                        />
                      ))}
                      {assignedMembers.length > 4 && (
                        <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-slate-600 flex items-center justify-center text-[9px] text-gray-500 dark:text-gray-400 font-medium ring-2 ring-white dark:ring-slate-800">
                          +{assignedMembers.length - 4}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => setShowDetailModal(true)}
                  className="p-2 text-blue-500 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-xl transition-colors"
                  title="تفاصيل المهمة"
                >
                  <LayoutList className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowFocusModal(true)}
                  disabled={todo.is_completed}
                  className="p-2 text-indigo-500 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-xl transition-colors disabled:opacity-50"
                  title="وضع التركيز"
                >
                  <Target className="w-4 h-4" />
                </button>
                <button
                  onClick={handleBreakdown}
                  disabled={isBreaking || todo.is_completed}
                  className="p-2 text-purple-500 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10 rounded-xl transition-colors disabled:opacity-50"
                  title="تفكيك المهمة بالذكاء الاصطناعي"
                >
                  {isBreaking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => setShowAnalyzer(!showAnalyzer)}
                  disabled={todo.is_completed}
                  className={`p-2 rounded-xl transition-colors disabled:opacity-50 ${
                    showAnalyzer
                      ? "text-teal-500 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10"
                      : "text-cyan-500 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/10"
                  }`}
                  title="محلل المستندات والكود"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsEditing(true)}
                  className="p-2 text-teal-500 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-xl transition-colors"
                  title="تعديل"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isBusy}
                  className="p-2 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors disabled:opacity-60"
                  title="حذف"
                >
                  {isBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Sub Tasks Section */}
            {(subTasks.length > 0 || showSubTasks) && !isEditing && (
              <div className="mt-4 border-t border-gray-100 dark:border-slate-700/50 pt-3 transition-colors">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowSubTasks(!showSubTasks);
                  }}
                  className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors w-full"
                >
                  {showSubTasks ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>المهام الفرعية ({subTasks.length})</span>
                  {subTasks.length > 0 && (
                    <div className="flex-1 mx-2 h-1.5 bg-gray-200 dark:bg-slate-700/50 rounded-full overflow-hidden transition-colors">
                      <div
                        className="h-full bg-gradient-to-l from-teal-500 to-purple-500 rounded-full transition-all duration-500"
                        style={{ width: `${subTasksProgress}%` }}
                      />
                    </div>
                  )}
                </button>

                {showSubTasks && (
                  <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                    {subTasks.map((subTask) => (
                      <div
                        key={subTask.id}
                        className="flex items-center gap-2 group"
                      >
                        <button
                          onClick={() => handleToggleSubTask(subTask.id)}
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all shrink-0 ${
                            subTask.is_completed
                              ? "bg-teal-500 border-teal-500"
                              : "border-gray-300 dark:border-slate-500 hover:border-teal-400"
                          }`}
                        >
                          {subTask.is_completed && (
                            <Check className="w-3 h-3 text-white" />
                          )}
                        </button>
                        <span
                          className={`flex-1 text-sm ${
                            subTask.is_completed
                              ? "line-through text-gray-400 dark:text-gray-500"
                              : "text-gray-700 dark:text-gray-300"
                          } transition-colors`}
                        >
                          {subTask.title}
                        </span>
                        <button
                          onClick={() => handleDeleteSubTask(subTask.id)}
                          className="p-1 text-red-400 hover:text-red-300 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="حذف"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {/* Add new sub task */}
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        type="text"
                        value={newSubTaskTitle}
                        onChange={(e) => setNewSubTaskTitle(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleAddSubTask()
                        }
                        placeholder="إضافة مهمة فرعية..."
                        className="flex-1 px-3 py-1.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                      />
                      <button
                        onClick={handleAddSubTask}
                        disabled={!newSubTaskTitle.trim()}
                        className="p-1.5 text-teal-500 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-xl transition-colors disabled:opacity-50"
                        title="إضافة"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Attachments Section */}
            {(todo.attachments?.length || 0) > 0 && !isEditing && (
              <div className="mt-3 border-t border-gray-100 dark:border-slate-700/50 pt-3 transition-colors">
                <div className="flex items-center gap-2 mb-2">
                  <Paperclip className="w-3.5 h-3.5 text-gray-400" />
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    المرفقات ({todo.attachments?.length})
                  </span>
                </div>
                <div className="space-y-1.5">
                  {todo.attachments?.map((att) => {
                    const AttIcon =
                      FILE_ICONS[att.name.split(".").pop()?.toLowerCase() || ""] ||
                      File;
                    return (
                      <div
                        key={att.id}
                        className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-slate-700/30 rounded-lg group"
                      >
                        <AttIcon className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 text-[11px] text-gray-600 dark:text-gray-400 hover:text-teal-500 dark:hover:text-teal-400 truncate transition-colors"
                        >
                          {att.name}
                        </a>
                        <span className="text-[9px] text-gray-400 dark:text-gray-500 shrink-0">
                          {formatFileSize(att.size)}
                        </span>
                        <button
                          onClick={() => handleDeleteAttachment(att.id)}
                          className="p-0.5 text-red-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          title="حذف المرفق"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Breakdown Error */}
            {breakdownError && (
              <div className="mt-3 p-2 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl flex items-center justify-between transition-colors">
                <span className="text-xs text-red-500 dark:text-red-400">
                  {breakdownError}
                </span>
                <button
                  onClick={clearError}
                  className="text-red-400 hover:text-red-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Document Analyzer */}
            {showAnalyzer && !isEditing && (
              <DocumentAnalyzer
                todoId={todo.id}
                onAddSubTasks={handleAddAnalyzerSubTasks}
                onSaveAttachment={handleSaveAttachment}
              />
            )}
          </div>
        )}
        <FocusModal
          todo={todo}
          isOpen={showFocusModal}
          onClose={() => setShowFocusModal(false)}
          onUpdateSubTasks={onUpdateSubTasks}
          onFocusComplete={onFocusComplete}
          onUpdate={onUpdate}
        />
      </div>

      {/* Task Detail Modal */}
      <TaskDetailModal
        todo={todo}
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        onUpdate={onUpdate}
        onUpdateSubTasks={onUpdateSubTasks}
        onUpdateAssignees={onUpdateAssignees}
        members={teamMembers}
        currentMember={currentMember}
        onSetCurrentMember={onSetCurrentMember}
        onSearchMembers={onSearchMembers}
      />
    </>
  );
};
