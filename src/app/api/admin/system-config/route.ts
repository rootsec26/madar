import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { authorizeAdminRequest } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

const isServerAuthError = (err: unknown): boolean => {
  if (!err) return false;
  const e = err as { status?: number; code?: string; message?: string };
  const status = Number(e.status);
  const code = (e.code || "").toUpperCase();
  const msg = (e.message || "").toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    code === "42501" ||
    code === "PGRST301" ||
    code === "PGRST302" ||
    msg.includes("permission denied") ||
    msg.includes("denied for table") ||
    msg.includes("jwt") ||
    msg.includes("unauthorized") ||
    msg.includes("invalid api key") ||
    msg.includes("invalid access token") ||
    msg.includes("service role") ||
    msg.includes("service_role") ||
    msg.includes("401") ||
    msg.includes("403")
  );
};

const UNAUTHORIZED_RESPONSE = (): NextResponse =>
  NextResponse.json(
    { error: "UNAUTHORIZED", hint: "Valid admin bearer token required." },
    { status: 401 }
  );

/**
 * Admin settings save endpoint. Uses the SERVER-ONLY service role key
 * (never shipped to the browser) so system_config writes can bypass RLS
 * safely.
 *
 * The sender must also present the ADMIN_API_TOKEN bearer token; otherwise
 * the route rejects the write even if a browser has its localStorage "admin"
 * flag set — client-side elevation can never reach this endpoint.
 *
 * Returns 503 with SERVICE_ROLE_KEY_MISSING when no key is configured so the
 * client can fall back gracefully (and fail closed rather than degrade to the
 * insecure anon client).
 */
export async function POST(req: NextRequest) {
  const { ok } = authorizeAdminRequest(req.headers.get("authorization"));
  if (!ok) return UNAUTHORIZED_RESPONSE();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // SERVER-ONLY key. The legacy NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
  // fallback is removed — exposing the service-role key to the browser would
  // grant any visitor full RLS bypass.
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        error: "SERVICE_ROLE_KEY_MISSING",
        hint: "Set the server-only SUPABASE_SERVICE_ROLE_KEY in .env.local. Copy it from Supabase Dashboard → Project Settings → API → service_role secret. Do NOT expose it as NEXT_PUBLIC_*.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const key = typeof body?.key === "string" && body.key ? body.key : "subscription_config";
    const config = body?.config ?? {};
    const updated_at =
      typeof body?.updated_at === "string" && body.updated_at
        ? body.updated_at
        : new Date().toISOString();

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await admin
      .from("system_config")
      .upsert({ key, config, updated_at }, { onConflict: "key" });

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
          code: isServerAuthError(error) ? "AUTH_ERROR" : "DB_ERROR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}