"use client";

import { useState, useRef, useEffect } from "react";
import { TeamMember, Team, TeamMembership } from "@/types/team";
import { Todo } from "@/types/todo";
import { useTeams } from "@/hooks/useTeams";
import { useBroadcast } from "@/hooks/useBroadcast";
import { supabase } from "@/lib/supabase";
import {
  Users,
  ClipboardList,
  FolderOpen,
  Shield,
  UserPlus,
  Check,
  X,
  Trash2,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Edit,
  Ban,
  Eye,
  Crown,
  Settings,
  Download,
  RotateCcw,
  Send,
  Search,
  AlertTriangle,
} from "lucide-react";

type AdminTab = "users" | "tasks" | "teams" | "system";

interface AdminPanelProps {
  members: TeamMember[];
  allTodos: Todo[];
  onAddTodo: (todo: { title: string; description?: string; priority: "high" | "medium" | "low"; due_date?: string }) => Promise<void>;
  onUpdateTodo: (id: string, updates: Partial<Todo>) => Promise<void>;
  onDeleteTodo: (id: string) => Promise<void>;
  onUpdateMember: (id: string, updates: Partial<Pick<TeamMember, "name" | "username" | "color" | "role">>) => Promise<TeamMember>;
  onDeleteMember: (id: string) => Promise<void>;
  onChangeRole: (id: string, role: "admin" | "member" | "viewer") => Promise<TeamMember>;
}

