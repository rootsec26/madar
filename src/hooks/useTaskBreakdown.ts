"use client";

import { useState, useCallback } from "react";
import { SubTask } from "@/types/todo";

export const useTaskBreakdown = () => {
  const [isBreaking, setIsBreaking] = useState(false);
  const [breakdownError, setBreakdownError] = useState<string | null>(null);

  const breakdownTask = useCallback(
    async (todoId: string, title: string, onSave: (subTasks: SubTask[]) => Promise<void>) => {
      setIsBreaking(true);
      setBreakdownError(null);

      try {
        const response = await fetch("/api/breakdown", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        });

        if (!response.ok) {
          throw new Error("فشل في تفكيك المهمة");
        }

        const data = await response.json();
        const subTasks: SubTask[] = data.sub_tasks;

        await onSave(subTasks);
      } catch (err) {
        const message = err instanceof Error ? err.message : "حدث خطأ غير متوقع";
        setBreakdownError(message);
      } finally {
        setIsBreaking(false);
      }
    },
    []
  );

  const clearError = useCallback(() => setBreakdownError(null), []);

  return { isBreaking, breakdownError, breakdownTask, clearError };
};
