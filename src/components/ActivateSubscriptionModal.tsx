"use client";

import { useState } from "react";
import {
  useSubscription,
  setUserSubscription,
  closeActivate,
  openUpgrade,
  getSubscriptionBadge,
} from "@/lib/subscriptionStore";
import { TIER_LABELS, SubscriptionTier } from "@/lib/premium";
import { WhatsAppIcon } from "./WhatsAppIcon";
import {
  X,
  ArrowRight,
  Crown,
  KeyRound,
  Loader2,
  CheckCircle2,
  PartyPopper,
  AlertTriangle,
} from "lucide-react";

const WHATSAPP_NUMBER = "201065592701";
const WHATSAPP_PREFIX =
  "مرحباً، أرغب في الاشتراك في منصة مدار خطة";

const buildWhatsAppLink = (planTier: SubscriptionTier): string => {
  const planLabel = planTier === "enterprise" ? "Enterprise" : "Pro";
  const text = `${WHATSAPP_PREFIX} (${planLabel})`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
};

const CONFETTI_COLORS = [
  "#22c55e",
  "#14b8a6",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#3b82f6",
  "#ef4444",
];

interface ActivateError {
  message: string;
  hint?: string;
}

const mapError = (error: string): ActivateError => {
  switch (error) {
    case "KEY_NOT_FOUND":
    case "KEY_ALREADY_USED":
      return {
        message: "هذا الكود مستخدم بالفعل.",
        hint: "تأكد من نسخ الكود كما وصلتك من فريق الدعم على الواتساب، أو تواصل معنا للحصول على كود جديد.",
      };
    case "INVALID_CODE_FORMAT":
      return {
        message: "صيغة الكود غير صحيحة.",
        hint: "الكود يكون بهذا الشكل: MDR-PRO-7K2F9A8L1M",
      };
    case "INVALID_BODY":
    case "MISSING_FIELDS":
      return { message: "أدخل كود التفعيل أولاً." };
    case "AUTHENTICATION_REQUIRED":
      return {
        message: "يجب تسجيل الدخول أولاً لتفعيل الكود.",
        hint: "سجّل دخولك ثم حاول مرة أخرى.",
      };
    case "SERVICE_ROLE_KEY_MISSING":
      return {
        message: "تعذّر الاتصال بخادم التفعيل.",
        hint: "يرجى إبلاغ إدارة المنصة بخطأ SERVICE_ROLE_KEY_MISSING.",
      };
    default:
      return { message: "حدث خطأ أثناء تفعيل الاشتراك. حاول مرة أخرى." };
  }
};

