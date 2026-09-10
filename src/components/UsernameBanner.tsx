"use client";

import { useState, useEffect } from "react";
import { UserSettings } from "@/hooks/useSettings";
import { useTeamMembers } from "@/hooks/useTeam";
import { AtSign, Loader2, Check, AlertCircle, X } from "lucide-react";

interface UsernameBannerProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export const UsernameBanner = ({
  settings,
  onUpdateSettings,
}: UsernameBannerProps) => {
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const { createOrUpdateProfile, findMemberByUsername } = useTeamMembers();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  if (!isMounted) return null;

  if (settings.username) return null;

  const validateUsername = (value: string): boolean => {
    if (!value.trim()) {
      setError("يرجى إدخال اسم مستخدم");
      return false;
    }
    if (value.trim().length < 3) {
      setError("يجب أن يكون اسم المستخدم 3 أحرف على الأقل");
      return false;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(value.trim())) {
      setError("يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطة سفلية فقط");
      return false;
    }
    setError("");
    return true;
  };

  const checkUsernameAvailability = async (value: string): Promise<boolean> => {
    const existing = await findMemberByUsername(value.trim());
    if (existing) {
      setError(`اسم المستخدم "${value.trim()}" مستخدم بالفعل، يرجى اختيار اسم آخر`);
      setToastMessage(`اسم المستخدم "${value.trim()}" مستخدم بالفعل`);
      setToastType("error");
      setShowToast(true);
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateUsername(username)) return;

    setIsSaving(true);
    setError("");

    try {
      const isAvailable = await checkUsernameAvailability(username);
      if (!isAvailable) {
        setIsSaving(false);
        return;
      }

      await createOrUpdateProfile(
        settings.displayName || "مستخدم",
        username.trim(),
        "#6366f1"
      );

      onUpdateSettings({ username: username.trim() });
      setIsSuccess(true);
      setToastMessage("تم إنشاء اسم المستخدم بنجاح!");
      setToastType("success");
      setShowToast(true);
      setTimeout(() => setIsSuccess(false), 3000);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "حدث خطأ أثناء الحفظ";
      if (message.includes("409") || message.includes("unique") || message.includes("duplicate")) {
        setError(`اسم المستخدم "${username.trim()}" مستخدم بالفعل، يرجى اختيار اسم آخر`);
        setToastMessage(`اسم المستخدم "${username.trim()}" مستخدم بالفعل`);
        setToastType("error");
        setShowToast(true);
      } else {
        setError("حدث خطأ أثناء الحفظ، يرجى المحاولة مرة أخرى");
        setToastMessage("حدث خطأ أثناء الحفظ");
        setToastType("error");
        setShowToast(true);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {showToast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-fadeIn ${
            toastType === "success"
              ? "bg-green-500 text-white"
              : "bg-red-500 text-white"
          }`}
        >
          {toastType === "success" ? (
            <Check className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          <span className="text-sm font-medium">{toastMessage}</span>
          <button
            onClick={() => setShowToast(false)}
            className="mr-2 p-1 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="mb-6 bg-gradient-to-l from-amber-50 to-orange-50 dark:from-amber-500/10 dark:to-orange-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-5 transition-colors">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-amber-100 dark:bg-amber-500/20 rounded-xl shrink-0 mt-0.5">
            <AtSign className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-1">
              إنشاء اسم مستخدم
            </h4>
            <p className="text-xs text-amber-700 dark:text-amber-400/80 mb-3 leading-relaxed">
              💡 لكي تتمكن من العمل مع فريقك وإسناد المهام، يرجى إنشاء اسم
              مستخدم فريد (Username) خاص بك ليتمكن أصدقاؤك من البحث عنك.
            </p>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-xs">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 dark:text-amber-500 text-sm">
                  @
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handleSave()}
                  placeholder="اسم_المستخدم"
                  className="w-full pl-3 pr-4 py-2 text-sm rounded-xl bg-white dark:bg-slate-800/80 border border-amber-200 dark:border-amber-500/30 text-gray-800 dark:text-white placeholder-amber-300 dark:placeholder-amber-500/50 focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50 transition-all"
                  dir="ltr"
                  autoFocus
                />
              </div>
              <button
                onClick={handleSave}
                disabled={isSaving || !username.trim()}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isSuccess ? (
                  <Check className="w-4 h-4" />
                ) : null}
                {isSuccess ? "تم" : "حفظ"}
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-1.5 mt-2">
                <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
