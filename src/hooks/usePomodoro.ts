"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

export type PomodoroState = "idle" | "running" | "paused" | "completed";

interface UsePomodoroProps {
  initialMinutes?: number;
  onComplete?: (durationMinutes: number) => void;
}

const DURATION_STORAGE_KEY = "pomodoro-preferred-duration";

export const usePomodoro = ({
  initialMinutes = 25,
  onComplete,
}: UsePomodoroProps = {}) => {
  const [state, setState] = useState<PomodoroState>("idle");
  const [durationMinutes, setDurationMinutes] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(DURATION_STORAGE_KEY);
      return stored ? parseInt(stored, 10) : initialMinutes;
    }
    return initialMinutes;
  });
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const alertAudioRef = useRef<HTMLAudioElement | null>(null);
  const durationRef = useRef(durationMinutes);

  const totalSeconds = durationMinutes * 60;
  const progress = totalSeconds > 0 ? ((totalSeconds - timeLeft) / totalSeconds) * 100 : 0;

  const formatTime = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const playAlert = useCallback(() => {
    if (alertAudioRef.current) {
      alertAudioRef.current.currentTime = 0;
      alertAudioRef.current.play().catch(() => {});
    }
  }, []);

  const stopAlert = useCallback(() => {
    if (alertAudioRef.current) {
      alertAudioRef.current.pause();
      alertAudioRef.current.currentTime = 0;
    }
  }, []);

  const setDuration = useCallback((minutes: number) => {
    const clamped = Math.max(1, Math.min(120, minutes));
    setDurationMinutes(clamped);
    durationRef.current = clamped;
    if (state === "idle") {
      setTimeLeft(clamped * 60);
    }
  }, [state]);

  const start = useCallback(() => {
    setState("running");
  }, []);

  const pause = useCallback(() => {
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    setState("running");
  }, []);

  const reset = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setState("idle");
    setTimeLeft(durationRef.current * 60);
    stopAlert();
  }, [stopAlert]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  useEffect(() => {
    localStorage.setItem(DURATION_STORAGE_KEY, durationMinutes.toString());
  }, [durationMinutes]);

  useEffect(() => {
    if (state === "running") {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
            setState("completed");
            playAlert();
            onComplete?.(durationRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [state, onComplete, playAlert]);

  useEffect(() => {
    if (soundEnabled) {
      if (!audioRef.current) {
        audioRef.current = new Audio(
          "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdH+JkI+LfnR1eX6GjIqHgXx4eHuCioeFgH17fIOIiIaCf31+gYeIiIaCf35+gIWIiIeDgH5+gIWIiIeEgX9/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gISIiIeEgoB/gA=="
        );
        audioRef.current.loop = true;
        audioRef.current.volume = 0.3;
      }
      audioRef.current.play().catch(() => {});
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (alertAudioRef.current) {
        alertAudioRef.current.pause();
        alertAudioRef.current = null;
      }
    };
  }, []);

  return {
    state,
    timeLeft,
    formattedTime: formatTime(timeLeft),
    progress,
    soundEnabled,
    durationMinutes,
    isEditable: state === "idle" || state === "completed",
    setDuration,
    start,
    pause,
    resume,
    reset,
    toggleSound,
    stopAlert,
  };
};
