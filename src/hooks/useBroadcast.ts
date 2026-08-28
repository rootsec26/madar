"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface SystemAnnouncement {
  id: string;
  message: string;
  is_active: boolean;
  created_at: string;
}

export const useBroadcast = () => {
  const [activeAnnouncement, setActiveAnnouncement] = useState<SystemAnnouncement | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasTable, setHasTable] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchActiveAnnouncement = async () => {
      try {
        const { data, error } = await supabase
          .from("system_announcements")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist") || error.message?.includes("relation")) {
            if (!cancelled) setHasTable(false);
            return;
          }
          if (error.code === "PGRST116") {
            if (!cancelled) setActiveAnnouncement(null);
            return;
          }
          throw error;
        }

        if (!cancelled && data) {
          const dismissedId = localStorage.getItem("dismissed_announcement");
          if (dismissedId !== data.id) {
            setActiveAnnouncement(data);
          }
        }
      } catch (err) {
        console.error("Error loading announcement:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchActiveAnnouncement();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasTable) {
      setIsLoading(false);
      return;
    }

    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      channel = supabase
        .channel("system_announcements_channel")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "system_announcements" },
          (payload) => {
            if (payload.eventType === "INSERT") {
              const newAnnouncement = payload.new as SystemAnnouncement;
              if (newAnnouncement.is_active) {
                const dismissedId = localStorage.getItem("dismissed_announcement");
                if (dismissedId !== newAnnouncement.id) {
                  setActiveAnnouncement(newAnnouncement);
                  setIsDismissed(false);
                }
              }
            } else if (payload.eventType === "UPDATE") {
              const updated = payload.new as SystemAnnouncement;
              if (updated.is_active) {
                const dismissedId = localStorage.getItem("dismissed_announcement");
                if (dismissedId !== updated.id) {
                  setActiveAnnouncement(updated);
                  setIsDismissed(false);
                }
              } else {
                setActiveAnnouncement(null);
              }
            } else if (payload.eventType === "DELETE") {
              setActiveAnnouncement(null);
            }
          }
        )
        .subscribe();
    } catch (err) {
      console.error("Error subscribing to announcements:", err);
    }

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [hasTable]);

  const dismissAnnouncement = useCallback(() => {
    if (activeAnnouncement) {
      localStorage.setItem("dismissed_announcement", activeAnnouncement.id);
      setIsDismissed(true);
      setActiveAnnouncement(null);
    }
  }, [activeAnnouncement]);

  const publishAnnouncement = useCallback(async (message: string) => {
    if (!hasTable) {
      throw new Error("جدول الإشعارات غير موجود. يرجى تشغيل SQL Migration أولاً.");
    }

    const { error: deactivateError } = await supabase
      .from("system_announcements")
      .update({ is_active: false })
      .eq("is_active", true);

    if (deactivateError) {
      if (deactivateError.code === "42P01" || deactivateError.message?.includes("does not exist")) {
        throw new Error("جدول الإشعارات غير موجود. يرجى تشغيل SQL Migration أولاً.");
      }
      throw deactivateError;
    }

    const { data, error: insertError } = await supabase
      .from("system_announcements")
      .insert({ message: message.trim(), is_active: true })
      .select()
      .single();

    if (insertError) {
      if (insertError.code === "42P01" || insertError.message?.includes("does not exist")) {
        throw new Error("جدول الإشعارات غير موجود. يرجى تشغيل SQL Migration أولاً.");
      }
      throw insertError;
    }

    return data as SystemAnnouncement;
  }, [hasTable]);

  return {
    activeAnnouncement,
    isDismissed,
    isLoading,
    hasTable,
    dismissAnnouncement,
    publishAnnouncement,
  };
};
