"use client";

import { useState, useCallback } from "react";

export interface AIValidationResult {
  allowed: boolean;
  reason?: string;
  remaining: number;
  tier: string;
}

export const useAIValidation = () => {
  const [isValidating, setIsValidating] = useState(false);

  const validate = useCallback(async (): Promise<AIValidationResult> => {
    setIsValidating(true);
    try {
      const res = await fetch("/api/ai/validate", { method: "GET" });
      const data = await res.json();
      return data as AIValidationResult;
    } catch {
      return { allowed: false, reason: "NETWORK_ERROR", remaining: 0, tier: "free" };
    } finally {
      setIsValidating(false);
    }
  }, []);

  return { validate, isValidating };
};
