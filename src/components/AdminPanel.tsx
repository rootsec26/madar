"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { TeamMember, Team, TeamMembership } from "@/types/team";
import { Todo } from "@/types/todo";
import { useTeams } from "@/hooks/useTeams";
import { useBroadcast } from "@/hooks/useBroadcast";
import { supabase } from "@/lib/supabase";
import { AdminAuthError, isAdminAuthError } from "@/lib/supabaseAdmin";
import { getAdminAuthHeader, hasAdminToken } from "@/lib/adminClient";
import { useAdminVerify } from "@/hooks/useAdminVerify";
import { useSubscription, setUserSubscription, canUse } from "@/lib/subscriptionStore";
import {
  DEFAULT_FEATURE_ACCESS,
  DEFAULT_SYSTEM_CONFIG,
  FEATURE_ACCESS_LABELS,
  FEATURE_ACCESS_LEVELS,
  FeatureAccessLevel,
  MANAGED_FEATURE_META,
  MANAGED_FEATURES,
  ManagedFeature,
  SubscriptionTier,
  SystemConfig,
  TIER_LABELS,
  formatPrice,
} from "@/lib/premium";
import {
  loadSystemConfig,
  saveSystemConfig,
  useSystemConfig,
} from "@/lib/systemConfigStore";
import { RequireUpgradeCard } from "./RequireUpgradeCard";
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
  CreditCard,
  Save,
  SlidersHorizontal,
  BadgeCheck,
  Loader2,
  TrendingUp,
  KeyRound,
  Copy,
  RefreshCw,
  Wand2,
  CheckCheck,
} from "lucide-react";

type AdminTab = "users" | "tasks" | "teams" | "subscriptions" | "keys" | "system";

