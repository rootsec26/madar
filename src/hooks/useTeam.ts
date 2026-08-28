"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { TeamMember, TaskComment } from "@/types/team";
import { supabase } from "@/lib/supabase";

export const useTeamMembers = () => {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchMembers = async () => {
      try {
        const { data, error } = await supabase
          .from("team_members")
          .select("*")
          .order("name");

        if (error) throw error;
        if (!cancelled) setMembers(data || []);
      } catch (err) {
        console.error("Error loading team members:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchMembers();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const channelName = `team_members_channel_${Math.random()}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "team_members" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setMembers((prev) => [...prev, payload.new as TeamMember]);
          } else if (payload.eventType === "UPDATE") {
            setMembers((prev) =>
              prev.map((m) =>
                m.id === (payload.new as TeamMember).id
                  ? (payload.new as TeamMember)
                  : m
              )
            );
          } else if (payload.eventType === "DELETE") {
            setMembers((prev) =>
              prev.filter((m) => m.id !== (payload.old as TeamMember).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const addMember = useCallback(
    async (name: string, color: string, username?: string) => {
      const insertData: {
        name: string;
        color: string;
        role: string;
        username?: string;
      } = { name, color, role: "member" };
      if (username) insertData.username = username;

      const { data, error } = await supabase
        .from("team_members")
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    []
  );

  const searchMembers = useCallback(async (query: string) => {
    if (!query.trim()) return [];

    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .ilike("username", `%${query.trim()}%`)
      .order("username");

    if (error) throw error;
    return (data || []) as TeamMember[];
  }, []);

  const findMemberByUsername = useCallback(async (username: string) => {
    if (!username.trim()) return null;

    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .eq("username", username.trim())
      .single();

    if (error || !data) return null;
    return data as TeamMember;
  }, []);

  const createOrUpdateProfile = useCallback(
    async (name: string, username: string, color: string) => {
      const { data: existing } = await supabase
        .from("team_members")
        .select("*")
        .eq("username", username.trim())
        .single();

      if (existing) {
        const { data, error } = await supabase
          .from("team_members")
          .update({ name, color })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return data as TeamMember;
      }

      const { data, error } = await supabase
        .from("team_members")
        .insert({ name, username: username.trim(), color, role: "member" })
        .select()
        .single();

      if (error) throw error;
      return data as TeamMember;
    },
    []
  );

  const updateMember = useCallback(
    async (id: string, updates: Partial<Pick<TeamMember, "name" | "username" | "color" | "role">>) => {
      const { data, error } = await supabase
        .from("team_members")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as TeamMember;
    },
    []
  );

  const deleteMember = useCallback(async (id: string) => {
    const { error: membershipError } = await supabase
      .from("team_memberships")
      .delete()
      .eq("member_id", id);

    if (membershipError) throw membershipError;

    const { error: commentError } = await supabase
      .from("task_comments")
      .delete()
      .eq("author_id", id);

    if (commentError) throw commentError;

    const { data: memberTodos } = await supabase
      .from("todos")
      .select("id, assignees")
      .not("assignees", "is", null);

    if (memberTodos) {
      for (const todo of memberTodos) {
        if (todo.assignees && Array.isArray(todo.assignees) && todo.assignees.includes(id)) {
          const newAssignees = todo.assignees.filter((a: string) => a !== id);
          await supabase
            .from("todos")
            .update({ assignees: newAssignees })
            .eq("id", todo.id);
        }
      }
    }

    const { error } = await supabase
      .from("team_members")
      .delete()
      .eq("id", id);

    if (error) throw error;
  }, []);

  const changeRole = useCallback(
    async (id: string, newRole: "admin" | "member" | "viewer") => {
      return updateMember(id, { role: newRole });
    },
    [updateMember]
  );

  return {
    members,
    isLoading,
    addMember,
    searchMembers,
    findMemberByUsername,
    createOrUpdateProfile,
    updateMember,
    deleteMember,
    changeRole,
  };
};

export const useTaskComments = (taskId: string | null) => {
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!taskId) {
      setComments([]);
      return;
    }

    let cancelled = false;

    const fetchComments = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("task_comments")
          .select("*")
          .eq("task_id", taskId)
          .order("created_at", { ascending: true });

        if (error) throw error;
        if (!cancelled) setComments(data || []);
      } catch (err) {
        console.error("Error loading comments:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchComments();

    return () => {
      cancelled = true;
    };
  }, [taskId]);

  useEffect(() => {
    if (!taskId) return;

    const channelName = `task_comments_channel_${taskId}_${Math.random()}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "task_comments",
          filter: `task_id=eq.${taskId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setComments((prev) => [...prev, payload.new as TaskComment]);
          } else if (payload.eventType === "DELETE") {
            setComments((prev) =>
              prev.filter((c) => c.id !== (payload.old as TaskComment).id)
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
  }, [taskId]);

  const addComment = useCallback(
    async (content: string, author: TeamMember) => {
      if (!taskId) return;

      const { data, error } = await supabase
        .from("task_comments")
        .insert({
          task_id: taskId,
          author_id: author.id,
          author_name: author.name,
          author_color: author.color,
          content,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    [taskId]
  );

  const deleteComment = useCallback(async (commentId: string) => {
    const { error } = await supabase
      .from("task_comments")
      .delete()
      .eq("id", commentId);

    if (error) throw error;
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  }, []);

  return { comments, isLoading, addComment, deleteComment };
};
