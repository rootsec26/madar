import { NextResponse } from "next/server";
import { getSupabaseAdmin, hasServiceRoleKey } from "@/lib/supabaseAdmin";
import { getFreeAiLimit, canUseDynamic, getRequiredTier } from "@/lib/aiValidation";

export const dynamic = "force-dynamic";

/**
 * Server-side AI call validation endpoint.
 *
 * Reads the caller's subscription tier from Supabase (via the admin client)
 * and determines whether an AI call is allowed based on:
 * 1. Service-role key configuration
 * 2. Subscription tier (from Supabase DB, keyed by user_id)
 * 3. Remaining AI call quota (for free-tier users)
 *
 * GET /api/ai/validate?userId=... → { allowed: boolean, reason?: string, remaining?: number, tier?: string }
 *
 * NOTE: This endpoint is designed to be called by the client AFTER it provides
 * its user_id. The client-side hooks (useDocumentAnalyzer, useTaskBreakdown)
 * pass the userId from their authenticated session. For full protection, the
 * client should also call this before consuming an AI call locally.
 */
export async function GET(req: Request) {
  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { allowed: false, reason: "SERVICE_ROLE_KEY_MISSING", remaining: 0, tier: "free" },
      { status: 503 }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { allowed: false, reason: "SERVICE_ROLE_KEY_MISSING", remaining: 0, tier: "free" },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json({
      allowed: true,
      reason: "NO_USER_ID",
      remaining: getFreeAiLimit(),
      tier: "free",
    });
  }

  const { data: member, error: memberError } = await admin
    .from("team_members")
    .select("subscription_tier, subscription_expires_at")
    .eq("user_id", userId)
    .single();

  if (memberError || !member) {
    return NextResponse.json({
      allowed: true,
      reason: "NO_SUBSCRIPTION_RECORD",
      remaining: getFreeAiLimit(),
      tier: "free",
    });
  }

  const tier = (member.subscription_tier || "free") as "free" | "pro" | "enterprise";
  const expiresAt = member.subscription_expires_at;
  const lifetimeAccess = tier === "enterprise" && !expiresAt;
  const now = new Date();

  const isExpired = expiresAt && new Date(expiresAt) < now;
  const effectiveTier = lifetimeAccess || (tier !== "free" && !isExpired) ? tier : "free";

  const access = getRequiredTier("unlimited_ai");

  if (access === "disabled") {
    return NextResponse.json({
      allowed: false,
      reason: "AI_DISABLED",
      remaining: 0,
      tier: effectiveTier,
    });
  }

  if (access !== "free") {
    const eligible = canUseDynamic(effectiveTier, "unlimited_ai");
    return NextResponse.json({
      allowed: eligible,
      reason: eligible ? undefined : "UPGRADE_REQUIRED",
      remaining: eligible ? Infinity : 0,
      tier: effectiveTier,
    });
  }

  return NextResponse.json({
    allowed: true,
    remaining: getFreeAiLimit(),
    tier: effectiveTier,
  });
}
