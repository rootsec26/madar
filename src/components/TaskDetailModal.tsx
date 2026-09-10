"use client";

import { useState } from "react";
import { Todo, SubTask, Priority } from "@/types/todo";
import { TeamMember } from "@/types/team";
import { TeamMemberAvatar } from "./TeamMemberAvatar";
import { AssigneeSelector } from "./AssigneeSelector";
import { TaskComments } from "./TaskComments";
import { useTaskComments } from "@/hooks/useTeam";
import {
  X,
  Calendar,
  Flag,
  Check,
  Loader2,
  MessageCircle,
  Users,
  ChevronDown,
  ChevronUp,
  Plus,
  DollarSign,
  User,
  Timer,
} from "lucide-react";
import { format, isPast, isToday, parseISO } from "date-fns";
import { ar } from "date-fns/locale";

interface TaskDetailModalProps {
  todo: Todo;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Todo>) => void;
  onUpdateSubTasks: (id: string, subTasks: SubTask[]) => Promise<void>;
  onUpdateAssignees: (id: string, assignees: string[]) => Promise<void>;
  members: TeamMember[];
  currentMember: TeamMember | null;
  onSetCurrentMember: (member: TeamMember) => void;
  onSearchMembers?: (query: string) => Promise<TeamMember[]>;
}

