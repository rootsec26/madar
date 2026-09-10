"use client";

import { useState, useCallback } from "react";
import { SubTask } from "@/types/todo";
import { useAIValidation } from "@/hooks/useAIValidation";

interface AnalysisResult {
  summary: string;
  subTasks: SubTask[];
}

export const useDocumentAnalyzer = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(
    null
  );
  const { validate } = useAIValidation();

  const analyze = useCallback(
    async (content: string, fileName?: string, fileType?: string) => {
      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysisResult(null);

      try {
        const validation = await validate();
        if (!validation.allowed) {
          if (validation.reason === "AUTHENTICATION_REQUIRED") {
            throw new Error("يجب تسجيل الدخول لاستخدام تحليل المستندات");
          }
          if (validation.reason === "UPGRADE_REQUIRED") {
            throw new Error("تحليل المستندات يتطلب اشتراك Pro أو Enterprise");
          }
          throw new Error("لقد وصلت إلى الحد الأقصى لاستخدام الذكاء الاصطناعي");
        }

        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, fileName, fileType }),
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "فشل في تحليل المحتوى");
        }

        const data = await response.json();
        setAnalysisResult({
          summary: data.summary,
          subTasks: data.sub_tasks,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "حدث خطأ غير متوقع";
        setAnalysisError(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [validate]
  );

  const clearResult = useCallback(() => setAnalysisResult(null), []);
  const clearError = useCallback(() => setAnalysisError(null), []);
  const reset = useCallback(() => {
    setAnalysisResult(null);
    setAnalysisError(null);
  }, []);

  return {
    isAnalyzing,
    analysisError,
    analysisResult,
    analyze,
    clearResult,
    clearError,
    reset,
  };
};
