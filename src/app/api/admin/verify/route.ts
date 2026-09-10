import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest } from "@/lib/supabaseAdmin";
import { hasServiceRoleKey } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/**
 * Lightweight server-side admin verification endpoint.
 *
 * The client sends the admin bearer token; the server validates it against
 * the SERVER-ONLY ADMIN_API_TOKEN env var and confirms the service-role key
 * is configured. This replaces client-only isLocalAdmin() checks so the UI
 * can trust the response without relying on localStorage.
 *
 * GET /api/admin/verify → { isAdmin: boolean, reason?: string }
 */
export async function GET(req: NextRequest) {
  const result = authorizeAdminRequest(req.headers.get("authorization"));

  if (!result.ok) {
    return NextResponse.json(
      {
        isAdmin: false,
        reason: result.reason === "MISSING_SERVER_TOKEN"
          ? "ADMIN_API_TOKEN not configured on server"
          : "Invalid admin token",
      },
      { status: result.reason === "MISSING_SERVER_TOKEN" ? 503 : 401 }
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { isAdmin: false, reason: "SUPABASE_SERVICE_ROLE_KEY not configured" },
      { status: 503 }
    );
  }

  return NextResponse.json({ isAdmin: true });
}
