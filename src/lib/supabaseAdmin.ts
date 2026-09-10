import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// SERVER-ONLY. The service-role key must NEVER be exposed to the browser.
// We only ever read it from the server-side SUPABASE_SERVICE_ROLE_KEY env var.
// The legacy NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY fallback has been removed
// because publishing the service-role key to the client grants full RLS
// bypass to any visitor. If it is not configured, admin routes fail closed.
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let adminClient: SupabaseClient | null = null;

/**
 * Thrown when an admin write is rejected by Supabase auth/RLS
 * (401/403/permission denied). Carries a user-friendly Arabic message
 * that the Admin panel surfaces as an alert.
 */
export class AdminAuthError extends Error {
  constructor() {
    super(
      "تعذّر الحفظ بسبب صلاحيات قاعدة البيانات. تأكد من ضبط Service Role Key في ملف .env.local (SUPABASE_SERVICE_ROLE_KEY) ثم أعد المحاولة."
    );
    this.name = "AdminAuthError";
  }
}

/**
 * True when the error is an auth/RLS rejection (401, 403, insufficient
 * privilege) rather than a schema/data problem.
 */
export const isAdminAuthError = (err: unknown): boolean => {
  if (err instanceof AdminAuthError) return true;
  if (!err) return false;

  const e = err as { status?: number; code?: string; message?: string };
  const status = Number(e.status);
  if (status === 401 || status === 403) return true;

  const code = (e.code || "").toUpperCase();
  if (code === "42501" || code === "PGRST301" || code === "PGRST302") return true;

  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("permission denied") ||
    msg.includes("denied for table") ||
    msg.includes("jwt") ||
    msg.includes("unauthorized") ||
    msg.includes("not authorized") ||
    msg.includes("invalid api key") ||
    msg.includes("invalid access token") ||
    msg.includes("service role") ||
    msg.includes("service_role") ||
    msg.includes("401") ||
    msg.includes("403")
  );
};

/**
 * Creates a privileged Supabase client for admin operations
 * (system_config writes, subscription overrides, etc.).
 *
 * Uses the server-only service-role key (bypasses RLS). Returns null when
 * no server-side SUPABASE_SERVICE_ROLE_KEY is configured so admin routes
 * can fail closed (503) instead of silently degrading to the anon client,
 * which would expose RLS behavior and mask misconfiguration.
 */
export const getSupabaseAdmin = (): SupabaseClient | null => {
  if (adminClient) return adminClient;
  if (serviceRoleKey) {
    adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return adminClient;
  }
  return null;
};

/**
 * True when the server-only service-role key is configured. Admin routes use
 * this to fail closed with SERVICE_ROLE_KEY_MISSING rather than falling back
 * to an insecure anon client.
 */
export const hasServiceRoleKey = (): boolean => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

/**
 * Strict server-side authorization guard for admin API routes.
 *
 * Rejects the request unless:
 *   1. The SERVER-ONLY ADMIN_API_TOKEN env var is set and non-empty.
 *   2. The caller presents a matching `Bearer <token>` Authorization header.
 *
 * If ADMIN_API_TOKEN is empty or undefined, ALL admin requests are
 * unconditionally rejected — there is no fallback, no client-side bypass,
 * and no degraded mode. This ensures that a tampered localStorage "isAdmin"
 * flag or a leaked NEXT_PUBLIC_ADMIN_TOKEN alone can never grant access.
 *
 * The token is compared in constant time to avoid timing side-channel leaks.
 */
export type AdminAuthResult =
  | { ok: true }
  | { ok: false; reason: "MISSING_SERVER_TOKEN" | "INVALID_TOKEN" };

export const authorizeAdminRequest = (
  authorizationHeader: string | null
): AdminAuthResult => {
  const serverToken = process.env.ADMIN_API_TOKEN;

  // Fail closed: if the server token is not configured (empty/undefined/whitespace-only),
  // reject ALL admin requests immediately. There is no degraded or bypass mode.
  if (!serverToken || !serverToken.trim()) {
    return { ok: false, reason: "MISSING_SERVER_TOKEN" };
  }

  const candidate = authorizationHeader || "";

  // Quick length pre-check — constant-time loop still runs regardless,
  // but this avoids the mismatch being the only signal for missing headers.
  if (!candidate.startsWith("Bearer ")) {
    return { ok: false, reason: "INVALID_TOKEN" };
  }

  // Constant-time comparison (no early exit) to avoid token timing leaks.
  const expected = `Bearer ${serverToken.trim()}`;
  let diff = 0;
  const max = Math.max(expected.length, candidate.length);
  for (let i = 0; i < max; i++) {
    diff |= (expected.charCodeAt(i) || 0) ^ (candidate.charCodeAt(i) || 0);
  }
  if (diff !== 0 || expected.length !== candidate.length) {
    return { ok: false, reason: "INVALID_TOKEN" };
  }

  return { ok: true };
};