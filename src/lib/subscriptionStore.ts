import { useSyncExternalStore } from "react";
import {
  ProFeature,
  SubscriptionTier,
  TIER_LABELS,
} from "./premium";
import {
  canUseDynamic,
  getFreeAiLimit,
  getRequiredTier,
} from "./systemConfigStore";

const TIER_STORAGE_KEY = "todo_subscription_tier";
const TIER_LIFETIME_KEY = "todo_lifetime_access";
const AI_CALLS_KEY = "todo_free_ai_calls";
const TIER_EXPIRES_KEY = "todo_subscription_expires";

type Listener = () => void;

export interface SubscriptionSnapshot {
  tier: SubscriptionTier;
  lifetimeAccess: boolean;
  aiCallsUsed: number;
  subscriptionExpiresAt: string | null;
  isUpgradeOpen: boolean;
  upgradeGate: ProFeature | null;
  isActivateOpen: boolean;
  activatePlanTier: SubscriptionTier;
}

let tier: SubscriptionTier = "free";
let lifetimeAccess = false;
let aiCallsUsed = 0;
let subscriptionExpiresAt: string | null = null;
let isUpgradeOpen = false;
let upgradeGate: ProFeature | null = null;
let isActivateOpen = false;
let activatePlanTier: SubscriptionTier = "pro";

const listeners = new Set<Listener>();

const SERVER_SNAPSHOT: SubscriptionSnapshot = {
  tier: "free",
  lifetimeAccess: false,
  aiCallsUsed: 0,
  subscriptionExpiresAt: null,
  isUpgradeOpen: false,
  upgradeGate: null,
  isActivateOpen: false,
  activatePlanTier: "pro",
};

let snapshot: SubscriptionSnapshot | null = null;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  snapshot = null;
  listeners.forEach((listener) => listener());
}

function getSnapshot(): SubscriptionSnapshot {
  if (!snapshot) {
    snapshot = {
      tier,
      lifetimeAccess,
      aiCallsUsed,
      subscriptionExpiresAt,
      isUpgradeOpen,
      upgradeGate,
      isActivateOpen,
      activatePlanTier,
    };
  }
  return snapshot;
}

function loadFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const storedTier = localStorage.getItem(TIER_STORAGE_KEY);
    if (storedTier === "pro" || storedTier === "enterprise") {
      tier = storedTier;
    }
    lifetimeAccess = localStorage.getItem(TIER_LIFETIME_KEY) === "true";
    const storedCalls = parseInt(
      localStorage.getItem(AI_CALLS_KEY) || "0",
      10
    );
    if (!Number.isNaN(storedCalls) && storedCalls >= 0) {
      aiCallsUsed = storedCalls;
    }
    const storedExpires = localStorage.getItem(TIER_EXPIRES_KEY);
    if (storedExpires) {
      subscriptionExpiresAt = storedExpires;
    }
  } catch {
    // Ignore storage errors
  }
}

// Lazy initialization (browser only)
if (typeof window !== "undefined") {
  loadFromStorage();
}

const getEffectiveTier = (): SubscriptionTier =>
  lifetimeAccess ? "enterprise" : tier;