export const AdminPanel = ({
  members,
  allTodos,
  onAddTodo,
  onUpdateTodo,
  onDeleteTodo,
  onUpdateMember,
  onDeleteMember,
  onChangeRole,
}: AdminPanelProps) => {
  const [activeTab, setActiveTab] = useState<AdminTab>("users");
  const { teams, memberships, createTeam, deleteTeam, updateTeam, inviteMember, acceptInvitation, rejectInvitation, removeMember } = useTeams();
  const { publishAnnouncement } = useBroadcast();
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDesc, setNewTeamDesc] = useState("");
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [expandedTeams, setExpandedTeams] = useState<Set<string>>(new Set());

  const [editingMember, setEditingMember] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [showUserTasks, setShowUserTasks] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const [editingTodo, setEditingTodo] = useState<string | null>(null);
  const [editTodoTitle, setEditTodoTitle] = useState("");
  const [editTodoPriority, setEditTodoPriority] = useState<"high" | "medium" | "low">("medium");
  const [showDeleteTodoConfirm, setShowDeleteTodoConfirm] = useState<string | null>(null);

  const [editingTeam, setEditingTeam] = useState<string | null>(null);
  const [editTeamName, setEditTeamName] = useState("");
  const [editTeamDesc, setEditTeamDesc] = useState("");
  const [showDeleteTeamConfirm, setShowDeleteTeamConfirm] = useState<string | null>(null);

  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [broadcastSent, setBroadcastSent] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [systemSearch, setSystemSearch] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (toast) {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => setToast(null), 3000);
    }
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [toast]);

  const tabs = [
    { id: "users" as AdminTab, label: "المستخدمون", icon: Users },
    { id: "tasks" as AdminTab, label: "المهام", icon: ClipboardList },
    { id: "teams" as AdminTab, label: "الفرق", icon: FolderOpen },
    { id: "system" as AdminTab, label: "إعدادات النظام ⚙️", icon: Settings },
  ];

  const filteredTodos = selectedUser
    ? allTodos.filter((t) => {
        const member = members.find((m) => m.username === selectedUser);
        return member && t.assignees?.includes(member.id);
      })
    : allTodos;

  const filteredMembers = systemSearch
    ? members.filter(
        (m) =>
          m.name.toLowerCase().includes(systemSearch.toLowerCase()) ||
          (m.username && m.username.toLowerCase().includes(systemSearch.toLowerCase()))
      )
    : members;

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
  };

  const handleCreateTeam = async () => {
    if (!newTeamName.trim()) return;
    try {
      const owner = members.find((m) => m.username === "rootsec26");
      if (owner) {
        await createTeam(newTeamName.trim(), newTeamDesc.trim(), owner.id);
        setNewTeamName("");
        setNewTeamDesc("");
        setShowCreateTeam(false);
        showToast("تم إنشاء الفريق بنجاح");
      }
    } catch (err) {
      console.error("Error creating team:", err);
      showToast("حدث خطأ أثناء إنشاء الفريق", "error");
    }
  };

  const toggleTeamExpand = (teamId: string) => {
    setExpandedTeams((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) {
        next.delete(teamId);
      } else {
        next.add(teamId);
      }
      return next;
    });
  };

  const getTeamMembers = (teamId: string) => {
    return memberships
      .filter((m) => m.team_id === teamId)
      .map((membership) => ({
        ...membership,
        member: members.find((m) => m.id === membership.member_id),
      }));
  };

  const getPendingMembers = (teamId: string) => {
    return memberships.filter(
      (m) => m.team_id === teamId && m.status === "pending"
    );
  };

  const handleUpdateMember = async (memberId: string) => {
    try {
      await onUpdateMember(memberId, { name: editName, username: editUsername });
      setEditingMember(null);
      showToast("تم تحديث بيانات المستخدم بنجاح");
    } catch (err) {
      console.error("Error updating member:", err);
      showToast("حدث خطأ أثناء تحديث البيانات", "error");
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      await onDeleteMember(memberId);
      setShowDeleteConfirm(null);
      setShowUserTasks(null);
      showToast("تم حذف المستخدم بنجاح");
    } catch (err) {
      console.error("Error deleting member:", err);
      showToast("حدث خطأ أثناء حذف المستخدم", "error");
    }
  };

  const handleChangeRole = async (memberId: string, newRole: "admin" | "member" | "viewer") => {
    try {
      await onChangeRole(memberId, newRole);
      showToast("تم تغيير الدور بنجاح");
    } catch (err) {
      console.error("Error changing role:", err);
      showToast("حدث خطأ أثناء تغيير الدور", "error");
    }
  };

  const handleUpdateTodo = async (todoId: string) => {
    try {
      await onUpdateTodo(todoId, { title: editTodoTitle, priority: editTodoPriority });
      setEditingTodo(null);
      showToast("تم تحديث المهمة بنجاح");
    } catch (err) {
      console.error("Error updating todo:", err);
      showToast("حدث خطأ أثناء تحديث المهمة", "error");
    }
  };

  const handleDeleteTodo = async (todoId: string) => {
    try {
      await onDeleteTodo(todoId);
      setShowDeleteTodoConfirm(null);
      showToast("تم حذف المهمة بنجاح");
    } catch (err) {
      console.error("Error deleting todo:", err);
      showToast("حدث خطأ أثناء حذف المهمة", "error");
    }
  };

  const handleUpdateTeam = async (teamId: string) => {
    try {
      await updateTeam(teamId, { name: editTeamName, description: editTeamDesc });
      setEditingTeam(null);
      showToast("تم تحديث الفريق بنجاح");
    } catch (err) {
      console.error("Error updating team:", err);
      showToast("حدث خطأ أثناء تحديث الفريق", "error");
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    try {
      await deleteTeam(teamId);
      setShowDeleteTeamConfirm(null);
      showToast("تم حذف الفريق بنجاح");
    } catch (err) {
      console.error("Error deleting team:", err);
      showToast("حدث خطأ أثناء حذف الفريق", "error");
    }
  };

  const handleBroadcast = async () => {
    if (!broadcastMessage.trim()) return;
    try {
      await publishAnnouncement(broadcastMessage);
      setBroadcastMessage("");
      setShowBroadcast(false);
      setBroadcastSent(true);
      setTimeout(() => setBroadcastSent(false), 3000);
      showToast("تم نشر الإشعار العام لجميع المستخدمين بنجاح 🚀");
    } catch (err) {
      console.error("Error publishing announcement:", err);
      showToast("حدث خطأ أثناء نشر الإشعار", "error");
    }
  };

  const handleResetAllTodos = async () => {
    try {
      for (const todo of allTodos) {
        await onDeleteTodo(todo.id);
      }
      setShowResetConfirm(false);
      showToast("تم حذف جميع المهام بنجاح");
    } catch (err) {
      console.error("Error resetting todos:", err);
      showToast("حدث خطأ أثناء حذف المهام", "error");
    }
  };

  const handleExportJSON = () => {
    const exportData = {
      exportDate: new Date().toISOString(),
      users: members,
      tasks: allTodos,
      teams: teams,
      memberships: memberships,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `admin_export_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("تم التصدير بنجاح (JSON)");
  };

  const handleExportCSV = () => {
    const userHeaders = ["ID", "Name", "Username", "Role", "Created At", "Task Count"];
    const userRows = members.map((m) => [
      m.id,
      m.name,
      m.username || "",
      m.role,
      new Date(m.created_at).toLocaleDateString("ar-EG"),
      allTodos.filter((t) => t.assignees?.includes(m.id)).length,
    ]);

    const taskHeaders = ["ID", "Title", "Priority", "Completed", "Created At", "Assignee Count"];
    const taskRows = allTodos.map((t) => [
      t.id,
      t.title,
      t.priority,
      t.is_completed ? "Yes" : "No",
      new Date(t.created_at).toLocaleDateString("ar-EG"),
      t.assignees?.length || 0,
    ]);

    const userCSV = [userHeaders.join(","), ...userRows.map((r) => r.join(","))].join("\n");
    const taskCSV = [taskHeaders.join(","), ...taskRows.map((r) => r.join(","))].join("\n");

    const combinedCSV = `=== USERS ===\n${userCSV}\n\n=== TASKS ===\n${taskCSV}`;

    const blob = new Blob([combinedCSV], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `admin_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("تم التصدير بنجاح (CSV)");
  };

  const renderToast = () => {
    if (!toast) return null;
    return (
      <div
        className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-fadeIn ${
          toast.type === "success"
            ? "bg-green-500 text-white"
            : "bg-red-500 text-white"
        }`}
      >
        {toast.type === "success" ? (
          <Check className="w-5 h-5" />
        ) : (
          <AlertTriangle className="w-5 h-5" />
        )}
        <span className="text-sm font-medium">{toast.message}</span>
      </div>
    );
  };

  const renderUsersTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
          جميع المستخدمين ({members.length})
        </h3>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-slate-700/50">
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  المستخدم
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  اسم المستخدم
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الدور
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  تاريخ الإنشاء
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  المهام
                </th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الإجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {filteredMembers.map((member) => {
                const taskCount = allTodos.filter(
                  (t) => t.assignees?.includes(member.id)
                ).length;
                const memberTasks = allTodos.filter(
                  (t) => t.assignees?.includes(member.id)
                );
                const isEditing = editingMember === member.id;
                const isViewingTasks = showUserTasks === member.id;
                const isConfirmingDelete = showDeleteConfirm === member.id;

                return (
                  <tr
                    key={member.id}
                    className="hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2 py-1 text-sm rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
                        />
                      ) : (
                        <div className="flex items-center gap-3">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                            style={{ backgroundColor: member.color }}
                          >
                            {member.name[0]}
                          </div>
                          <span className="text-sm font-medium text-gray-800 dark:text-white">
                            {member.name}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editUsername}
                          onChange={(e) => setEditUsername(e.target.value)}
                          className="w-full px-2 py-1 text-sm rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
                          dir="ltr"
                        />
                      ) : (
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          @{member.username || "غير محدد"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={member.role}
                        onChange={(e) => handleChangeRole(member.id, e.target.value as "admin" | "member" | "viewer")}
                        className={`px-2 py-1 text-xs rounded-full border-0 focus:ring-2 focus:ring-teal-500/50 cursor-pointer ${
                          member.role === "admin"
                            ? "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400"
                            : member.role === "viewer"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400"
                            : "bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-gray-300"
                        }`}
                      >
                        <option value="admin">مدير</option>
                        <option value="member">عضو</option>
                        <option value="viewer">مشاهد</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {new Date(member.created_at).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {taskCount}
                    </td>
                    <td className="px-4 py-3">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1 justify-center">
                          <span className="text-xs text-red-500 ml-2">حذف؟</span>
                          <button
                            onClick={() => handleDeleteMember(member.id)}
                            className="p-1 text-white bg-red-500 hover:bg-red-600 rounded transition-colors"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(null)}
                            className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isEditing ? (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleUpdateMember(member.id)}
                            className="p-1.5 text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10 rounded-lg transition-colors"
                            title="حفظ"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingMember(null)}
                            className="p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                            title="إلغاء"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => {
                              setEditingMember(member.id);
                              setEditName(member.name);
                              setEditUsername(member.username || "");
                            }}
                            className="p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors"
                            title="تعديل"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setShowUserTasks(isViewingTasks ? null : member.id);
                            }}
                            className="p-1.5 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-lg transition-colors"
                            title="عرض المهام"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(member.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showUserTasks && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-4">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-gray-800 dark:text-white">
              مهام {members.find((m) => m.id === showUserTasks)?.name} (
              {allTodos.filter((t) => t.assignees?.includes(showUserTasks!)).length})
            </h4>
            <button
              onClick={() => setShowUserTasks(null)}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {allTodos
              .filter((t) => t.assignees?.includes(showUserTasks!))
              .map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center justify-between p-2 bg-gray-50 dark:bg-slate-700/50 rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        todo.is_completed ? "bg-green-500" : "bg-blue-500"
                      }`}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {todo.title}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      todo.priority === "high"
                        ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400"
                        : todo.priority === "medium"
                        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400"
                        : "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400"
                    }`}
                  >
                    {todo.priority === "high"
                      ? "عالية"
                      : todo.priority === "medium"
                      ? "متوسطة"
                      : "منخفضة"}
                  </span>
                </div>
              ))}
            {allTodos.filter((t) => t.assignees?.includes(showUserTasks!)).length === 0 && (
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 py-4">
                لا توجد مهام مسندة لهذا المستخدم
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderTasksTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
          جميع المهام ({allTodos.length})
        </h3>
        <select
          value={selectedUser || ""}
          onChange={(e) => setSelectedUser(e.target.value || null)}
          className="px-4 py-2 text-sm rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
        >
          <option value="">جميع المستخدمين</option>
          {members.map((member) => (
            <option key={member.id} value={member.username || ""}>
              {member.name} (@{member.username || "غير محدد"})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-slate-700/50">
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  المهمة
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الأولوية
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الحالة
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الموكلون
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600 dark:text-gray-300">
                  تاريخ الإنشاء
                </th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-600 dark:text-gray-300">
                  الإجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {filteredTodos.slice(0, 50).map((todo) => {
                const isEditing = editingTodo === todo.id;
                const isConfirmingDelete = showDeleteTodoConfirm === todo.id;

                return (
                  <tr
                    key={todo.id}
                    className="hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editTodoTitle}
                          onChange={(e) => setEditTodoTitle(e.target.value)}
                          className="w-full px-2 py-1 text-sm rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
                        />
                      ) : (
                        <span className="text-sm font-medium text-gray-800 dark:text-white">
                          {todo.title}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editTodoPriority}
                          onChange={(e) => setEditTodoPriority(e.target.value as "high" | "medium" | "low")}
                          className="px-2 py-1 text-xs rounded-full border-0 focus:ring-2 focus:ring-teal-500/50"
                        >
                          <option value="high">عالية</option>
                          <option value="medium">متوسطة</option>
                          <option value="low">منخفضة</option>
                        </select>
                      ) : (
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            todo.priority === "high"
                              ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400"
                              : todo.priority === "medium"
                              ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400"
                              : "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400"
                          }`}
                        >
                          {todo.priority === "high"
                            ? "عالية"
                            : todo.priority === "medium"
                            ? "متوسطة"
                            : "منخفضة"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          todo.is_completed
                            ? "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400"
                        }`}
                      >
                        {todo.is_completed ? "مكتملة" : "نشطة"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {todo.assignees?.length || 0}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {new Date(todo.created_at).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="px-4 py-3">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1 justify-center">
                          <span className="text-xs text-red-500 ml-2">حذف؟</span>
                          <button
                            onClick={() => handleDeleteTodo(todo.id)}
                            className="p-1 text-white bg-red-500 hover:bg-red-600 rounded transition-colors"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setShowDeleteTodoConfirm(null)}
                            className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isEditing ? (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleUpdateTodo(todo.id)}
                            className="p-1.5 text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10 rounded-lg transition-colors"
                            title="حفظ"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingTodo(null)}
                            className="p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                            title="إلغاء"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => {
                              setEditingTodo(todo.id);
                              setEditTodoTitle(todo.title);
                              setEditTodoPriority(todo.priority);
                            }}
                            className="p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors"
                            title="تعديل"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setShowDeleteTodoConfirm(todo.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderTeamsTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
          الفرق ({teams.length})
        </h3>
        <button
          onClick={() => setShowCreateTeam(!showCreateTeam)}
          className="px-4 py-2 bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
        >
          <UserPlus className="w-4 h-4" />
          إنشاء فريق جديد
        </button>
      </div>

      {showCreateTeam && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-4">
          <h4 className="text-sm font-semibold text-gray-800 dark:text-white mb-3">
            إنشاء فريق جديد
          </h4>
          <div className="space-y-3">
            <input
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="اسم الفريق"
              className="w-full px-4 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50"
            />
            <input
              type="text"
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              placeholder="وصف الفريق (اختياري)"
              className="w-full px-4 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50"
            />
            <div className="flex gap-2">
              <button
                onClick={handleCreateTeam}
                disabled={!newTeamName.trim()}
                className="px-4 py-2 bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
              >
                إنشاء
              </button>
              <button
                onClick={() => setShowCreateTeam(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-xl transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {teams.map((team) => {
          const teamMembers = getTeamMembers(team.id);
          const pendingCount = getPendingMembers(team.id).length;
          const isExpanded = expandedTeams.has(team.id);
          const isEditing = editingTeam === team.id;
          const isConfirmingDelete = showDeleteTeamConfirm === team.id;

          return (
            <div
              key={team.id}
              className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 overflow-hidden"
            >
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors"
                onClick={() => toggleTeamExpand(team.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center text-white font-bold">
                    {team.name[0]}
                  </div>
                  <div>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editTeamName}
                        onChange={(e) => setEditTeamName(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm font-semibold px-2 py-1 rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
                      />
                    ) : (
                      <h4 className="text-sm font-semibold text-gray-800 dark:text-white">
                        {team.name}
                      </h4>
                    )}
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {teamMembers.length} أعضاء
                      {pendingCount > 0 && (
                        <span className="mr-2 text-amber-500">
                          ({pendingCount} في الانتظار)
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-red-500 ml-2">حذف؟</span>
                      <button
                        onClick={() => handleDeleteTeam(team.id)}
                        className="p-1 text-white bg-red-500 hover:bg-red-600 rounded transition-colors"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setShowDeleteTeamConfirm(null)}
                        className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : isEditing ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleUpdateTeam(team.id)}
                        className="p-1.5 text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10 rounded-lg transition-colors"
                        title="حفظ"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingTeam(null)}
                        className="p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                        title="إلغاء"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setEditingTeam(team.id);
                          setEditTeamName(team.name);
                          setEditTeamDesc(team.description || "");
                        }}
                        className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors"
                        title="تعديل"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setShowDeleteTeamConfirm(team.id)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-gray-100 dark:border-slate-700 p-4">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editTeamDesc}
                      onChange={(e) => setEditTeamDesc(e.target.value)}
                      placeholder="وصف الفريق"
                      className="w-full px-3 py-2 text-sm rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 mb-4"
                    />
                  ) : (
                    team.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                        {team.description}
                      </p>
                    )
                  )}

                  <h5 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                    الأعضاء
                  </h5>
                  <div className="space-y-2">
                    {teamMembers.map((membership) => (
                      <div
                        key={membership.id}
                        className="flex items-center justify-between p-2 bg-gray-50 dark:bg-slate-700/50 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                            style={{
                              backgroundColor:
                                membership.member?.color || "#6366f1",
                            }}
                          >
                            {membership.member?.name[0] || "?"}
                          </div>
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {membership.member?.name || "عضو محذوف"}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-xs rounded-full ${
                              membership.status === "accepted"
                                ? "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400"
                                : membership.status === "pending"
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400"
                                : "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400"
                            }`}
                          >
                            {membership.status === "accepted"
                              ? "مقبول"
                              : membership.status === "pending"
                              ? "في الانتظار"
                              : "مرفوض"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {membership.status === "pending" && (
                            <>
                              <button
                                onClick={() => acceptInvitation(membership.id)}
                                className="p-1 text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10 rounded transition-colors"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => rejectInvitation(membership.id)}
                                className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded transition-colors"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => removeMember(membership.id)}
                            className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4">
                    <h5 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                      دعوة عضو جديد
                    </h5>
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          inviteMember(team.id, e.target.value);
                          e.target.value = "";
                        }
                      }}
                      className="w-full px-4 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50"
                    >
                      <option value="">اختر عضواً...</option>
                      {members
                        .filter(
                          (m) =>
                            !teamMembers.some(
                              (tm) => tm.member_id === m.id
                            )
                        )
                        .map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name} (@{member.username || "غير محدد"})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {teams.length === 0 && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">لا توجد فرق بعد</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderSystemTab = () => (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
          <Download className="w-5 h-5 text-teal-500" />
          تصدير البيانات
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          تنزيل نسخة احتياطية من كافة مستخدمي ومهام المنصة
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleExportJSON}
            className="px-4 py-2 bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            تصدير كـ JSON
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            تصدير كـ CSV
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
          <Send className="w-5 h-5 text-blue-500" />
          إشعار عام
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          إرسال رسالة أو إشعار يظهر لجميع المستخدمين في الشريط العلوي
        </p>
        {broadcastSent ? (
          <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
            <Check className="w-5 h-5" />
            <span className="text-sm font-medium">تم إرسال الإشعار بنجاح!</span>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="اكتب الإشعار هنا..."
              rows={3}
              className="w-full px-4 py-2 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 resize-none"
            />
            <button
              onClick={handleBroadcast}
              disabled={!broadcastMessage.trim()}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              إرسال الإشعار
            </button>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-red-200 dark:border-red-500/30 p-6">
        <h3 className="text-lg font-semibold text-red-600 dark:text-red-400 mb-4 flex items-center gap-2">
          <RotateCcw className="w-5 h-5" />
          إعادة تعيين البيانات
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          حذف جميع المهام نهائياً. هذا الإجراء لا يمكن التراجع عنه.
        </p>
        {showResetConfirm ? (
          <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              <span className="text-sm font-semibold text-red-600 dark:text-red-400">
                هل أنت متأكد من حذف جميع المهام؟
              </span>
            </div>
            <p className="text-xs text-red-500 dark:text-red-400 mb-3">
              سيتم حذف {allTodos.length} مهمة نهائياً. لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleResetAllTodos}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-medium rounded-xl transition-colors"
              >
                نعم، حذف الكل
              </button>
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-xl transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowResetConfirm(true)}
            className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            حذف جميع المهام
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
          <Crown className="w-5 h-5 text-amber-500" />
          إحصائيات النظام
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-50 dark:bg-slate-700/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-teal-600 dark:text-teal-400">
              {members.length}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">مستخدم</div>
          </div>
          <div className="bg-gray-50 dark:bg-slate-700/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {allTodos.length}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">مهمة</div>
          </div>
          <div className="bg-gray-50 dark:bg-slate-700/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {allTodos.filter((t) => t.is_completed).length}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">مهمة مكتملة</div>
          </div>
          <div className="bg-gray-50 dark:bg-slate-700/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {teams.length}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">فريق</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {renderToast()}

      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">
            Super Admin Panel
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            تحكم كامل بالمنصة - المستخدمين والمهام والفرق والإعدادات
          </p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-slate-700 pb-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="animate-fadeIn">
        {activeTab === "users" && renderUsersTab()}
        {activeTab === "tasks" && renderTasksTab()}
        {activeTab === "teams" && renderTeamsTab()}
        {activeTab === "system" && renderSystemTab()}
      </div>
    </div>
  );
};
