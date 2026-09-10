"use client";

import { useState, useEffect, useCallback } from "react";
import { getAdminAuthHeader, hasAdminToken } from "@/lib/adminClient";

export interface AdminVerifyResult {
  isAdmin: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * Server-side admin verification hook.
 *
 * Calls GET /api/admin/verify which validates the ADMIN_API_TOKEN against
 * the server-only env var. This replaces client-only isLocalAdmin() checks
 * so the UI can trust the response without relying on localStorage.
 *
 * The result is cached for the session and re-verified on mount.
 */
let cachedResult: boolean | null = null;

export const useAdminVerify = (): AdminVerifyResult => {
  const [isAdmin, setIsAdmin] = useState<boolean>(cachedResult ?? false);
  const [isLoading, setIsLoading] = useState(cachedResult === null);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async () => {
    if (!hasAdminToken()) {
      setIsAdmin(false);
      setIsLoading(false);
      cachedResult = false;
      return;
    }

    try {
      const res = await fetch("/api/admin/verify", {
        method: "GET",
        headers: getAdminAuthHeader(),
      });

      const data = await res.json();
      const result = res.ok && data.isAdmin === true;
      setIsAdmin(result);
      cachedResult = result;
      if (!result) {
        setError(data.reason || "Not authorized");
      }
    } catch {
      setIsAdmin(false);
      cachedResult = false;
      setError("Failed to verify admin status");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    verify();
  }, [verify]);

  return { isAdmin, isLoading, error };
};