interface ActivationKey {
  id: string;
  code: string;
  tier: "pro" | "enterprise";
  duration_days: number | null;
  is_used: boolean;
  used_by: string | null;
  redeemed_by: string | null;
  used_at: string | null;
  created_at: string;
}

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
  const { isAdmin } = useAdminVerify();
  useSubscription();
  const canUseTeams = canUse("team_management");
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

  const { config: systemConfig, loaded: configLoaded, loadError: configLoadError } = useSystemConfig();

  const [proMonthly, setProMonthly] = useState("");
  const [proYearly, setProYearly] = useState("");
  const [entMonthly, setEntMonthly] = useState("");
  const [entYearly, setEntYearly] = useState("");
  const [freeAiLimit, setFreeAiLimit] = useState("");
  const [featureAccessDraft, setFeatureAccessDraft] = useState<Record<ManagedFeature, FeatureAccessLevel>>({
    ...DEFAULT_FEATURE_ACCESS,
  });
  const [pricingSaving, setPricingSaving] = useState(false);
  const [featureSaving, setFeatureSaving] = useState(false);
  const [tierUpdatingId, setTierUpdatingId] = useState<string | null>(null);

  const [activationKeys, setActivationKeys] = useState<ActivationKey[]>([]);
  const [keysLoaded, setKeysLoaded] = useState(false);
  const [keysLoading, setKeysLoading] = useState(false);
  const [keysGenerating, setKeysGenerating] = useState(false);
  const [keyTier, setKeyTier] = useState<"pro" | "enterprise">("pro");
  const [keyDuration, setKeyDuration] = useState<"1m" | "3m" | "6m" | "1y" | "lifetime">("1m");
  const [keyCount, setKeyCount] = useState("1");
  const [keyDeleteConfirm, setKeyDeleteConfirm] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [keysSearch, setKeysSearch] = useState("");

  const KEY_DURATION_OPTIONS: { id: "1m" | "3m" | "6m" | "1y" | "lifetime"; label: string; days: number | null }[] = [
    { id: "1m", label: "شهر (30 يوم)", days: 30 },
    { id: "3m", label: "3 أشهر (90 يوم)", days: 90 },
    { id: "6m", label: "6 أشهر (180 يوم)", days: 180 },
    { id: "1y", label: "سنة (365 يوم)", days: 365 },
    { id: "lifetime", label: "مدى الحياة", days: null },
  ];

  const durationLabel = (d: number | null): string => {
    if (d === null || d === undefined) return "مدى الحياة";
    if (d === 30) return "شهر";
    if (d === 90) return "3 أشهر";
    if (d === 180) return "6 أشهر";
    if (d === 365) return "سنة";
    return `${d} يوم`;
  };

  useEffect(() => {
    loadSystemConfig();
  }, []);

  // Adjust editable drafts when the (asynchronously loaded) config changes —
  // using the React "adjust state during render" pattern instead of an effect.
  const [draftSyncedConfig, setDraftSyncedConfig] = useState<SystemConfig | null>(null);
  if (configLoaded && systemConfig !== draftSyncedConfig) {
    setDraftSyncedConfig(systemConfig);
    setProMonthly(String(systemConfig.proMonthly));
    setProYearly(String(systemConfig.proYearly));
    setEntMonthly(String(systemConfig.enterpriseMonthly));
    setEntYearly(String(systemConfig.enterpriseYearly));
    setFreeAiLimit(String(systemConfig.freeAiLimit));
    setFeatureAccessDraft({ ...systemConfig.featureAccess });
  }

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
    { id: "subscriptions" as AdminTab, label: "الباقات والاشتراكات", icon: CreditCard },
    { id: "keys" as AdminTab, label: "أكواد التفعيل", icon: KeyRound },
    { id: "system" as AdminTab, label: "إعدادات النظام ⚙️", icon: Settings },
  ];

  const isLocalhost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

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

  const showSaveError = (err: unknown, fallback: string) => {
    console.error(err);
    if (isAdminAuthError(err)) {
      showToast(
        err instanceof AdminAuthError
          ? err.message
          : "تعذّر الحفظ بسبب صلاحيات قاعدة البيانات. تأكد من ضبط Service Role Key في ملف .env.local وتفعيل RLS policies للكتابة.",
        "error"
      );
    } else {
      showToast(fallback, "error");
    }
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
      const ids = allTodos.map((t) => t.id);
      if (ids.length > 0) {
        const { error } = await supabase
          .from("todos")
          .delete()
          .in("id", ids);
        if (error) throw error;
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

  const tierBadgeClass = (tier: SubscriptionTier): string => {
    if (tier === "pro")
      return "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400";
    if (tier === "enterprise")
      return "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400";
    return "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-gray-400";
  };

  const accessBadgeClass = (level: FeatureAccessLevel): string => {
    if (level === "free")
      return "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400";
    if (level === "enterprise")
      return "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400";
    if (level === "disabled")
      return "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400";
    return "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400";
  };

  const accessStatusText = (level: FeatureAccessLevel): string => {
    if (level === "free") return "متاحة للجميع";
    if (level === "disabled") return "معطّلة";
    if (level === "enterprise") return "Enterprise فقط";
    return "Pro & Enterprise";
  };

  const handleSaveRates = async () => {
    setPricingSaving(true);
    try {
      await saveSystemConfig({
        ...systemConfig,
        proMonthly: parseFloat(proMonthly) || 0,
        proYearly: parseFloat(proYearly) || 0,
        enterpriseMonthly: parseFloat(entMonthly) || 0,
        enterpriseYearly: parseFloat(entYearly) || 0,
        freeAiLimit: Math.max(0, parseInt(freeAiLimit, 10)) || DEFAULT_SYSTEM_CONFIG.freeAiLimit,
      });
      showToast("تم حفظ أسعار الاشتراك بنجاح ⚡");
    } catch (err) {
      showSaveError(err, "حدث خطأ أثناء حفظ الأسعار");
    } finally {
      setPricingSaving(false);
    }
  };

  const handleSaveFeatureRules = async () => {
    setFeatureSaving(true);
    try {
      await saveSystemConfig({ ...systemConfig, featureAccess: { ...featureAccessDraft } });
      showToast("تم حفظ قواعد الوصول للميزات بنجاح ✅");
    } catch (err) {
      showSaveError(err, "حدث خطأ أثناء حفظ قواعد الميزات");
    } finally {
      setFeatureSaving(false);
    }
  };

  const handleResetConfig = async () => {
    try {
      await saveSystemConfig({ ...DEFAULT_SYSTEM_CONFIG, updatedAt: new Date().toISOString() });
      showToast("تمت إعادة تعيين الباقات والميزات للافتراضي");
    } catch (err) {
      showSaveError(err, "حدث خطأ أثناء إعادة التعيين");
    }
  };

  const handleSubscriptionAction = async (
    member: TeamMember,
    action: "pro" | "enterprise" | "lifetime" | "free"
  ) => {
    setTierUpdatingId(member.id);
    try {
      // Subscription overrides are applied SERVER-SIDE via the admin API route,
      // which requires the ADMIN_API_TOKEN bearer token and uses the server-only
      // service-role key. A tampered localStorage tier grants nothing on its own.
      const res = await fetch("/api/admin/subscription-override", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAdminAuthHeader() },
        body: JSON.stringify({ memberId: member.id, action }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 503) throw new AdminAuthError();
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || `Override failed (${res.status})`);
      }

      const update: Record<string, unknown> =
        action === "lifetime"
          ? { subscription_tier: "pro", lifetime_access: true }
          : { subscription_tier: action === "free" ? "free" : action, lifetime_access: false };

      const raw = localStorage.getItem("todo_user_settings");
      let currentUsername = "";
      try {
        currentUsername = raw ? JSON.parse(raw).username || "" : "";
      } catch {
        // ignore malformed settings
      }
      if (
        currentUsername &&
        member.username &&
        currentUsername.toLowerCase() === member.username.toLowerCase()
      ) {
        setUserSubscription(
          update.subscription_tier as SubscriptionTier,
          Boolean(update.lifetime_access)
        );
      }

      showToast(
        action === "lifetime"
          ? "تم منح وصول Rootsec مدى الحياة 🏅"
          : action === "pro"
          ? "تمت الترقية إلى Pro بنجاح"
          : action === "enterprise"
          ? "تمت الترقية إلى Enterprise بنجاح"
          : "تم downgrade المستخدم إلى الخطة المجانية"
      );
    } catch (err) {
      showSaveError(err, "حدث خطأ أثناء تحديث الاشتراك");
    } finally {
      setTierUpdatingId(null);
    }
  };

  const loadActivationKeys = useCallback(async () => {
    if (!isLocalhost && (!isAdmin || !hasAdminToken())) {
      showToast("لا تملك صلاحية الوصول إلى إدارة الأكواد", "error");
      setKeysLoading(false);
      setKeysLoaded(true);
      return;
    }
    try {
      const res = await fetch("/api/admin/activation-keys", {
        method: "GET",
        headers: getAdminAuthHeader(),
      });
      if (res.status === 401) {
        showToast(" خطأ صلاحية الوصول — تأكد من ضبط Admin Token في ملف .env.local", "error");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(
          res.status === 503
            ? "تعذّر تحميل الأكواد — تأكد من ضبط Service Role Key في ملف .env.local"
            : data?.error || "حدث خطأ أثناء تحميل الأكواد",
          "error"
        );
        return;
      }
      setActivationKeys(Array.isArray(data?.keys) ? data.keys : []);
    } catch (err) {
      showToast("حدث خطأ أثناء الاتصال بالخادم", "error");
    } finally {
      setKeysLoading(false);
      setKeysLoaded(true);
    }
  }, []);

  const handleGenerateKeys = async () => {
    if (!isLocalhost && (!isAdmin || !hasAdminToken())) {
      showToast("لا تملك صلاحية توليد الأكواد", "error");
      return;
    }
    const count = Math.max(1, Math.min(100, parseInt(keyCount, 10) || 1));
    const durationDays =
      KEY_DURATION_OPTIONS.find((o) => o.id === keyDuration)?.days ?? null;
    setKeysGenerating(true);
    try {
      const res = await fetch("/api/admin/activation-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAdminAuthHeader() },
        body: JSON.stringify({ tier: keyTier, durationDays, count }),
      });
      if (res.status === 401) {
        showToast("خطأ صلاحية الوصول — تأكد من ضبط Admin Token في ملف .env.local", "error");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(
          res.status === 503
            ? "توليد الأكواد يتطلب ضبط Service Role Key في ملف .env.local"
            : data?.error || "حدث خطأ أثناء توليد الأكواد",
          "error"
        );
        return;
      }
      const created: ActivationKey[] = Array.isArray(data?.keys) ? data.keys : [];
      if (created.length > 0) {
        setActivationKeys((prev) => [...created, ...prev]);
        showToast(`تم توليد ${created.length} كود تفعيل بنجاح`);
      }
    } catch (err) {
      showToast("حدث خطأ أثناء توليد الأكواد", "error");
    } finally {
      setKeysGenerating(false);
    }
  };

  const handleDeleteKey = async (id: string) => {
    if (!isLocalhost && (!isAdmin || !hasAdminToken())) {
      showToast("لا تملك صلاحية حذف الأكواد", "error");
      return;
    }
    try {
      const res = await fetch("/api/admin/activation-keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...getAdminAuthHeader() },
        body: JSON.stringify({ ids: [id] }),
      });
      if (res.status === 401) {
        showToast("خطأ صلاحية الوصول — تأكد من ضبط Admin Token في ملف .env.local", "error");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(
          res.status === 503
            ? "حذف الأكواد يتطلب ضبط Service Role Key في ملف .env.local"
            : data?.error || "حدث خطأ أثناء حذف الكود",
          "error"
        );
        return;
      }
      setActivationKeys((prev) => prev.filter((k) => k.id !== id));
      setKeyDeleteConfirm(null);
      showToast("تم حذف الكود بنجاح");
    } catch (err) {
      showToast("حدث خطأ أثناء حذف الكود", "error");
    }
  };

  const handleCopyKey = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedKey(code);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast("تعذّر نسخ الكود", "error");
    }
  };

  const filteredKeys = keysSearch
    ? activationKeys.filter(
        (k) =>
          k.code.toLowerCase().includes(keysSearch.toLowerCase()) ||
          ((k.used_by || k.redeemed_by) &&
            (k.used_by || k.redeemed_by)!.toLowerCase().includes(keysSearch.toLowerCase()))
      )
    : activationKeys;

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
                  الاشتراك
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
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1.5 min-w-[170px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {member.lifetime_access && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                              <BadgeCheck className="w-3 h-3" />
                              مدى الحياة
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                              member.lifetime_access ? "bg-gradient-to-l from-amber-400 to-orange-500 text-white" : tierBadgeClass(member.subscription_tier || "free")
                            }`}
                          >
                            <Crown className="w-3 h-3" />
                            {TIER_LABELS[member.subscription_tier || "free"]}
                          </span>
                        </div>
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleSubscriptionAction(
                                member,
                                e.target.value as "pro" | "enterprise" | "lifetime" | "free"
                              );
                              e.target.value = "";
                            }
                          }}
                          disabled={tierUpdatingId === member.id}
                          className="w-full px-2 py-1 text-[11px] rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 cursor-pointer focus:ring-2 focus:ring-teal-500/50 disabled:opacity-50"
                        >
                          <option value="">
                            {tierUpdatingId === member.id ? "جارٍ التحديث..." : "تغيير الاشتراك..."}
                          </option>
                          <option value="pro">Promote to Pro Tier</option>
                          <option value="enterprise">Promote to Enterprise Tier</option>
                          <option value="lifetime">Grant Lifetime Rootsec Access</option>
                          <option value="free">Downgrade to Free</option>
                        </select>
                      </div>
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

  const priceFields = [
    { key: "proMonthly", label: "Pro — السعر الشهري", value: proMonthly, setter: setProMonthly, hint: "/شهر" },
    { key: "proYearly", label: "Pro — السعر السنوي", value: proYearly, setter: setProYearly, hint: "/سنة" },
    { key: "entMonthly", label: "Enterprise — الشهري (لكل مقعد)", value: entMonthly, setter: setEntMonthly, hint: "/seats/شهر" },
    { key: "entYearly", label: "Enterprise — السنوي (لكل مقعد)", value: entYearly, setter: setEntYearly, hint: "/seats/سنة" },
    { key: "freeAiLimit", label: "حد مكالمات AI المجانية (يومياً)", value: freeAiLimit, setter: setFreeAiLimit, hint: "مكالمة" },
  ] as const;

  const renderSubscriptionsTab = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-2 flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
            إدارة الباقات والاشتراكات
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {!configLoaded
              ? "جارٍ تحميل الإعدادات الحالية..."
              : systemConfig.updatedAt
              ? `آخر تحديث: ${new Date(systemConfig.updatedAt).toLocaleString("ar-EG")}`
              : "لم تُحفظ تغييرات بعد"}
          </p>
        </div>
        <button
          onClick={handleResetConfig}
          className="px-4 py-2 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          استعادة الافتراضي
        </button>
      </div>

      {configLoadError && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          تعذّر تحميل الإعدادات من قاعدة البيانات: {configLoadError}. تأكد من تشغيل
          نظام الإعدادات (migration_subscription_controls.sql).
        </div>
      )}

      {/* Dynamic Pricing */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-teal-500" />
          الأسعار الديناميكية
        </h4>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          عدّل أسعار اشتراكات $rootsec Premium وتُحدَّث تلقائياً في نافذة الترقية
          لكافة المستخدمين.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {priceFields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1.5">
                {field.label}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 text-xs">
                  {field.key === "freeAiLimit" ? "🔢" : "$"}
                </span>
                <input
                  type="number"
                  min={0}
                  step={field.key === "freeAiLimit" ? 1 : 0.01}
                  value={field.value}
                  onChange={(e) => field.setter(e.target.value)}
                  className="w-full px-3 py-2.5 pl-10 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-teal-500/50 text-left"
                  dir="ltr"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 text-[10px]">
                  {field.hint}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={handleSaveRates}
            disabled={pricingSaving}
            className="px-5 py-2.5 bg-teal-500 hover:bg-teal-600 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {pricingSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Subscription Rates
          </button>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            تحدث فوراً في Modals الترقية وجميع الباقات.
          </span>
        </div>
      </div>

      {/* Feature Toggle Matrix */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-indigo-500" />
          مصفوفة التحكم بالميزات (Paid vs Free)
        </h4>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          حدد مستوى الوصول لكل ميزة متقدمة: <code className="text-xs bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">Free</code>,{" "}
          <code className="text-xs bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">Pro Only</code>,{" "}
          <code className="text-xs bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">Enterprise Only</code> أو{" "}
          <code className="text-xs bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">Disabled</code>.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-slate-700/50">
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                  الميزة
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                  مستوى الوصول
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                  الحالة الحالية
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
              {MANAGED_FEATURES.map((feature) => {
                const meta = MANAGED_FEATURE_META[feature];
                const level = featureAccessDraft[feature];
                return (
                  <tr key={feature} className="hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                        <span className="text-base">{meta.icon}</span>
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 text-left inline-block w-full" dir="ltr">
                        {feature}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={level}
                        onChange={(e) =>
                          setFeatureAccessDraft((prev) => ({
                            ...prev,
                            [feature]: e.target.value as FeatureAccessLevel,
                          }))
                        }
                        className={`px-3 py-1.5 text-xs rounded-xl border-0 focus:ring-2 focus:ring-teal-500/50 cursor-pointer font-medium ${accessBadgeClass(level)}`}
                      >
                        {FEATURE_ACCESS_LEVELS.map((option) => (
                          <option key={option} value={option}>
                            {FEATURE_ACCESS_LABELS[option]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${accessBadgeClass(level)}`}>
                        {accessStatusText(level)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={handleSaveFeatureRules}
            disabled={featureSaving}
            className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {featureSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Feature Toggle Rules
          </button>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            تُطبَّق فوراً على بوابات الوصول و حماية الميزات.
          </span>
        </div>
      </div>

      {/* Live pricing preview */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-emerald-500" />
          معاينة الأسعار المعروضة في نافذة الترقية
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div className="bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 rounded-xl p-4">
            <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">الباقة Pro</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-white mt-1">
              {formatPrice(parseFloat(proMonthly) || 0)}
              <span className="text-xs font-normal text-gray-400"> /شهر</span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              سنوياً: {formatPrice(parseFloat(proYearly) || 0)}/سنة
            </p>
          </div>
          <div className="bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 rounded-xl p-4">
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">الباقة Enterprise</p>
            <p className="text-2xl font-bold text-gray-800 dark:text-white mt-1">
              {formatPrice(parseFloat(entMonthly) || 0)}
              <span className="text-xs font-normal text-gray-400"> /مقعد/شهر</span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              سنوياً: {formatPrice(parseFloat(entYearly) || 0)}/مقعد/سنة
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderKeysTab = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-2 flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-500" />
            أكواد التفعيل ({activationKeys.length})
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            أنشئ أكواد اشتراك (WhatsApp Payment) وارسلها للعملاء، أو راجع
            حالة الأكواد المستعملة.
          </p>
        </div>
        <button
          onClick={() => {
            setKeysLoading(true);
            loadActivationKeys();
          }}
          disabled={keysLoading}
          className="px-4 py-2 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${keysLoading ? "animate-spin" : ""}`} />
          تحديث
        </button>
      </div>

      {/* Generate form */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <Wand2 className="w-5 h-5 text-emerald-500" />
          توليد أكواد جديدة
        </h4>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          تُنشأ الأكواد بصيغة عشوائية آمنة مثل{" "}
          <code className="font-mono bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400 text-xs" dir="ltr">
            MDR-PRO-78A9B4K2Q7
          </code>{" "}
          و{" "}
          <code className="font-mono bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400 text-xs" dir="ltr">
            MDR-ENT-99X21Y8M3R
          </code>
          .
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1.5">
              الباقة (Tier)
            </label>
            <select
              value={keyTier}
              onChange={(e) => setKeyTier(e.target.value as "pro" | "enterprise")}
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-emerald-500/50 cursor-pointer"
            >
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1.5">
              المدة (Duration)
            </label>
            <select
              value={keyDuration}
              onChange={(e) => setKeyDuration(e.target.value as typeof keyDuration)}
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-emerald-500/50 cursor-pointer"
            >
              {KEY_DURATION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1.5">
              عدد الأكواد
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={keyCount}
              onChange={(e) => setKeyCount(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white focus:ring-2 focus:ring-emerald-500/50"
              dir="ltr"
            />
          </div>

          <div className="flex items-end">
            <button
              onClick={handleGenerateKeys}
              disabled={keysGenerating}
              className="w-full px-5 py-2.5 bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {keysGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              توليد الأكواد
            </button>
          </div>
        </div>
      </div>

      {/* Keys table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-slate-700 flex items-center gap-2">
          <Search className="w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={keysSearch}
            onChange={(e) => setKeysSearch(e.target.value)}
            placeholder="ابحث بكود التفعيل أو اسم المستخدم..."
            className="flex-1 px-2 py-1.5 text-sm rounded-lg bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        {keysLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-gray-500 dark:text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            جارٍ تحميل الأكواد...
          </div>
        ) : filteredKeys.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <KeyRound className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {activationKeys.length === 0
                ? "لا توجد أكواد تفعيل بعد — قم بتوليد الأكواد من الأعلى."
                : "لا توجد نتائج مطابقة لبحثك"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-700/50">
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    الكود
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    الباقة
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    المدة
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    الحالة
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    المستخدِم
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 dark:text-gray-300">
                    تاريخ الإنشاء
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 dark:text-gray-300">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                {filteredKeys.map((key) => (
                  <tr
                    key={key.id}
                    className="hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors"
                  >
                    <td className="px-4 py-3" dir="ltr">
                      <code className="font-mono text-sm font-semibold text-gray-800 dark:text-white tracking-wide">
                        {key.code}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-full ${
                          key.tier === "enterprise"
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400"
                            : "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400"
                        }`}
                      >
                        <Crown className="w-3 h-3" />
                        {TIER_LABELS[key.tier]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {durationLabel(key.duration_days)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-full ${
                          key.is_used
                            ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400"
                            : "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
                        }`}
                      >
                        {key.is_used ? (
                          <>
                            <CheckCheck className="w-3 h-3" />
                            مستعمل
                          </>
                        ) : (
                          <>
                            <Check className="w-3 h-3" />
                            صالح
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400" dir="ltr">
                      {key.used_by || key.redeemed_by ? `@${key.used_by || key.redeemed_by}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {new Date(key.created_at).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="px-4 py-3">
                      {keyDeleteConfirm === key.id ? (
                        <div className="flex items-center gap-1 justify-center">
                          <span className="text-xs text-red-500 ml-2">حذف؟</span>
                          <button
                            onClick={() => handleDeleteKey(key.id)}
                            className="p-1 text-white bg-red-500 hover:bg-red-600 rounded transition-colors"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setKeyDeleteConfirm(null)}
                            className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            onClick={() => handleCopyKey(key.code)}
                            className="p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors"
                            title="نسخ الكود"
                          >
                            {copiedKey === key.code ? (
                              <Check className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => setKeyDeleteConfirm(key.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

  if (!isLocalhost) return null;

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
            onClick={() => {
              setActiveTab(tab.id);
              if (tab.id === "keys" && !keysLoaded) {
                setKeysLoading(true);
                loadActivationKeys();
              }
            }}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.id === "teams" && !canUseTeams && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
                Ent
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="animate-fadeIn">
        {activeTab === "users" && renderUsersTab()}
        {activeTab === "tasks" && renderTasksTab()}
        {activeTab === "teams" &&
          (canUseTeams ? (
            renderTeamsTab()
          ) : (
            <RequireUpgradeCard
              feature="team_management"
              requiredTier="enterprise"
            />
          ))}
        {activeTab === "subscriptions" && renderSubscriptionsTab()}
        {activeTab === "keys" && renderKeysTab()}
        {activeTab === "system" && renderSystemTab()}
      </div>
    </div>
  );
};