export const setTier = (next: SubscriptionTier): void => {
  tier = next;
  try {
    localStorage.setItem(TIER_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors
  }
  emit();
};

/**
 * Used by the Super Admin Panel to override a user's subscription instantly.
 * Also mirrors to localStorage so the current session reacts without reload.
 */
export const setUserSubscription = (
  next: SubscriptionTier,
  lifetime: boolean = false,
  expiresAt?: string | null
): void => {
  tier = next;
  lifetimeAccess = lifetime;
  if (expiresAt !== undefined) {
    subscriptionExpiresAt = expiresAt;
  }
  try {
    localStorage.setItem(TIER_STORAGE_KEY, next);
    localStorage.setItem(TIER_LIFETIME_KEY, String(lifetime));
    if (expiresAt !== undefined) {
      if (expiresAt) {
        localStorage.setItem(TIER_EXPIRES_KEY, expiresAt);
      } else {
        localStorage.removeItem(TIER_EXPIRES_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
  emit();
};

/**
 * Force a full re-read from localStorage and re-emit so all
 * subscribers re-render. Call after server-side state changes
 * (key redemption, admin override) that may have updated DB
 * but need the client to pick up the latest truth.
 */
export const refreshSubscriptionState = (): void => {
  loadFromStorage();
  emit();
};

export const getTier = (): SubscriptionTier => getEffectiveTier();

export const isPro = (): boolean => hasProAccess();

/** True when the effective tier is Pro OR Enterprise. */
export const hasProAccess = (): boolean => {
  const t = getEffectiveTier();
  return t === "pro" || t === "enterprise";
};

/** True ONLY when the effective tier is Enterprise. */
export const hasEnterpriseAccess = (): boolean =>
  getEffectiveTier() === "enterprise";

export const canUse = (feature: ProFeature): boolean =>
  canUseDynamic(getEffectiveTier(), feature);

export const getRemainingFreeAiCalls = (): number =>
  Math.max(0, getFreeAiLimit() - aiCallsUsed);

/**
 * Consume one AI call. Pro/Enterprise users are unlimited.
 * @returns "allowed" if the call may proceed, "limited" when the free quota is exhausted.
 */
export const consumeAiCall = (): "allowed" | "limited" => {
  const access = getRequiredTier("unlimited_ai");
  if (access === "disabled") return "limited";
  if (access !== "free") {
    // Paid-gated (pro/enterprise): unlimited for the eligible tier
    return canUseDynamic(getEffectiveTier(), "unlimited_ai") ? "allowed" : "limited";
  }
  if (aiCallsUsed >= getFreeAiLimit()) return "limited";
  aiCallsUsed += 1;
  try {
    localStorage.setItem(AI_CALLS_KEY, String(aiCallsUsed));
  } catch {
    // Ignore storage errors
  }
  emit();
  return "allowed";
};

export const openUpgrade = (gate: ProFeature | null = null): void => {
  isUpgradeOpen = true;
  upgradeGate = gate;
  emit();
};

export const closeUpgrade = (): void => {
  isUpgradeOpen = false;
  upgradeGate = null;
  emit();
};

/**
 * Open the dedicated "تفعيل الاشتراك" (Activate Subscription) modal that
 * contains the WhatsApp contact + activation-key redemption flow.
 */
export const openActivate = (planTier: SubscriptionTier = "pro"): void => {
  activatePlanTier = planTier;
  isActivateOpen = true;
  isUpgradeOpen = false;
  upgradeGate = null;
  emit();
};

export const closeActivate = (): void => {
  isActivateOpen = false;
  emit();
};

/** Date-label pairs for Arabic month names. */
const ARABIC_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

/**
 * Format an ISO date string into an Arabic human-readable date.
 * e.g. "15 أكتوبر 2026"
 */
const formatArabicDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/**
 * Returns a subscription badge object for display in Sidebar / Profile / Modal:
 * - label: the Arabic tier name
 * - status: "نشط" when active, "منتهي" when expired
 * - expiresDisplay: formatted Arabic renewal date or null for lifetime
 * - isActive: whether the subscription is currently valid
 */
export const getSubscriptionBadge = (): {
  label: string;
  status: string;
  expiresDisplay: string | null;
  isActive: boolean;
} => {
  const t = getEffectiveTier();
  const label = TIER_LABELS[t];
  const lifetime = lifetimeAccess;

  if (lifetime) {
    return {
      label,
      status: "نشط",
      expiresDisplay: "وصول مدى الحياة",
      isActive: true,
    };
  }

  if (!subscriptionExpiresAt) {
    return {
      label,
      status: tier === "free" ? "مجاني" : "نشط",
      expiresDisplay: null,
      isActive: tier !== "free",
    };
  }

  const now = Date.now();
  const expiry = new Date(subscriptionExpiresAt).getTime();
  const isActive = expiry > now;

  return {
    label,
    status: isActive ? "نشط" : "منتهي",
    expiresDisplay: `تاريخ التجديد: ${formatArabicDate(subscriptionExpiresAt)}`,
    isActive,
  };
};

export const useSubscription = (): SubscriptionSnapshot => {
  useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  return getSnapshot();
};