"use client";

import { useState, useCallback } from "react";

export interface UserSettings {
  displayName: string;
  username: string;
  dailyTarget: number;
  taskCompletionSound: boolean;
  pomodoroSound: boolean;
  notifications: boolean;
}

const STORAGE_KEY = "todo_user_settings";

const defaultSettings: UserSettings = {
  displayName: "مستخدم",
  username: "",
  dailyTarget: 5,
  taskCompletionSound: true,
  pomodoroSound: true,
  notifications: true,
};

function loadSettings(): UserSettings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(settings: UserSettings) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export const useSettings = () => {
  const [settings, setSettingsState] = useState<UserSettings>(loadSettings);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettingsState(defaultSettings);
    saveSettings(defaultSettings);
  }, []);

  return { settings, updateSettings, resetSettings };
};
