import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { authorizeAdminRequest } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

const UNAUTHORIZED_RESPONSE = (): NextResponse =>
  NextResponse.json(
    { error: "UNAUTHORIZED", hint: "Valid admin bearer token required." },
    { status: 401 }
  );

/**
 * Admin-only subscription override endpoint.
 *
 * A client can never directly elevate its own subscription: this route enforces
 * the ADMIN_API_TOKEN bearer check and applies the change with the SERVER-ONLY
 * service-role key, so faking a localStorage tier alone grants nothing.
 *
 * Body: { memberId, action: "pro" | "enterprise" | "lifetime" | "free" }
 */
export async function POST(req: NextRequest) {
  const { ok } = authorizeAdminRequest(req.headers.get("authorization"));
  if (!ok) return UNAUTHORIZED_RESPONSE();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "SERVICE_ROLE_KEY_MISSING" },
      { status: 503 }
    );
  }

  let body: { memberId?: unknown; action?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const memberId = String(body?.memberId ?? "").trim();
  const action = String(body?.action ?? "").trim();
  const ACTIONS = ["pro", "enterprise", "lifetime", "free"] as const;
  if (!memberId || !ACTIONS.includes(action as (typeof ACTIONS)[number])) {
    return NextResponse.json({ error: "INVALID_PARAMS" }, { status: 400 });
  }

  const update: Record<string, unknown> =
    action === "lifetime"
      ? { subscription_tier: "pro", lifetime_access: true }
      : {
          subscription_tier: action === "free" ? "free" : action,
          lifetime_access: false,
        };

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin
      .from("team_members")
      .update(update)
      .eq("id", memberId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!data) {
      return NextResponse.json({ error: "MEMBER_NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, member: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}