"use client";

import { useState, useEffect } from "react";
import { useBroadcast } from "@/hooks/useBroadcast";
import { Megaphone, X } from "lucide-react";

export const BroadcastBanner = () => {
  const { activeAnnouncement, isDismissed, isLoading, hasTable, dismissAnnouncement } = useBroadcast();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (activeAnnouncement && !isDismissed && !isLoading && hasTable) {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [activeAnnouncement, isDismissed, isLoading, hasTable]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => {
      dismissAnnouncement();
    }, 300);
  };

  if (!isVisible || !activeAnnouncement) return null;

  return (
    <div className="mb-4 animate-fadeIn">
      <div className="relative bg-gradient-to-l from-blue-600 via-indigo-600 to-purple-600 text-white rounded-2xl px-5 py-4 shadow-lg shadow-blue-500/20 overflow-hidden">
        <div className="absolute inset-0 bg-white/5 pattern-dots" />
        <div className="relative flex items-center gap-4">
          <div className="p-2 bg-white/20 rounded-xl shrink-0 backdrop-blur-sm">
            <Megaphone className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold mb-0.5 opacity-90">إعلان عام</p>
            <p className="text-sm leading-relaxed opacity-95">{activeAnnouncement.message}</p>
          </div>
          <button
            onClick={handleDismiss}
            className="p-2 hover:bg-white/20 rounded-xl transition-colors shrink-0 backdrop-blur-sm"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