export const TaskDetailModal = ({
  todo,
  isOpen,
  onClose,
  onUpdate,
  onUpdateSubTasks,
  onUpdateAssignees,
  members,
  currentMember,
  onSetCurrentMember,
  onSearchMembers,
}: TaskDetailModalProps) => {
  const [activeTab, setActiveTab] = useState<"details" | "comments">("details");
  const [showSubTasks, setShowSubTasks] = useState(true);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [detailClient, setDetailClient] = useState(todo.client_name || "");
  const [detailRate, setDetailRate] = useState(String(todo.hourly_rate ?? ""));
  const [isSavingBilling, setIsSavingBilling] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  const handleSaveBilling = async () => {
    setIsSavingBilling(true);
    setBillingError(null);
    try {
      const rate = detailRate.trim() === "" ? 0 : Number(detailRate);
      if (Number.isNaN(rate) || rate < 0) {
        setBillingError("أدخل سعراً صحيحاً بالساعة ($)");
        return;
      }
      await onUpdate(todo.id, {
        client_name: detailClient.trim() || null,
        hourly_rate: rate,
      });
    } catch (err) {
      console.error("Failed to save billing info:", err);
      setBillingError("حدث خطأ أثناء حفظ بيانات الفوترة");
    } finally {
      setIsSavingBilling(false);
    }
  };

  const totalSeconds = todo.total_seconds_worked || 0;
  const totalHours =
    Math.floor(totalSeconds / 3600) + (totalSeconds % 3600) / 3600;
  const hourlyRate = todo.hourly_rate || 0;
  const earnedAmount = hourlyRate > 0 ? totalHours * hourlyRate : 0;

  const subTasks: SubTask[] = todo.sub_tasks || [];
  const assigneeIds: string[] = todo.assignees || [];
  const assignedMembers = members.filter((m) => assigneeIds.includes(m.id));

  const dueDate = todo.due_date ? parseISO(todo.due_date) : null;
  const isOverdue =
    dueDate && isPast(dueDate) && !isToday(dueDate) && !todo.is_completed;

  if (!isOpen) return null;

  const priorityConfig = {
    high: { color: "bg-red-500", text: "عالية", textColor: "text-red-600 dark:text-red-400" },
    medium: { color: "bg-amber-500", text: "متوسطة", textColor: "text-amber-600 dark:text-amber-400" },
    low: { color: "bg-emerald-500", text: "منخفضة", textColor: "text-emerald-600 dark:text-emerald-400" },
  };

  const handleToggleAssignee = async (memberId: string) => {
    const newAssignees = assigneeIds.includes(memberId)
      ? assigneeIds.filter((id) => id !== memberId)
      : [...assigneeIds, memberId];
    await onUpdateAssignees(todo.id, newAssignees);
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

  const handleToggleSubTask = async (subTaskId: string) => {
    const updated = subTasks.map((s) =>
      s.id === subTaskId ? { ...s, is_completed: !s.is_completed } : s
    );
    await onUpdateSubTasks(todo.id, updated);
  };

  const handleDeleteSubTask = async (subTaskId: string) => {
    const updated = subTasks.filter((s) => s.id !== subTaskId);
    await onUpdateSubTasks(todo.id, updated);
  };

  const handleAddMember = async (name: string, color: string, username?: string) => {
    try {
      const res = await fetch("/api/team-members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color, username }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      console.error("Failed to add member:", err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onUpdate(todo.id, { is_completed: !todo.is_completed })}
              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all shrink-0 ${
                todo.is_completed
                  ? "bg-teal-500 border-teal-500"
                  : "border-gray-300 dark:border-slate-500 hover:border-teal-400"
              }`}
            >
              {todo.is_completed && <Check className="w-4 h-4 text-white" />}
            </button>
            <h2
              className={`text-lg font-bold ${
                todo.is_completed
                  ? "line-through text-gray-400 dark:text-gray-500"
                  : "text-gray-800 dark:text-white"
              }`}
            >
              {todo.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 dark:border-slate-700">
          <button
            onClick={() => setActiveTab("details")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors border-b-2 ${
              activeTab === "details"
                ? "border-teal-500 text-teal-600 dark:text-teal-400"
                : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            <Users className="w-4 h-4" />
            التفاصيل والإسناد
          </button>
          <button
            onClick={() => setActiveTab("comments")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors border-b-2 ${
              activeTab === "comments"
                ? "border-teal-500 text-teal-600 dark:text-teal-400"
                : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            التعليقات
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === "details" ? (
            <div className="space-y-4">
              {/* Description */}
              {todo.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {todo.description}
                </p>
              )}

              {/* Metadata */}
              <div className="flex flex-wrap gap-2">
                <span
                  className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${priorityConfig[todo.priority].textColor} bg-gray-100 dark:bg-slate-700/50`}
                >
                  <Flag className="w-3 h-3" />
                  {priorityConfig[todo.priority].text}
                </span>
                {dueDate && (
                  <span
                    className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                      isOverdue
                        ? "bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"
                        : "bg-gray-100 dark:bg-slate-700/50 text-gray-500 dark:text-gray-400"
                    }`}
                  >
                    <Calendar className="w-3 h-3" />
                    {format(dueDate, "dd MMMM yyyy", { locale: ar })}
                  </span>
                )}
              </div>

              {/* Billing Section */}
              <div className="border-t border-gray-100 dark:border-slate-700 pt-3">
                <div className="flex items-center gap-2 mb-3">
                  <DollarSign className="w-4 h-4 text-teal-500" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    الفوترة (Freelance)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mb-1">
                      <User className="w-3.5 h-3.5" />
                      اسم العميل
                    </label>
                    <input
                      type="text"
                      value={detailClient}
                      onChange={(e) => setDetailClient(e.target.value)}
                      placeholder="Acme Corp"
                      className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mb-1">
                      <DollarSign className="w-3.5 h-3.5" />
                      السعر بالساعة ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={detailRate}
                      onChange={(e) => setDetailRate(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/30">
                    <p className="text-[10px] text-gray-400 dark:text-gray-500">
                      الوقت المُسجَّل
                    </p>
                    <p className="text-sm font-bold text-gray-800 dark:text-white mt-0.5 flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5 text-gray-400" />
                      {totalHours.toFixed(2)} س
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/30">
                    <p className="text-[10px] text-gray-400 dark:text-gray-500">
                      السعر
                    </p>
                    <p className="text-sm font-bold text-gray-800 dark:text-white mt-0.5">
                      ${hourlyRate}/س
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-500/10">
                    <p className="text-[10px] text-teal-500/70 dark:text-teal-400/70">
                      الإجمالي
                    </p>
                    <p className="text-sm font-bold text-teal-600 dark:text-teal-400 mt-0.5">
                      ${earnedAmount.toFixed(2)}
                    </p>
                  </div>
                </div>

                {billingError && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-2">
                    {billingError}
                  </p>
                )}

                <button
                  onClick={handleSaveBilling}
                  disabled={isSavingBilling}
                  className="mt-3 w-full py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {isSavingBilling ? "جارٍ الحفظ..." : "حفظ بيانات الفوترة"}
                </button>
              </div>

              {/* Assignee Section */}
              <div className="border-t border-gray-100 dark:border-slate-700 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    الأعضاء المسندون
                  </span>
                  <AssigneeSelector
                    members={members}
                    selectedIds={assigneeIds}
                    onToggle={handleToggleAssignee}
                    onAddMember={handleAddMember}
                    onSearchMembers={onSearchMembers}
                  />
                </div>
                {assignedMembers.length > 0 ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {assignedMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-1.5 bg-gray-50 dark:bg-slate-700/30 rounded-full pl-2 pr-1 py-0.5"
                      >
                        <TeamMemberAvatar
                          member={member}
                          size="sm"
                          showTooltip={false}
                        />
                        <span className="text-xs text-gray-600 dark:text-gray-400">
                          {member.name}
                        </span>
                        <button
                          onClick={() => handleToggleAssignee(member.id)}
                          className="p-0.5 text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    لم يتم إسناد أي عضو بعد
                  </p>
                )}
              </div>

              {/* Sub Tasks */}
              <div className="border-t border-gray-100 dark:border-slate-700 pt-3">
                <button
                  onClick={() => setShowSubTasks(!showSubTasks)}
                  className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors w-full"
                >
                  {showSubTasks ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>المهام الفرعية ({subTasks.length})</span>
                </button>

                {showSubTasks && (
                  <div className="mt-2 space-y-2">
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
                          }`}
                        >
                          {subTask.title}
                        </span>
                        <button
                          onClick={() => handleDeleteSubTask(subTask.id)}
                          className="p-1 text-red-400 hover:text-red-300 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    <div className="flex items-center gap-2 mt-2">
                      <input
                        type="text"
                        value={newSubTaskTitle}
                        onChange={(e) => setNewSubTaskTitle(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleAddSubTask()
                        }
                        placeholder="إضافة مهمة فرعية..."
                        className="flex-1 px-3 py-1.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400"
                      />
                      <button
                        onClick={handleAddSubTask}
                        disabled={!newSubTaskTitle.trim()}
                        className="p-1.5 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-xl transition-colors disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Comments Tab */
            <TaskComments taskId={todo.id} currentMember={currentMember} />
          )}
        </div>
      </div>
    </div>
  );
};
