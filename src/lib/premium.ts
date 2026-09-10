export type SubscriptionTier = "free" | "pro" | "enterprise";

export type ProFeature =
  | "invoice"
  | "voice_to_task"
  | "unlimited_ai"
  | "burnout_prediction"
  | "calendar_sync"
  | "team_management"
  | "productivity_reports";

export const PREMIUM_PRICE = {
  monthly: 9.99,
  yearly: 99.99,
  enterpriseMonthly: 24.99,
  enterpriseYearly: 249.99,
  currency: "$",
  label: "$rootsec Premium",
} as const;

export const FREE_AI_CALL_LIMIT = 5;

export const DEFAULT_FEATURE_TIERS: Record<ProFeature, SubscriptionTier> = {
  invoice: "pro",
  voice_to_task: "pro",
  unlimited_ai: "pro",
  burnout_prediction: "pro",
  calendar_sync: "pro",
  team_management: "enterprise",
  productivity_reports: "enterprise",
};

/**
 * Access level an admin can assign to a managed feature:
 * - "free"       → available to everyone
 * - "pro"        → Pro & Enterprise only
 * - "enterprise" → Enterprise only
 * - "disabled"   → globally turned off
 */
export type FeatureAccessLevel = "free" | "pro" | "enterprise" | "disabled";

/**
 * Features an admin can control from the Super Admin Panel.
 */
export type ManagedFeature =
  | "voice_to_task"
  | "unlimited_ai"
  | "burnout_prediction"
  | "invoice"
  | "team_management";

export interface SystemConfig {
  proMonthly: number;
  proYearly: number;
  enterpriseMonthly: number;
  enterpriseYearly: number;
  freeAiLimit: number;
  currency: string;
  featureAccess: Record<ManagedFeature, FeatureAccessLevel>;
  updatedAt: string | null;
}

export const SYSTEM_CONFIG_KEY = "subscription_config";

export const MANAGED_FEATURES: ManagedFeature[] = [
  "voice_to_task",
  "unlimited_ai",
  "burnout_prediction",
  "invoice",
  "team_management",
];

export const DEFAULT_FEATURE_ACCESS: Record<ManagedFeature, FeatureAccessLevel> = {
  voice_to_task: "pro",
  unlimited_ai: "pro",
  burnout_prediction: "pro",
  invoice: "pro",
  team_management: "enterprise",
};

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  proMonthly: PREMIUM_PRICE.monthly,
  proYearly: PREMIUM_PRICE.yearly,
  enterpriseMonthly: PREMIUM_PRICE.enterpriseMonthly,
  enterpriseYearly: PREMIUM_PRICE.enterpriseYearly,
  freeAiLimit: FREE_AI_CALL_LIMIT,
  currency: PREMIUM_PRICE.currency,
  featureAccess: { ...DEFAULT_FEATURE_ACCESS },
  updatedAt: null,
};

export const FEATURE_ACCESS_LEVELS: FeatureAccessLevel[] = [
  "free",
  "pro",
  "enterprise",
  "disabled",
];

export const FEATURE_ACCESS_LABELS: Record<FeatureAccessLevel, string> = {
  free: "الكل (Free)",
  pro: "Pro Only",
  enterprise: "Enterprise Only",
  disabled: "معطّلة (Disabled)",
};

export const MANAGED_FEATURE_META: Record<ManagedFeature, { label: string; icon: string }> = {
  voice_to_task: { label: "Voice-to-Task / تفريغ العصف الذهني", icon: "🎤" },
  unlimited_ai: { label: "تفكيك المهام بالـ AI (5/يوم مجاناً)", icon: "🤖" },
  burnout_prediction: {
    label: "حارس الاحتراق وإعادة الجدولة التنبؤية",
    icon: "⚠️",
  },
  invoice: { label: "تتبع وقت الفريلانس وتوليد فواتير PDF", icon: "🧾" },
  team_management: { label: "مقاعد مساحة العمل متعددة المستخدمين", icon: "👥" },
};

export const TIER_ORDER: Record<SubscriptionTier, number> = {
  free: 0,
  pro: 1,
  enterprise: 2,
};

export const TIER_LABELS: Record<SubscriptionTier, string> = {
  free: "المجاني",
  pro: "Pro",
  enterprise: "Enterprise",
};

export const TIER_DESCRIPTIONS: Record<SubscriptionTier, string> = {
  free: "المزايا الأساسية + مكالمات AI محدودة",
  pro: "كل شيء للفريلانسر: فواتير PDF، Voice-to-Task، AI غير محدود",
  enterprise: "كل مزايا Pro + إدارة فرق وأنواع تقارير إنتاجية مجمّعة",
};

export const TIER_FEATURES: Record<SubscriptionTier, string[]> = {
  free: [
    "مهام ومواعيد وأولويات غير محدودة",
    "تقويم وإحصائيات أساسية",
    `${FREE_AI_CALL_LIMIT} مكالمات AI مجانية`,
  ],
  pro: [
    "تفكيك المهام بالـ AI بدون حدود",
    "Voice-to-Task (إدخال صوتي)",
    "توقع الاحتراق (Burnout Prediction)",
    "مزامنة التقويم",
    "توليد فواتير PDF احترافية",
  ],
  enterprise: [
    "كل مزايا Pro",
    "إدارة فرق عبر المقاعد (Seats)",
    "تقارير إنتاجية مجمّعة للفريق",
  ],
};

export const canUseFeature = (
  tier: SubscriptionTier,
  feature: ProFeature
): boolean => TIER_ORDER[tier] >= TIER_ORDER[DEFAULT_FEATURE_TIERS[feature]];

/** True when the given tier is Pro OR Enterprise (unlocks all Pro features). */
export const hasProAccess = (tier: SubscriptionTier): boolean =>
  tier === "pro" || tier === "enterprise";

/** True ONLY when the given tier is Enterprise (unlocks Enterprise features). */
export const hasEnterpriseAccess = (tier: SubscriptionTier): boolean =>
  tier === "enterprise";

export const formatPrice = (price: number): string => `$${price.toFixed(2)}`;