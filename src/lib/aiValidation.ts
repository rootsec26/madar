import {
  DEFAULT_FEATURE_TIERS,
  DEFAULT_SYSTEM_CONFIG,
  FeatureAccessLevel,
  MANAGED_FEATURES,
  ProFeature,
  SubscriptionTier,
  TIER_ORDER,
} from "./premium";

/**
 * Server-safe versions of the subscription access checks.
 * These duplicate the logic from systemConfigStore.ts without importing
 * useSyncExternalStore, so they can be safely used in API routes.
 */

const getConfig = () => DEFAULT_SYSTEM_CONFIG;

export const getRequiredTier = (feature: ProFeature): FeatureAccessLevel => {
  if ((MANAGED_FEATURES as string[]).includes(feature)) {
    return DEFAULT_SYSTEM_CONFIG.featureAccess[feature as keyof typeof DEFAULT_SYSTEM_CONFIG.featureAccess];
  }
  return DEFAULT_FEATURE_TIERS[feature];
};

export const canUseDynamic = (tier: SubscriptionTier, feature: ProFeature): boolean => {
  const required = getRequiredTier(feature);
  if (required === "disabled") return false;
  if (required === "free") return true;
  return TIER_ORDER[tier] >= TIER_ORDER[required];
};

export const getFreeAiLimit = (): number =>
  Number.isFinite(DEFAULT_SYSTEM_CONFIG.freeAiLimit) && DEFAULT_SYSTEM_CONFIG.freeAiLimit > 0
    ? DEFAULT_SYSTEM_CONFIG.freeAiLimit
    : 3;