export const ActivateSubscriptionModal = () => {
  const { isActivateOpen, activatePlanTier } = useSubscription();
  const [activationCode, setActivationCode] = useState("");
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<ActivateError | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [confettiPositions] = useState(() =>
    Array.from({ length: 16 }, (_, i) => ({
      left: `${(i * 6.5 + (i % 3) * 2.2) % 100}%`,
      delay: `${(i % 7) * 0.12}s`,
      background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: `${((i * 37) % 180) - 90}deg`,
    }))
  );

  const getCurrentUsername = (): string => {
    try {
      const raw = localStorage.getItem("todo_user_settings");
      return raw ? JSON.parse(raw).username || "" : "";
    } catch {
      return "";
    }
  };

  const handleActivate = async () => {
    if (isActivating) return;
    const code = activationCode.trim();
    if (!code) {
      setError({ message: "من فضلك أدخل كود التفعيل أولاً." });
      return;
    }

    const username = getCurrentUsername();

    setIsActivating(true);
    setError(null);
    try {
      const res = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, username }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(mapError(data?.error || "UNKNOWN"));
        return;
      }

      setUserSubscription(
        data?.tier === "enterprise" ? "enterprise" : "pro",
        Boolean(data?.lifetime),
        typeof data?.expires_at === "string" ? data.expires_at : null
      );
      setIsSuccess(true);
      setTimeout(() => {
        setActivationCode("");
        setIsSuccess(false);
        closeActivate();
      }, 2800);
    } catch (err) {
      console.error("Activation request failed:", err);
      setError({ message: "تعذّر الاتصال بالخادم. تأكد من اتصالك بالإنترنت." });
    } finally {
      setIsActivating(false);
    }
  };

  if (!isActivateOpen) return null;

  const waLink = buildWhatsAppLink(activatePlanTier);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fadeIn"
        onClick={() => !isActivating && !isSuccess && closeActivate()}
      />

      <div className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-slate-700 animate-fadeIn">
        {/* Celebration overlay */}
        {isSuccess && (
          <div className="absolute inset-0 z-20 rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 flex flex-col items-center justify-center text-center p-6">
            {confettiPositions.map((p, i) => (
              <span
                key={i}
                className="confetti-piece"
                style={{
                  left: p.left,
                  animationDelay: p.delay,
                  background: p.background,
                  transform: `rotate(${p.rotate})`,
                }}
              />
            ))}
            <div className="animate-celebration-pop flex flex-col items-center">
              <PartyPopper className="w-16 h-16 text-white mb-3" />
              <h3 className="text-2xl font-black text-white">
                مبروك! تم التفعيل بنجاح 🎉
              </h3>
              <p className="text-white/90 text-sm mt-2 font-medium">
                تم تفعيل خطة {TIER_LABELS[activatePlanTier]} على حسابك بنجاح.
              </p>
              {getSubscriptionBadge().expiresDisplay && (
                <p className="text-white/80 text-xs mt-1.5 font-medium">
                  {getSubscriptionBadge().expiresDisplay} — الحالة: نشط
                </p>
              )}
            </div>
          </div>
        )}

        {/* Header */}
        <div className="relative p-6 pb-5 border-b border-gray-100 dark:border-slate-700 bg-gradient-to-br from-emerald-600/10 via-transparent to-teal-600/10">
          <div className="absolute -top-10 -left-10 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl" />

          <button
            onClick={() => {
              if (isActivating || isSuccess) return;
              closeActivate();
              openUpgrade();
            }}
            disabled={isActivating || isSuccess}
            className="absolute top-4 right-4 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 transition-colors disabled:opacity-40"
            title="العودة للباقات"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            onClick={() => !isActivating && !isSuccess && closeActivate()}
            disabled={isActivating || isSuccess}
            className="absolute top-4 left-4 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative z-10 flex items-start gap-4">
            <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl shadow-lg shadow-emerald-500/25 shrink-0">
              <Crown className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">
                تفعيل الاشتراك
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                الدفع يتم يدوياً عبر الواتساب. بعد إتمام الدفع ستستلم كود
                التفعيل الخاص بخطة <span className="font-bold text-emerald-600 dark:text-emerald-400">{TIER_LABELS[activatePlanTier]}</span>.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* WhatsApp contact */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2818]/95 to-[#128C7E]/95 text-white p-5 border border-emerald-400/20">
            <div className="absolute -top-8 -right-8 w-32 h-32 bg-[#25D366]/20 rounded-full blur-2xl" />

            <div className="relative z-10 flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="p-3.5 bg-[#25D366] rounded-2xl animate-whatsapp-glow">
                  <WhatsAppIcon className="w-7 h-7 text-white" />
                </div>
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full ring-2 ring-[#0d2818]" />
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">تواصل معنا عبر الواتساب</p>
                <p className="text-xs text-white/80 mt-1 leading-relaxed">
                  تواصل معنا عبر الواتساب للحصول على كود التفعيل المباشر بعد
                  إتمام عملية الدفع.
                </p>
              </div>
            </div>

            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#25D366] hover:bg-[#1fb958] text-white font-bold text-sm transition-colors"
            >
              <WhatsAppIcon className="w-5 h-5" />
              محادثة واتساب — الاشتراك في {TIER_LABELS[activatePlanTier]}
            </a>
          </div>

          {/* Activation key input */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 p-5">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="activation-key-input"
                className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white"
              >
                <KeyRound className="w-4 h-4 text-emerald-500" />
                كود التفعيل (Activation Key)
              </label>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-3">
              ألصق الكود الذي استلمته على الواتساب. مثال:{" "}
              <code
                className="font-mono bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400"
                dir="ltr"
              >
                MDR-PRO-7K2F9A8L1M
              </code>
            </p>
            <input
              id="activation-key-input"
              type="text"
              value={activationCode}
              onChange={(e) => {
                setActivationCode(e.target.value.toUpperCase());
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleActivate();
              }}
              placeholder="أدخل كود التفعيل المكون من حروف وأرقام المكون لك"
              disabled={isActivating || isSuccess}
              dir="ltr"
              className="w-full px-4 py-3 text-center font-mono tracking-widest text-base rounded-xl bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-emerald-500/50 focus:border-transparent disabled:opacity-60"
            />

            {error && (
              <div className="mt-3 flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                    {error.message}
                  </p>
                  {error.hint && (
                    <p className="text-[11px] text-red-500 dark:text-red-400/80 mt-0.5">
                      {error.hint}
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleActivate}
              disabled={isActivating || isSuccess}
              className="mt-4 w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-500/25 disabled:opacity-60"
            >
              {isActivating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  جارٍ التحقق من الكود...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  تفعيل الحساب الأن
                </>
              )}
            </button>

            <p className="text-center text-[10px] text-gray-400 dark:text-gray-500 mt-3">
              بعد التفعيل تُفتح جميع مزايا خطة {TIER_LABELS[activatePlanTier]}
              على حسابك فوراً.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};