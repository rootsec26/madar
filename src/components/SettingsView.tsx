"use client";

import { useState, useEffect } from "react";
import { UserSettings } from "@/hooks/useSettings";
import { Todo } from "@/types/todo";
import {
  Moon,
  Sun,
  Bell,
  Trash2,
  Download,
  Upload,
  User,
  Volume2,
  VolumeX,
  AlertTriangle,
  X,
  Save,
  RotateCcw,
  AtSign,
  Crown,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useSubscription, openUpgrade, getSubscriptionBadge } from "@/lib/subscriptionStore";
import { TIER_LABELS } from "@/lib/premium";

const ToggleSwitch = ({
  enabled,
  onToggle,
  icon,
  label,
  description,
}: {
  enabled: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  label: string;
  description: string;
}) => (
  <div className="flex items-center justify-between py-3.5 border-b border-gray-100 dark:border-slate-700/50 last:border-b-0">
    <div className="flex items-center gap-3">
      {icon}
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white">
          {label}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {description}
        </p>
      </div>
    </div>
    <button
      onClick={onToggle}
      className={`relative w-12 h-6 rounded-full transition-colors ${
        enabled ? "bg-teal-500" : "bg-gray-300 dark:bg-slate-600"
      }`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-200 ${
          enabled ? "translate-x-6" : "translate-x-0.5"
        }`}
      />
    </button>
  </div>
);

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetSettings: () => void;
  allTodos: Todo[];
  onResetAllData: () => void;
}

export const SettingsView = ({
  settings,
  onUpdateSettings,
  onResetSettings,
  allTodos,
  onResetAllData,
}: SettingsViewProps) => {
  const [isDark, setIsDark] = useState(false);
  const [name, setName] = useState(settings.displayName);
  const [username, setUsername] = useState(settings.username);
  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState(false);
  const [dailyTarget, setDailyTarget] = useState(settings.dailyTarget);
  const [hasSaved, setHasSaved] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [isMounted, setIsMounted] = useState(false);
  const { tier, lifetimeAccess } = useSubscription();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const theme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    setIsDark(theme === "dark" || (!theme && prefersDark));
  }, []);

  useEffect(() => {
    setName(settings.displayName);
    setUsername(settings.username);
    setDailyTarget(settings.dailyTarget);
  }, [settings.displayName, settings.username, settings.dailyTarget]);

  const toggleTheme = () => {
    const newTheme = !isDark;
    setIsDark(newTheme);
    document.documentElement.classList.toggle("dark", newTheme);
    localStorage.setItem("theme", newTheme ? "dark" : "light");
  };

  const handleSaveProfile = () => {
    onUpdateSettings({
      displayName: name.trim() || "مستخدم",
      dailyTarget: Math.max(1, Math.min(50, dailyTarget)),
    });
    setHasSaved(true);
    setTimeout(() => setHasSaved(false), 2000);
  };

  const handleSaveUsername = async () => {
    setUsernameError("");
    setUsernameSuccess(false);

    if (!username.trim()) {
      setUsernameError("يرجى إدخال اسم مستخدم");
      return;
    }
    if (username.trim().length < 3) {
      setUsernameError("يجب أن يكون اسم المستخدم 3 أحرف على الأقل");
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      setUsernameError(
        "يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطة سفلية فقط"
      );
      return;
    }

    try {
      const res = await fetch("/api/team-members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "مستخدم",
          color: "#6366f1",
          username: username.trim(),
        }),
      });

      if (res.status === 409) {
        setUsernameError("اسم المستخدم هذا مستخدم بالفعل");
        return;
      }

      if (!res.ok) throw new Error("Failed");

      onUpdateSettings({ username: username.trim() });
      setUsernameSuccess(true);
      setTimeout(() => setUsernameSuccess(false), 3000);
    } catch {
      setUsernameError("حدث خطأ أثناء الحفظ");
    }
  };

  const handleExportData = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      version: "1.0.0",
      settings,
      tasks: allTodos,
      stats: {
        total: allTodos.length,
        completed: allTodos.filter((t) => t.is_completed).length,
        active: allTodos.filter((t) => !t.is_completed).length,
      },
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `todo-backup-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportData = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.settings) {
          onUpdateSettings(data.settings);
        }
        alert("تم الاستيراد بنجاح! يُرجى إعادة تحميل الصفحة.");
      } catch {
        alert("ملف غير صالح. يُرجى اختيار ملف JSON صحيح.");
      }
    };
    input.click();
  };

  const handleResetConfirm = () => {
    if (resetConfirmText !== "حذف") return;
    onResetAllData();
    setShowResetModal(false);
    setResetConfirmText("");
  };

  return (
    <div className="space-y-6">
      {/* Profile Settings */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <div className="flex items-center gap-2 mb-5">
          <User className="w-5 h-5 text-teal-500" />
          <h3 className="text-base font-bold text-gray-800 dark:text-white">
            الملف الشخصي
          </h3>
        </div>

        <div className="space-y-4">
          {/* Avatar Preview */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-lg" suppressHydrationWarning>
              {isMounted ? (name.trim() ? name.trim()[0] : "N") : "N"}
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800 dark:text-white" suppressHydrationWarning>
                {isMounted ? (name.trim() || "مستخدم") : "مستخدم"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                الهدف اليومي: {dailyTarget} مهام
              </p>
            </div>
          </div>

          {/* Display Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              الاسم الظاهر
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="أدخل اسمك"
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all text-sm"
            />
          </div>

          {/* Username */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              اسم المستخدم (Username)
            </label>
            {settings.username ? (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20">
                <AtSign className="w-4 h-4 text-teal-500 shrink-0" />
                <span className="text-sm font-medium text-teal-700 dark:text-teal-300" dir="ltr">
                  {settings.username}
                </span>
                <span className="mr-auto text-xs text-teal-500 dark:text-teal-400">
                  ✓ تم الإنشاء
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 text-sm">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setUsernameError("");
                      }}
                      onKeyDown={(e) => e.key === "Enter" && handleSaveUsername()}
                      placeholder="اسم_المستخدم"
                      className="w-full pl-3 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all text-sm"
                      dir="ltr"
                    />
                  </div>
                  <button
                    onClick={handleSaveUsername}
                    disabled={!username.trim() || usernameSuccess}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 shrink-0 ${
                      usernameSuccess
                        ? "bg-emerald-500 text-white"
                        : "bg-teal-500 hover:bg-teal-600 text-white disabled:opacity-50"
                    }`}
                  >
                    {usernameSuccess ? (
                      <>
                        <Save className="w-4 h-4" />
                        تم
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        حفظ
                      </>
                    )}
                  </button>
                </div>
                {usernameError && (
                  <p className="text-xs text-red-500 dark:text-red-400">
                    {usernameError}
                  </p>
                )}
                <p className="text-[11px] text-gray-400 dark:text-gray-500">
                  3 أحرف على الأقل، أحرف إنجليزية وأرقام وشرطة سفلية فقط
                </p>
              </div>
            )}
          </div>

          {/* Daily Target */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              الهدف اليومي لإنجاز المهام
            </label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="50"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Number(e.target.value))}
                className="flex-1 h-2 bg-gray-200 dark:bg-slate-700 rounded-full appearance-none cursor-pointer accent-teal-500"
              />
              <span className="w-12 text-center text-sm font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 py-1 rounded-lg">
                {dailyTarget}
              </span>
            </div>
          </div>

          {/* Save Button */}
          <button
            onClick={handleSaveProfile}
            className={`w-full py-2.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-all ${
              hasSaved
                ? "bg-emerald-500 text-white"
                : "bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white shadow-md"
            }`}
          >
            {hasSaved ? (
              <>
                <Save className="w-4 h-4" />
                تم الحفظ ✓
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                حفظ التغييرات
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subscription */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <div className="flex items-center gap-2 mb-5">
          <Crown className="w-5 h-5 text-teal-500" />
          <h3 className="text-base font-bold text-gray-800 dark:text-white">
            الاشتراك
          </h3>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-700 p-5 text-white shadow-lg shadow-teal-600/20">
          <div className="absolute -top-8 -left-8 w-28 h-28 bg-white/10 rounded-full blur-2xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/15 rounded-xl">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] text-white/70">
                    الخطة النشطة حالياً
                  </p>
                  <p className="text-sm font-bold">
                    {tier !== "free" ? TIER_LABELS[tier] : "مجاني"}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                {getSubscriptionBadge().status}
              </span>
            </div>

            <div className="pt-3 border-t border-white/15 space-y-1.5">
              <p className="text-xs text-white/80 leading-relaxed">
                {tier === "free"
                  ? "أنت على الخطة المجانية — جميع المزايا الأساسية متاحة لك."
                  : lifetimeAccess
                  ? "تم تفعيل وصول Rootsec مدى الحياة على حسابك."
                  : "اشتراكك مفعّل وجميع مزايا خطتك مفتوحة لك."}
              </p>
              {getSubscriptionBadge().expiresDisplay && tier !== "free" && (
                <p className="text-xs text-white font-bold">
                  {getSubscriptionBadge().expiresDisplay}
                </p>
              )}
            </div>

            {tier === "free" && (
              <button
                onClick={() => openUpgrade(null)}
                className="w-full mt-1 py-2.5 rounded-xl bg-white text-teal-700 font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-50 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                ترقية اشتراكي
              </button>
            )}
            {tier !== "free" && (
              <button
                onClick={() => openUpgrade(null)}
                className="w-full mt-1 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {tier === "pro"
                  ? "الترقية إلى Enterprise أو تمديد اشتراكي"
                  : "إدارة الاشتراك"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Appearance */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-2">
          المظهر
        </h3>
        <ToggleSwitch
          enabled={isDark}
          onToggle={toggleTheme}
          icon={
            isDark ? (
              <Moon className="w-5 h-5 text-teal-400" />
            ) : (
              <Sun className="w-5 h-5 text-amber-500" />
            )
          }
          label="الوضع الداكن"
          description="تبديل بين الوضع الداكن والفاتح"
        />
      </div>

      {/* Sounds & Notifications */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-2">
          الأصوات والتنبيهات
        </h3>

        <ToggleSwitch
          enabled={settings.taskCompletionSound}
          onToggle={() =>
            onUpdateSettings({
              taskCompletionSound: !settings.taskCompletionSound,
            })
          }
          icon={
            settings.taskCompletionSound ? (
              <Volume2 className="w-5 h-5 text-emerald-500" />
            ) : (
              <VolumeX className="w-5 h-5 text-gray-400" />
            )
          }
          label="صوت إكمال المهمة"
          description="تشغيل صوت عند إكمال مهمة"
        />

        <ToggleSwitch
          enabled={settings.pomodoroSound}
          onToggle={() =>
            onUpdateSettings({ pomodoroSound: !settings.pomodoroSound })
          }
          icon={
            settings.pomodoroSound ? (
              <Volume2 className="w-5 h-5 text-purple-500" />
            ) : (
              <VolumeX className="w-5 h-5 text-gray-400" />
            )
          }
          label="صوت مؤقت البومودورو"
          description="تشغيل صوت عند انتهاء جلسة التركيز"
        />

        <ToggleSwitch
          enabled={settings.notifications}
          onToggle={() =>
            onUpdateSettings({ notifications: !settings.notifications })
          }
          icon={
            <Bell
              className={`w-5 h-5 ${
                settings.notifications
                  ? "text-blue-500"
                  : "text-gray-400"
              }`}
            />
          }
          label="الإشعارات"
          description="تلقي إشعارات عند موعد المهام"
        />
      </div>

      {/* Data Management */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-4">
          إدارة البيانات
        </h3>

        <div className="space-y-2">
          <button
            onClick={handleExportData}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors text-right group"
          >
            <div className="p-2 bg-teal-100 dark:bg-teal-500/10 rounded-lg group-hover:bg-teal-200 dark:group-hover:bg-teal-500/20 transition-colors">
              <Download className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-800 dark:text-white">
                تصدير البيانات
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                تنزيل جميع المهام والإحصائيات كملف JSON
              </p>
            </div>
            <span className="text-xs text-gray-400 bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded">
              {allTodos.length} مهمة
            </span>
          </button>

          <button
            onClick={handleImportData}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors text-right group"
          >
            <div className="p-2 bg-blue-100 dark:bg-blue-500/10 rounded-lg group-hover:bg-blue-200 dark:group-hover:bg-blue-500/20 transition-colors">
              <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-800 dark:text-white">
                استيراد البيانات
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                استيراد مهام من ملف JSON سابق
              </p>
            </div>
          </button>

          <div className="border-t border-gray-100 dark:border-slate-700/50 my-2" />

          <button
            onClick={() => setShowResetModal(true)}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors text-right group"
          >
            <div className="p-2 bg-red-100 dark:bg-red-500/10 rounded-lg group-hover:bg-red-200 dark:group-hover:bg-red-500/20 transition-colors">
              <Trash2 className="w-4 h-4 text-red-500" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-red-600 dark:text-red-400">
                مسح جميع البيانات
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                حذف جميع المهام والإعدادات نهائياً
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Reset Settings */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-2">
          إعادة تعيين الإعدادات
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          إعادة جميع تفضيلات الإعدادات إلى القيم الافتراضية
        </p>
        <button
          onClick={onResetSettings}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 dark:border-slate-600/50 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors text-sm font-medium"
        >
          <RotateCcw className="w-4 h-4" />
          إعادة تعيين الإعدادات
        </button>
      </div>

      {/* About */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200 dark:border-slate-700/50 transition-colors">
        <h3 className="text-base font-bold text-gray-800 dark:text-white mb-2">
          حول التطبيق
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          مدير المهام — تطبيق إدارة مهام عصري مبني بـ Next.js و Supabase
        </p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
          الإصدار 1.0.0
        </p>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setShowResetModal(false);
              setResetConfirmText("");
            }}
          />

          <div className="relative bg-white dark:bg-slate-800 rounded-2xl p-6 mx-4 w-full max-w-md border border-gray-200 dark:border-slate-700 shadow-2xl">
            <button
              onClick={() => {
                setShowResetModal(false);
                setResetConfirmText("");
              }}
              className="absolute top-4 left-4 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-red-100 dark:bg-red-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-800 dark:text-white">
                  تأكيد مسح البيانات
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  هذا الإجراء لا يمكن التراجع عنه
                </p>
              </div>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              سيتم حذف جميع المهام والإعدادات نهائياً. يُرجى كتابة{" "}
              <span className="font-bold text-red-500">حذف</span> للتأكيد.
            </p>

            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder='اكتب "حذف" للتأكيد'
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all text-sm mb-4"
              autoFocus
            />

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowResetModal(false);
                  setResetConfirmText("");
                }}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-slate-600/50 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors text-sm font-medium"
              >
                إلغاء
              </button>
              <button
                onClick={handleResetConfirm}
                disabled={resetConfirmText !== "حذف"}
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-medium text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                مسح جميع البيانات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
