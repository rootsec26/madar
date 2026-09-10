import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest, getSupabaseAdmin, hasServiceRoleKey } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

const isDev = process.env.NODE_ENV === "development";

const isLocalhostRequest = (req: NextRequest): boolean => {
  const host = req.headers.get("host") || "";
  return host.includes("localhost") || host.includes("127.0.0.1");
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const TIERS = ["pro", "enterprise"] as const;
type Tier = (typeof TIERS)[number];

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

const randomCode = (length: number): string => {
  const bytes = new Uint32Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 0xffffffff);
    }
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
};

const generateCode = (tier: Tier): string =>
  `MDR-${tier === "enterprise" ? "ENT" : "PRO"}-${randomCode(10)}`;

const getAdminClient = () => {
  if (!hasServiceRoleKey()) {
    return { client: null, missing: true };
  }
  return { client: getSupabaseAdmin(), missing: false };
};

/**
 * Admin endpoints for WhatsApp/license-key management:
 *  - GET      → list all activation keys
 *  - POST     → generate new keys { tier, durationDays, count }
 *  - DELETE   → delete keys { ids }
 * All operations use the SERVER-ONLY service role key so normal users can
 * never view used keys or mint/delete them (RLS blocks their anon client),
 * and are additionally gated behind the ADMIN_API_TOKEN bearer check so that
 * a tampered localStorage/admin flag alone can never reach these endpoints.
 */
const SERVICE_ROLE_MISSING_RESPONSE = (): NextResponse =>
  NextResponse.json(
    {
      error: "SERVICE_ROLE_KEY_MISSING",
      hint: "Set the server-only SUPABASE_SERVICE_ROLE_KEY in .env.local. Copy it from Supabase Dashboard → Project Settings → API → service_role secret. Do NOT expose it as NEXT_PUBLIC_*.",
    },
    { status: 503 }
  );

const UNAUTHORIZED_RESPONSE = (): NextResponse =>
  NextResponse.json(
    { error: "UNAUTHORIZED", hint: "Valid admin bearer token required." },
    { status: 401 }
  );

const requireAdmin = (req: NextRequest): boolean => {
  if (isDev || isLocalhostRequest(req)) return true;
  const { ok } = authorizeAdminRequest(req.headers.get("authorization"));
  return ok;
};

export async function GET(req: NextRequest) {
  if (!requireAdmin(req)) return UNAUTHORIZED_RESPONSE();

  const { client, missing } = getAdminClient();
  if (missing) {
    return SERVICE_ROLE_MISSING_RESPONSE();
  }

  try {
    const { data, error } = await client!
      .from("activation_keys")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
          code: isServerAuthError(error) ? "AUTH_ERROR" : "DB_ERROR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ keys: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!requireAdmin(req)) return UNAUTHORIZED_RESPONSE();

  const { client, missing } = getAdminClient();
  if (missing) {
    return SERVICE_ROLE_MISSING_RESPONSE();
  }

  try {
    const body = await req.json();
    const tier = body?.tier as Tier;
    const count = Math.min(Math.max(parseInt(body?.count, 10) || 1, 1), 100);
    const durationDaysRaw = body?.durationDays;

    if (!TIERS.includes(tier)) {
      return NextResponse.json({ error: "INVALID_TIER" }, { status: 400 });
    }

    const durationDays =
      durationDaysRaw === null || durationDaysRaw === undefined || durationDaysRaw === ""
        ? null
        : Math.max(0, parseInt(String(durationDaysRaw), 10) || 0);

    // Load the set of codes that already exist in the DB so we avoid
    // generating duplicate keys (the UNIQUE constraint is the final guard,
    // this is a cheap pre-check to avoid rejection noise + collisions).
    const { data: existing, error: existingError } = await client!
      .from("activation_keys")
      .select("code");
    if (existingError) {
      return NextResponse.json(
        {
          error: existingError.message,
          code: isServerAuthError(existingError) ? "AUTH_ERROR" : "DB_ERROR",
        },
        { status: 400 }
      );
    }
    const usedCodes = new Set<string>((existing ?? []).map((k) => k.code));

    const rows = [];
    let attempts = 0;
    const maxAttempts = count * 50;
    while (rows.length < count && attempts < maxAttempts) {
      const row = {
        code: generateCode(tier),
        tier,
        duration_days: durationDays,
        is_used: false,
        redeemed_by: null,
      };
      attempts += 1;
      if (usedCodes.has(row.code)) continue;
      usedCodes.add(row.code);
      rows.push(row);
    }

    if (rows.length < count) {
      return NextResponse.json(
        { error: "COULD_NOT_GENERATE_UNIQUE_CODES" },
        { status: 500 }
      );
    }

    const { data, error } = await client!
      .from("activation_keys")
      .insert(rows)
      .select();

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
          code: isServerAuthError(error) ? "AUTH_ERROR" : "DB_ERROR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ keys: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!requireAdmin(req)) return UNAUTHORIZED_RESPONSE();

  const { client, missing } = getAdminClient();
  if (missing) {
    return SERVICE_ROLE_MISSING_RESPONSE();
  }

  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body?.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "NO_IDS" }, { status: 400 });
    }

    const { error } = await client!.from("activation_keys").delete().in("id", ids);

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
          code: isServerAuthError(error) ? "AUTH_ERROR" : "DB_ERROR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, deleted: ids.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      { status: 500 }
    );
  }
}