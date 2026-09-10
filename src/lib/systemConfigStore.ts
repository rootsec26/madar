import { useSyncExternalStore } from "react";
import {
  DEFAULT_FEATURE_TIERS,
  DEFAULT_SYSTEM_CONFIG,
  FeatureAccessLevel,
  MANAGED_FEATURES,
  ProFeature,
  SubscriptionTier,
  SystemConfig,
  TIER_ORDER,
} from "./premium";
import { supabase } from "./supabase";
import { AdminAuthError } from "./supabaseAdmin";
import { getAdminAuthHeader } from "./adminClient";

type Listener = () => void;

export interface SystemConfigState {
  config: SystemConfig;
  loaded: boolean;
  loadError: string | null;
}

let config: SystemConfig = DEFAULT_SYSTEM_CONFIG;
let loaded = false;
let loadError: string | null = null;
let fetchPromise: Promise<void> | null = null;

const listeners = new Set<Listener>();

const SERVER_STATE: SystemConfigState = {
  config: DEFAULT_SYSTEM_CONFIG,
  loaded: false,
  loadError: null,
};

let state: SystemConfigState | null = null;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  state = null;
  listeners.forEach((listener) => listener());
}

function getSnapshot(): SystemConfigState {
  if (!state) {
    state = { config, loaded, loadError };
  }
  return state;
}

function buildConfig(raw: Record<string, unknown> | undefined, updatedAt: string | null): SystemConfig {
  const base: SystemConfig = JSON.parse(JSON.stringify(DEFAULT_SYSTEM_CONFIG));
  if (!raw) return { ...base, updatedAt: updatedAt || null };

  const rawAccess = (raw.featureAccess || {}) as Partial<Record<string, FeatureAccessLevel>>;
  const featureAccess = { ...base.featureAccess };
  for (const feature of MANAGED_FEATURES) {
    const level = rawAccess[feature];
    if (level === "free" || level === "pro" || level === "enterprise" || level === "disabled") {
      featureAccess[feature] = level;
    }
  }

  const num = (value: unknown, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;

  return {
    proMonthly: num(raw.proMonthly, base.proMonthly),
    proYearly: num(raw.proYearly, base.proYearly),
    enterpriseMonthly: num(raw.enterpriseMonthly, base.enterpriseMonthly),
    enterpriseYearly: num(raw.enterpriseYearly, base.enterpriseYearly),
    freeAiLimit: typeof raw.freeAiLimit === "number" && Number.isFinite(raw.freeAiLimit) && raw.freeAiLimit >= 0
      ? Math.floor(raw.freeAiLimit)
      : base.freeAiLimit,
    currency: typeof raw.currency === "string" && raw.currency ? raw.currency : base.currency,
    featureAccess,
    updatedAt: updatedAt || null,
  };
}

/**
 * Fetch the global pricing/feature config once. Safe to call multiple times.
 */
export const loadSystemConfig = (): Promise<void> => {
  if (loaded) return Promise.resolve();
  if (fetchPromise) return fetchPromise;

  fetchPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("system_config")
        .select("config, updated_at")
        .eq("key", "subscription_config")
        .maybeSingle();

      if (!error && data) {
        config = buildConfig((data.config || {}) as Record<string, unknown>, data.updated_at ?? null);
      } else if (error) {
        loadError = error.message;
      }
    } catch (err) {
      loadError = err instanceof Error ? err.message : String(err);
    } finally {
      loaded = true;
      fetchPromise = null;
      emit();
    }
  })();

  return fetchPromise;
};

/**
 * Persist the global config to the system_config table and publish it
 * locally so every open UI reacts instantly.
 *
 * Writes go through the server-side /api/admin/system-config route, which
 * enforces the ADMIN_API_TOKEN bearer check and then uses the SERVER-ONLY
 * service-role key (bypasses RLS safely). If no server-side key or admin
 * token is configured the route returns 503/401; we then throw an
 * AdminAuthError instead of degrading to the insecure anon client, so a
 * browser can never write via a leaked/derived service-role path.
 */
export const saveSystemConfig = async (next: SystemConfig): Promise<void> => {
  const now = new Date().toISOString();
  const payload = {
    key: "subscription_config",
    config: next,
    updated_at: now,
  };

  const res = await fetch("/api/admin/system-config", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAdminAuthHeader() },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 503) {
      throw new AdminAuthError();
    }
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Failed to save system config (${res.status})`);
  }

  config = { ...next, updatedAt: now };
  loaded = true;
  loadError = null;
  emit();
};

export const getSystemConfig = (): SystemConfig => config;

export const useSystemConfig = (): SystemConfigState => {
  useSyncExternalStore(subscribe, getSnapshot, () => SERVER_STATE);
  return getSnapshot();
};

/**
 * Resolve what it takes to use a feature under the live rules:
 * - "free"      → everyone
 * - "pro"       → Pro/Enterprise
 * - "enterprise"→ Enterprise only
 * - "disabled"  → globally off
 * Non-managed features keep their default static tiers.
 */
export const getRequiredTier = (feature: ProFeature): FeatureAccessLevel => {
  if ((MANAGED_FEATURES as string[]).includes(feature)) {
    return config.featureAccess[feature as keyof typeof config.featureAccess];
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
  Number.isFinite(config.freeAiLimit) && config.freeAiLimit > 0
    ? config.freeAiLimit
    : DEFAULT_SYSTEM_CONFIG.freeAiLimit;