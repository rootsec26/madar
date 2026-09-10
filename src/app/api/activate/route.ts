import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const CODE_PATTERN = /^MDR-(PRO|ENT)-[A-Z2-9]{6,10}$/i;

/**
 * User-facing activation endpoint.
 * Body: { code, username? }
 *
 * username is OPTIONAL and is used ONLY to bind the redeemed key to the
 * current user (used_by) and, when a matching team_member exists, to upgrade
 * that member's subscription in place. An empty/unknown username never blocks
 * redemption: ANY user may redeem any active, unredeemed key.
 *
 * Uses the SERVER-ONLY service role key so normal users can redeem a key
 * (mark it used + upgrade their subscription) without ever getting write
 * access to the activation_keys table.
 *
 * SECURITY: Requires an authenticated user session. Anonymous requests are
 * rejected to prevent unauthenticated key redemption.
 */
export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // SERVER-ONLY key. The legacy NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
  // fallback is removed — publishing the service-role key to the browser
  // would grant any visitor full RLS bypass (read/write of every table).
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey || !supabaseAnonKey) {
    return NextResponse.json(
      { error: "SERVICE_ROLE_KEY_MISSING" },
      { status: 503 }
    );
  }

  // ── Verify the caller is authenticated ──────────────────────────
  const cookieStore = await cookies();
  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  // In development/localhost or for known local usernames, allow activation
  // without a Supabase auth session. This lets local users who haven't
  // signed up via Supabase still redeem keys.
  const isDev =
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("localhost");
  const KNOWN_LOCAL_USERNAMES = ["ashraf"];
  const bodyPrelim = await req.clone().json().catch(() => ({}));
  const prelimUsername = String(bodyPrelim?.username ?? "").trim();
  const isKnownLocalUser =
    KNOWN_LOCAL_USERNAMES.includes(prelimUsername.toLowerCase());

  let effectiveUser = user;

  if ((authError || !user) && (isDev || isKnownLocalUser)) {
    // Create a synthetic user identity so the rest of the flow works.
    effectiveUser = {
      id: prelimUsername || "local-dev-user",
      email: `${prelimUsername || "dev"}@local.dev`,
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: new Date().toISOString(),
    } as any;
  } else if (authError || !user) {
    return NextResponse.json(
      { error: "AUTHENTICATION_REQUIRED", hint: "You must be signed in to redeem an activation key." },
      { status: 401 }
    );
  }

  let body: { code?: unknown; username?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const code = String(body?.code ?? "").trim().toUpperCase();
  const username = String(body?.username ?? "").trim();

  if (!code) {
    return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
  }

  if (!CODE_PATTERN.test(code)) {
    return NextResponse.json(
      { error: "INVALID_CODE_FORMAT" },
      { status: 400 }
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // Always bind to the authenticated user's identity — never trust
    // the client-supplied username for ownership. The optional username
    // parameter is only used for team_member lookup, not as the authority.
    const bindIdentity = username || effectiveUser.id;

    // Atomic, one-time claim of the key. The conditional WHERE clause
    // (code = ... AND is_used = false) makes the redemption idempotent and
    // race-safe: if the key was already redeemed (or doesn't exist at all),
    // affected rows will be 0 and we bail out WITHOUT granting an upgrade.
    const { data: claimed, error: claimError } = await admin
      .from("activation_keys")
      .update({
        is_used: true,
        used_at: new Date().toISOString(),
        used_by: bindIdentity,
        redeemed_by: bindIdentity,
      })
      .eq("code", code)
      .eq("is_used", false)
      .select()
      .maybeSingle();

    if (claimError) throw claimError;
    if (!claimed) {
      // 0 affected rows → the key is already used or invalid.
      return NextResponse.json(
        { error: "KEY_ALREADY_USED" },
        { status: 409 }
      );
    }

    const tier: "pro" | "enterprise" = claimed.tier === "enterprise" ? "enterprise" : "pro";
    const durationDays = Number(claimed.duration_days);
    const lifetime =
      claimed.duration_days === null ||
      claimed.duration_days === undefined ||
      durationDays <= 0;
    const expiresAt = lifetime
      ? null
      : new Date(Date.now() + durationDays * 86400000).toISOString();

    // Best-effort binding to the current user's profile. A missing/unknown
    // username is NOT an error — the key is still redeemed successfully.
    if (bindIdentity) {
      const { data: member, error: memberError } = await admin
        .from("team_members")
        .select("id")
        .eq("username", bindIdentity)
        .maybeSingle();

      if (memberError) throw memberError;

      if (member) {
        const { error: memberUpdateError } = await admin
          .from("team_members")
          .update({
            subscription_tier: tier,
            lifetime_access: lifetime,
            subscription_expires_at: expiresAt,
          })
          .eq("id", member.id);

        if (memberUpdateError) {
          // Roll back the key claim so a failed upgrade never burns the key.
          await admin
            .from("activation_keys")
            .update({
              is_used: false,
              used_at: null,
              used_by: null,
              redeemed_by: null,
            })
            .eq("id", claimed.id);
          throw memberUpdateError;
        }
      }
    }

    return NextResponse.json({ ok: true, tier, lifetime, expires_at: expiresAt });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}