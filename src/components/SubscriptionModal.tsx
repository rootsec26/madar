"use client";

import { useState, useCallback, useMemo } from "react";
import {
  useSubscription,
  openActivate,
  closeUpgrade,
  getSubscriptionBadge,
} from "@/lib/subscriptionStore";
import {
  PREMIUM_PRICE,
  TIER_LABELS,
  SubscriptionTier,
  ProFeature,
  formatPrice,
  TIER_ORDER,
  hasProAccess,
} from "@/lib/premium";
import { useSystemConfig, getRequiredTier } from "@/lib/systemConfigStore";
import { X, Check, Crown, Building2, ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";
import { WhatsAppIcon } from "./WhatsAppIcon";

type BillingCycle = "monthly" | "yearly";

const FEATURE_LABELS: Record<ProFeature, string> = {
  invoice: "توليد فواتير PDF احترافية + تتبع الوقت",
  voice_to_task: "Voice-to-Task (إدخال صوتي / تفريغ العصف الذهني)",
  unlimited_ai: "تفكيك المهام بالـ AI بدون حدود",
  burnout_prediction: "حارس الاحتراق وإعادة الجدولة التنبؤية",
  calendar_sync: "مزامنة التقويم",
  team_management: "مقاعد إدارة الفرق (Workspace Seats)",
  productivity_reports: "تقارير إنتاجية مجمّعة للفريق",
};

const ALL_FEATURES: ProFeature[] = [
  "invoice",
  "voice_to_task",
  "unlimited_ai",
  "burnout_prediction",
  "calendar_sync",
  "team_management",
  "productivity_reports",
];

interface PlanConfig {
  tier: SubscriptionTier;
  icon: typeof Crown;
  accent: string;
  gradient: string;
  shadow: string;
  highlighted: boolean;
  monthly: number;
  yearly: number;
  features: string[];
}

export const SubscriptionModal = () => {
  const { isUpgradeOpen, upgradeGate, tier, lifetimeAccess } = useSubscription();
  const { config } = useSystemConfig();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionTier>("pro");

  const buildPlanFeatures = useCallback((planTier: SubscriptionTier): string[] => {
    return ALL_FEATURES.filter((feature) => {
      const required = getRequiredTier(feature);
      if (required === "disabled") return false;
      if (required === "free") return true;
      return TIER_ORDER[planTier] >= TIER_ORDER[required];
    }).map((feature) => FEATURE_LABELS[feature]);
  }, []);

  const PLANS: PlanConfig[] = useMemo(
    () => [
      {
        tier: "pro",
        icon: Crown,
        accent: "text-teal-500",
        gradient: "from-teal-500 to-emerald-600",
        shadow: "shadow-teal-500/25",
        highlighted: true,
        monthly: config.proMonthly,
        yearly: config.proYearly,
        features: buildPlanFeatures("pro"),
      },
      {
        tier: "enterprise",
        icon: Building2,
        accent: "text-indigo-500",
        gradient: "from-indigo-500 to-purple-600",
        shadow: "shadow-indigo-500/25",
        highlighted: false,
        monthly: config.enterpriseMonthly,
        yearly: config.enterpriseYearly,
        features: buildPlanFeatures("enterprise"),
      },
    ],
    [config.proMonthly, config.proYearly, config.enterpriseMonthly, config.enterpriseYearly, buildPlanFeatures]
  );

  const handleSubscribe = useCallback((planTier: SubscriptionTier) => {
    openActivate(planTier === "enterprise" ? "enterprise" : "pro");
  }, []);

  if (!isUpgradeOpen) return null;

  const gateRequired = upgradeGate ? getRequiredTier(upgradeGate) : null;
  const gateDisabled = gateRequired === "disabled";
  const gateIsFree = gateRequired === "free";

  // Users already on Pro should only ever be offered Enterprise (or an
  // extension of their current plan) — never a redundant Pro purchase.
  const isAlreadyPro = hasProAccess(tier);

  const effectivePlan: SubscriptionTier =
    !upgradeGate
      ? isAlreadyPro
        ? "enterprise"
        : selectedPlan
      : gateRequired === "enterprise"
      ? "enterprise"
      : gateRequired === "free"
      ? "pro"
      : isAlreadyPro
      ? "enterprise"
      : "pro";

  const visiblePlans = isAlreadyPro
    ? PLANS.filter((plan) => plan.tier === "enterprise")
    : PLANS;

  const badge = getSubscriptionBadge();

  const getPrice = (plan: PlanConfig) =>
    billingCycle === "monthly" ? plan.monthly : plan.yearly;

  const monthlyEquivalent = (plan: PlanConfig) =>
    billingCycle === "yearly" ? plan.yearly / 12 : plan.monthly;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fadeIn"
        onClick={closeUpgrade}
      />

      <div className="relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-slate-700 animate-fadeIn">
        {/* Header */}
        <div className="relative p-6 border-b border-gray-100 dark:border-slate-700 bg-gradient-to-br from-teal-600/10 via-transparent to-indigo-600/10">
          <div className="absolute -top-10 -left-10 w-40 h-40 bg-teal-500/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-indigo-500/10 rounded-full blur-3xl" />

          <button
            onClick={closeUpgrade}
            className="absolute top-4 left-4 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 dark:text-gray-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative z-10 flex items-start gap-4">
            <div className="p-3 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-2xl shadow-lg shadow-teal-500/25 shrink-0">
              <Crown className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">
                {gateDisabled
                  ? "الميزة معطّلة حالياً"
                  : gateIsFree
                  ? "الميزة متاحة مجاناً!"
                  : effectivePlan === "enterprise"
                  ? "ترقية إلى Enterprise"
                  : "ترقية إلى Pro"}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                {gateDisabled
                  ? `الميزة «${upgradeGate ? FEATURE_LABELS[upgradeGate] : ""}» موقوفة من قبل إدارة المنصة حالياً.`
                  : gateIsFree
                  ? `الميزة «${upgradeGate ? FEATURE_LABELS[upgradeGate] : ""}» أصبحت متاحة لجميع المستخدمين مجاناً.`
                  : upgradeGate
                  ? `الميزة «${FEATURE_LABELS[upgradeGate]}» متوفرة في ${TIER_LABELS[effectivePlan]}.`
                  : `افتح كل مزايا ${PREMIUM_PRICE.label} لإنتاجيتك القصوى.`}
              </p>
            </div>
          </div>

          {(tier !== "free" || lifetimeAccess) && (
            <div className="relative z-10 mt-4 flex flex-col gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>
                  الخطة الحالية:{" "}
                  <span className="font-bold">{badge.label}</span>{" "}
                  — الحالة:{" "}
                  <span className="font-bold">{badge.status}</span>
                </span>
              </div>
              {badge.expiresDisplay && (
                <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400/90 font-medium">
                  {badge.expiresDisplay}
                </p>
              )}
              {isAlreadyPro && !badge.expiresDisplay && (
                <p className="text-[11px] text-emerald-600/90 dark:text-emerald-400/90">
                  {lifetimeAccess
                    ? "تم تفعيل وصول Rootsec مدى الحياة على حسابك."
                    : "خصص هذا الصندوق لتمديد اشتراكك أو ترقيتك إلى Enterprise."}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Billing cycle toggle */}
        <div className="px-6 pt-5">
          <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-slate-800 w-52 mx-auto">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                billingCycle === "monthly"
                  ? "bg-white dark:bg-slate-700 text-gray-800 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              شهري
            </button>
            <button
              onClick={() => setBillingCycle("yearly")}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                billingCycle === "yearly"
                  ? "bg-white dark:bg-slate-700 text-gray-800 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              سنوي
              <span className="mr-1 text-[9px] text-teal-500 font-bold">
                -17%
              </span>
            </button>
          </div>
        </div>

        {/* Plans */}
        <div className="p-6 pt-4 grid grid-cols-1 gap-3">
          {visiblePlans.map((plan) => {
            const Icon = plan.icon;
            const isSelected = effectivePlan === plan.tier;
            const price = getPrice(plan);
            const perMonth = monthlyEquivalent(plan);

            return (
              <button
                key={plan.tier}
                onClick={() => setSelectedPlan(plan.tier)}
                disabled={gateDisabled}
                className={`relative text-right p-4 rounded-2xl border transition-all disabled:opacity-60 ${
                  isSelected
                    ? `border-transparent bg-gradient-to-br ${plan.gradient} ${plan.shadow} shadow-lg text-white`
                    : "border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-gray-300 dark:hover:border-slate-600"
                }`}
              >
                {plan.highlighted && (
                  <span
                    className={`absolute -top-2.5 right-4 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-gradient-to-r ${plan.gradient} shadow ${plan.shadow}`}
                  >
                    الأكثر شعبية
                  </span>
                )}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-xl ${
                        isSelected
                          ? "bg-white/20"
                          : `${plan.gradient} bg-opacity-10`
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${
                          isSelected ? "text-white" : plan.accent
                        }`}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold">
                        {TIER_LABELS[plan.tier]}
                      </p>
                      <p className={`text-[11px] mt-0.5 ${isSelected ? "text-white/80" : "text-gray-500 dark:text-gray-400"}`}>
                        {plan.tier === "enterprise"
                          ? "للفرق والشركات"
                          : "للمستقلين (Freelancers)"}
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="text-lg font-bold">
                      {formatPrice(price)}
                      <span className={`text-[10px] font-normal ${isSelected ? "text-white/70" : "text-gray-400"}`}>
                        {" "}/ {billingCycle === "yearly" ? "سنة" : "شهر"}
                      </span>
                    </p>
                    <p className={`text-[10px] ${isSelected ? "text-white/70" : "text-gray-400"}`}>
                      {formatPrice(perMonth)}/شهر
                    </p>
                  </div>
                </div>

                {plan.features.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className={`flex items-center gap-2 text-xs ${
                          isSelected ? "text-white/90" : "text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? "text-white" : "text-teal-500"
                          }`}
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                )}
                {plan.features.length === 0 && (
                  <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">
                    لا توجد مزايا إضافية حالياً
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* CTA */}
        <div className="p-6 pt-2">
          {gateDisabled ? (
            <button
              disabled
              className="w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all bg-gray-200 dark:bg-slate-800 text-gray-400 cursor-not-allowed"
            >
              <AlertTriangle className="w-5 h-5" />
              الميزة معطّلة — لا يمكن الاشتراك بها حالياً
            </button>
          ) : gateIsFree ? (
            <button
              onClick={() => closeUpgrade()}
              className="w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg bg-gradient-to-l from-emerald-500 to-green-600 text-white shadow-emerald-500/25"
            >
              <Check className="w-5 h-5" />
              رائع! الميزة متاحة مجاناً الآن
            </button>
          ) : (
            <button
              onClick={() => handleSubscribe(effectivePlan)}
              className="w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-emerald-500/25"
            >
              <WhatsAppIcon className="w-5 h-5" />
              {isAlreadyPro && effectivePlan === "enterprise"
                ? "ترقية إلى Enterprise — "
                : "اشترك الآن — "}
              {formatPrice(getPrice(PLANS.find((p) => p.tier === effectivePlan)!))}
              {billingCycle === "monthly" ? "/شهر" : "/سنة"}
            </button>
          )}
          <p className="text-center text-[10px] text-gray-400 dark:text-gray-500 mt-3">
            الدفع اليدوي عبر الواتساب — بعد إتمام الدفع استخدم كود التفعيل
            المستلَم لفتح مزايا {PREMIUM_PRICE.label} فوراً.
          </p>

          {isAlreadyPro && !upgradeGate && (
            <button
              onClick={() => handleSubscribe(tier)}
              className="mt-3 w-full py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all border border-emerald-300 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
            >
              <RefreshCw className="w-4 h-4" />
              تمديد اشتراكي الحالي ({TIER_LABELS[tier]}) بكود جديد
            </button>
          )}
        </div>
      </div>
    </div>
  );
};