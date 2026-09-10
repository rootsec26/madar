"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Todo, TodoFilters, TodoInput, SubTask, Attachment } from "@/types/todo";
import { TeamMember, TaskComment } from "@/types/team";
import { supabase } from "@/lib/supabase";
import { calculateTaskXP, calculateFocusXP } from "@/types/gamification";

export const useTodos = (onXPGain?: (breakdown: ReturnType<typeof calculateTaskXP>) => void) => {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<TodoFilters>({
    status: "All",
    sortBy: "created_at",
  });

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchTodos = async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from("todos")
          .select("*")
          .order("created_at", { ascending: false });

        if (fetchError) throw fetchError;

        if (!cancelled) {
          setTodos(data || []);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Error loading todos:", err);
          setError(err instanceof Error ? err.message : "Failed to load todos");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchTodos();

    return () => {
      cancelled = true;
    };
  }, []);

  // Supabase Realtime subscription
  useEffect(() => {
    // Stable channel name so subscribers share a single named channel; the
    // random suffix previously used could produce duplicate listeners when
    // StrictMode mounts effects twice.
    const channel = supabase
      .channel("public:todos:changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "todos" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as Todo;
            // Prevent duplicates: the optimistic insert in addTodo() may
            // already have added this row before realtime echo arrives.
            setTodos((prev) =>
              prev.some((todo) => todo.id === incoming.id)
                ? prev
                : [incoming, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            setTodos((prev) =>
              prev.map((todo) =>
                todo.id === (payload.new as Todo).id ? (payload.new as Todo) : todo
              )
            );
          } else if (payload.eventType === "DELETE") {
            setTodos((prev) =>
              prev.filter((todo) => todo.id !== (payload.old as Todo).id)
            );
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []);

  const addTodo = useCallback(async (todo: TodoInput) => {
    const { data, error: insertError } = await supabase
      .from("todos")
      .insert({
        title: todo.title,
        description: todo.description || null,
        priority: todo.priority,
        due_date: todo.due_date || null,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    setTodos((prev) => [data, ...prev]);
  }, []);

  const updateTodo = useCallback(async (id: string, updates: Partial<Todo>) => {
    const updatePayload: Record<string, unknown> = {};
    if (updates.title !== undefined) updatePayload.title = updates.title;
    if (updates.description !== undefined) updatePayload.description = updates.description;
    if (updates.priority !== undefined) updatePayload.priority = updates.priority;
    if (updates.due_date !== undefined) updatePayload.due_date = updates.due_date;
    if (updates.is_completed !== undefined) updatePayload.is_completed = updates.is_completed;
    if (updates.assignees !== undefined) updatePayload.assignees = updates.assignees;
    if (updates.hourly_rate !== undefined) updatePayload.hourly_rate = updates.hourly_rate;
    if (updates.total_seconds_worked !== undefined)
      updatePayload.total_seconds_worked = updates.total_seconds_worked;
    if (updates.focus_minutes !== undefined)
      updatePayload.focus_minutes = updates.focus_minutes;
    if (updates.pomodoro_sessions !== undefined)
      updatePayload.pomodoro_sessions = updates.pomodoro_sessions;
    if (updates.client_name !== undefined) updatePayload.client_name = updates.client_name;

    const { data, error: updateError } = await supabase
      .from("todos")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (updateError) throw updateError;

    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? data : todo))
    );
  }, []);

  const deleteTodo = useCallback(async (id: string) => {
    const { error: deleteError } = await supabase
      .from("todos")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  }, []);

  const updateSubTasks = useCallback(async (id: string, subTasks: SubTask[]) => {
    const todo = todos.find((t) => t.id === id);
    const previousSubTasks = todo?.sub_tasks || [];

    const { data, error: updateError } = await supabase
      .from("todos")
      .update({ sub_tasks: subTasks })
      .eq("id", id)
      .select()
      .single();

    if (updateError) throw updateError;

    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? data : todo))
    );

    if (onXPGain && todo && !todo.is_completed) {
      const wasAllCompleted =
        previousSubTasks.length > 0 &&
        previousSubTasks.every((s) => s.is_completed);
      const isAllCompleted =
        subTasks.length > 0 && subTasks.every((s) => s.is_completed);

      if (!wasAllCompleted && isAllCompleted) {
        const xpBreakdown = calculateTaskXP(todo.priority, subTasks, true);
        onXPGain(xpBreakdown);
      }
    }
  }, [todos, onXPGain]);

  const updateAttachments = useCallback(async (id: string, attachments: Attachment[]) => {
    const { data, error: updateError } = await supabase
      .from("todos")
      .update({ attachments })
      .eq("id", id)
      .select()
      .single();

    if (updateError) throw updateError;

    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? data : todo))
    );
  }, []);

  const updateAssignees = useCallback(async (id: string, assignees: string[]) => {
    const { data, error: updateError } = await supabase
      .from("todos")
      .update({ assignees })
      .eq("id", id)
      .select()
      .single();

    if (updateError) throw updateError;

    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? data : todo))
    );
  }, []);

  const toggleComplete = useCallback(
    async (id: string) => {
      const todo = todos.find((t) => t.id === id);
      if (!todo) return;

      const wasCompleted = todo.is_completed;
      await updateTodo(id, { is_completed: !todo.is_completed });

      if (!wasCompleted && !todo.is_completed && onXPGain) {
        const subTasks = todo.sub_tasks || [];
        const allSubTasksCompleted =
          subTasks.length > 0 && subTasks.every((s) => s.is_completed);
        const xpBreakdown = calculateTaskXP(
          todo.priority,
          subTasks,
          allSubTasksCompleted
        );
        onXPGain(xpBreakdown);
      }
    },
    [todos, updateTodo, onXPGain]
  );

  const focusComplete = useCallback(
    async (todoId: string, minutes: number) => {
      const todo = todos.find((t) => t.id === todoId);
      if (!todo) return;

      const currentFocusMinutes = todo.focus_minutes || 0;
      const currentSessions = todo.pomodoro_sessions || 0;
      const currentSeconds = todo.total_seconds_worked || 0;

      await updateTodo(todoId, {
        focus_minutes: currentFocusMinutes + minutes,
        pomodoro_sessions: currentSessions + 1,
        total_seconds_worked: currentSeconds + minutes * 60,
      });

      if (onXPGain) {
        const xpBreakdown = calculateFocusXP();
        onXPGain(xpBreakdown);
      }
    },
    [todos, updateTodo, onXPGain]
  );

  const logWorkedTime = useCallback(
    async (todoId: string, seconds: number) => {
      if (seconds <= 0) return;
      const todo = todos.find((t) => t.id === todoId);
      if (!todo) return;
      const currentSeconds = todo.total_seconds_worked || 0;
      await updateTodo(todoId, {
        total_seconds_worked: currentSeconds + seconds,
      });
    },
    [todos, updateTodo]
  );

  const getFilteredTodos = () => {
    let filtered = [...todos];

    if (filters.status === "Active") {
      filtered = filtered.filter((todo) => !todo.is_completed);
    } else if (filters.status === "Completed") {
      filtered = filtered.filter((todo) => todo.is_completed);
    }

    if (filters.priority) {
      filtered = filtered.filter((todo) => todo.priority === filters.priority);
    }

    filtered.sort((a, b) => {
      if (filters.sortBy === "priority") {
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      } else if (filters.sortBy === "due_date") {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return dateA - dateB;
      } else {
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
    });

    return filtered;
  };

  const stats = {
    total: todos.length,
    completed: todos.filter((t) => t.is_completed).length,
    active: todos.filter((t) => !t.is_completed).length,
    progress:
      todos.length > 0
        ? Math.round(
            (todos.filter((t) => t.is_completed).length / todos.length) * 100
          )
        : 0,
  };

  return {
    todos: getFilteredTodos(),
    allTodos: todos,
    filters,
    setFilters,
    addTodo,
    updateTodo,
    deleteTodo,
    updateSubTasks,
    updateAttachments,
    updateAssignees,
    toggleComplete,
    focusComplete,
    logWorkedTime,
    stats,
    isLoading,
    error,
  };
};
