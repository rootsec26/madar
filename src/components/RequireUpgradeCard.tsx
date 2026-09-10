"use client";

import { Crown, Lock, ArrowRight, AlertTriangle } from "lucide-react";
import { ProFeature, SubscriptionTier, TIER_LABELS } from "@/lib/premium";
import { openUpgrade } from "@/lib/subscriptionStore";
import { getRequiredTier, useSystemConfig } from "@/lib/systemConfigStore";

const FEATURE_LABELS: Record<ProFeature, string> = {
  invoice: "توليد فواتير PDF + تتبع الوقت",
  voice_to_task: "الإدخال الصوتي Voice-to-Task",
  unlimited_ai: "تفكيك المهام بالـ AI",
  burnout_prediction: "توقع الاحتراق (Burnout Prediction)",
  calendar_sync: "مزامنة التقويم",
  team_management: "إدارة الفرق (Seats)",
  productivity_reports: "تقارير الإنتاجية المجمّعة",
};

interface RequireUpgradeCardProps {
  feature: ProFeature;
  requiredTier: SubscriptionTier;
  title?: string;
  description?: string;
}

export const RequireUpgradeCard = ({
  feature,
  title,
  description,
}: RequireUpgradeCardProps) => {
  useSystemConfig();
  const actualRequired = getRequiredTier(feature);
  const isDisabled = actualRequired === "disabled";
  const displayTier: SubscriptionTier =
    actualRequired === "free" || actualRequired === "disabled" ? "pro" : actualRequired;

  return (
    <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-10 border border-gray-200 dark:border-slate-700/50 text-center">
      <div
        className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center shadow-lg mb-4 ${
          isDisabled
            ? "bg-gray-300 dark:bg-slate-700 shadow-gray-500/20"
            : `bg-gradient-to-br from-teal-500 to-emerald-600 shadow-teal-500/25`
        }`}
      >
        {isDisabled ? (
          <AlertTriangle className="w-7 h-7 text-gray-600 dark:text-gray-400" />
        ) : (
          <Lock className="w-7 h-7 text-white" />
        )}
      </div>
      <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-1">
        {title || `ميزة ${FEATURE_LABELS[feature]}`}
      </h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mb-6 leading-relaxed">
        {isDisabled
          ? `هذه الميزة موقوفة من قبل إدارة المنصة حالياً (${FEATURE_LABELS[feature]}).`
          : description ||
            `هذه الميزة متاحة في خطة ${TIER_LABELS[displayTier]}. ترقِّ لفتحها مع كل مزايا $rootsec Premium الآن.`}
      </p>
      <button
        onClick={() => !isDisabled && openUpgrade(feature)}
        disabled={isDisabled}
        className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all ${
          isDisabled
            ? "bg-gray-200 dark:bg-slate-700 text-gray-400 dark:text-gray-500 cursor-not-allowed"
            : "bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white shadow-lg shadow-teal-500/25"
        }`}
      >
        {isDisabled ? (
          <>
            <AlertTriangle className="w-4 h-4" />
            الميزة معطّلة حالياً
          </>
        ) : (
          <>
            <Crown className="w-4 h-4" />
            ترقية الآن
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
};