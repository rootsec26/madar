"use client";

import { useState, useEffect, useCallback } from "react";
import { Team, TeamMembership } from "@/types/team";
import { supabase } from "@/lib/supabase";

export const useTeams = () => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [memberships, setMemberships] = useState<TeamMembership[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        const [teamsResult, membershipsResult] = await Promise.all([
          supabase.from("teams").select("*").order("created_at", { ascending: false }),
          supabase.from("team_memberships").select("*"),
        ]);

        if (!cancelled) {
          setTeams(teamsResult.data || []);
          setMemberships(membershipsResult.data || []);
        }
      } catch (err) {
        console.error("Error loading teams:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const teamsChannel = supabase
      .channel("teams_channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "teams" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setTeams((prev) => [payload.new as Team, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setTeams((prev) =>
              prev.map((t) =>
                t.id === (payload.new as Team).id ? (payload.new as Team) : t
              )
            );
          } else if (payload.eventType === "DELETE") {
            setTeams((prev) =>
              prev.filter((t) => t.id !== (payload.old as Team).id)
            );
          }
        }
      )
      .subscribe();

    const membershipsChannel = supabase
      .channel("memberships_channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "team_memberships" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setMemberships((prev) => [...prev, payload.new as TeamMembership]);
          } else if (payload.eventType === "UPDATE") {
            setMemberships((prev) =>
              prev.map((m) =>
                m.id === (payload.new as TeamMembership).id
                  ? (payload.new as TeamMembership)
                  : m
              )
            );
          } else if (payload.eventType === "DELETE") {
            setMemberships((prev) =>
              prev.filter((m) => m.id !== (payload.old as TeamMembership).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(teamsChannel);
      supabase.removeChannel(membershipsChannel);
    };
  }, []);

  const createTeam = useCallback(
    async (name: string, description: string, ownerId: string) => {
      const { data, error } = await supabase
        .from("teams")
        .insert({ name, description, owner_id: ownerId })
        .select()
        .single();

      if (error) throw error;

      const { error: membershipError } = await supabase
        .from("team_memberships")
        .insert({
          team_id: data.id,
          member_id: ownerId,
          status: "accepted",
          responded_at: new Date().toISOString(),
        });

      if (membershipError) throw membershipError;

      return data as Team;
    },
    []
  );

  const deleteTeam = useCallback(async (teamId: string) => {
    const { error } = await supabase.from("teams").delete().eq("id", teamId);
    if (error) throw error;
  }, []);

  const updateTeam = useCallback(
    async (teamId: string, updates: Partial<Pick<Team, "name" | "description">>) => {
      const { data, error } = await supabase
        .from("teams")
        .update(updates)
        .eq("id", teamId)
        .select()
        .single();

      if (error) throw error;
      return data as Team;
    },
    []
  );

  const inviteMember = useCallback(
    async (teamId: string, memberId: string) => {
      const { data, error } = await supabase
        .from("team_memberships")
        .insert({ team_id: teamId, member_id: memberId, status: "pending" })
        .select()
        .single();

      if (error) throw error;
      return data as TeamMembership;
    },
    []
  );

  const acceptInvitation = useCallback(async (membershipId: string) => {
    const { error } = await supabase
      .from("team_memberships")
      .update({
        status: "accepted",
        responded_at: new Date().toISOString(),
      })
      .eq("id", membershipId);

    if (error) throw error;
  }, []);

  const rejectInvitation = useCallback(async (membershipId: string) => {
    const { error } = await supabase
      .from("team_memberships")
      .update({
        status: "rejected",
        responded_at: new Date().toISOString(),
      })
      .eq("id", membershipId);

    if (error) throw error;
  }, []);

  const removeMember = useCallback(async (membershipId: string) => {
    const { error } = await supabase
      .from("team_memberships")
      .delete()
      .eq("id", membershipId);

    if (error) throw error;
  }, []);

  const getTeamMembers = useCallback(
    (teamId: string) => {
      return memberships.filter((m) => m.team_id === teamId);
    },
    [memberships]
  );

  const getMemberTeams = useCallback(
    (memberId: string) => {
      return memberships.filter((m) => m.member_id === memberId);
    },
    [memberships]
  );

  return {
    teams,
    memberships,
    isLoading,
    createTeam,
    deleteTeam,
    updateTeam,
    inviteMember,
    acceptInvitation,
    rejectInvitation,
    removeMember,
    getTeamMembers,
    getMemberTeams,
  };
};
