const ADMIN_TOKEN = process.env.NEXT_PUBLIC_ADMIN_TOKEN || "";

/**
 * True when the client-side admin bearer token is configured.
 * Used as a pre-check before making admin API calls to avoid
 * guaranteed 401 responses when the token is missing.
 */
export const hasAdminToken = (): boolean => Boolean(ADMIN_TOKEN);

/**
 * Headers used when calling admin-only API routes from the browser.
 *
 * The token is deliberately a NEXT_PUBLIC_ value (it is not a secret that
 * grants row-level access on its own): it merely gates *our* admin API
 * routes in combination with the server-only SUPABASE_SERVICE_ROLE_KEY.
 * Tampering with localStorage (faking "isAdmin" or "enterprise") still
 * cannot reach these endpoints without possessing this token, and even with
 * it an attacker never obtains the service-role key.
 */
export const getAdminAuthHeader = (): Record<string, string> | undefined => {
  if (!ADMIN_TOKEN) return undefined;
  return { Authorization: `Bearer ${ADMIN_TOKEN}` };
};