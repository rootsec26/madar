"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { XPBreakdown, getTotalXPFromBreakdown } from "@/types/gamification";
import { Zap, Trophy, Star } from "lucide-react";

interface XPNotificationProps {
  breakdown: XPBreakdown | null;
  onDismiss: () => void;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  delay: number;
}

const COLORS = [
  "bg-yellow-400",
  "bg-purple-500",
  "bg-indigo-500",
  "bg-green-400",
  "bg-pink-500",
  "bg-orange-400",
];

const createParticles = (): Particle[] =>
  Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: -10,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    delay: Math.random() * 0.5,
  }));

const Confetti = ({ particles }: { particles: Particle[] }) => (
  <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
    {particles.map((particle) => (
      <div
        key={particle.id}
        className={`absolute w-2 h-2 rounded-full ${particle.color} animate-confetti`}
        style={{
          left: `${particle.x}%`,
          top: `${particle.y}%`,
          animationDelay: `${particle.delay}s`,
        }}
      />
    ))}
    <style jsx>{`
      @keyframes confetti {
        0% {
          transform: translateY(0) rotate(0deg);
          opacity: 1;
        }
        100% {
          transform: translateY(100vh) rotate(720deg);
          opacity: 0;
        }
      }
      .animate-confetti {
        animation: confetti 2s ease-out forwards;
      }
    `}</style>
  </div>
);

const XPBadge = ({
  breakdown,
  isVisible,
}: {
  breakdown: XPBreakdown;
  isVisible: boolean;
}) => {
  const totalXP = getTotalXPFromBreakdown(breakdown);

  return (
    <div
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-500 ${
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 -translate-y-4 pointer-events-none"
      }`}
    >
      <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20">
        <div className="flex items-center gap-1">
          <Zap className="w-5 h-5 text-yellow-300" />
          <span className="text-xl font-bold">+{totalXP} XP</span>
        </div>
        <div className="w-px h-6 bg-white/30" />
        <div className="flex items-center gap-2 text-sm">
          {breakdown.taskCompletion > 0 && (
            <span className="flex items-center gap-1">
              <Star className="w-4 h-4 text-yellow-300" />
              +{breakdown.taskCompletion}
            </span>
          )}
          {breakdown.subTasksBonus > 0 && (
            <span className="flex items-center gap-1">
              <Trophy className="w-4 h-4 text-green-300" />
              +{breakdown.subTasksBonus}
            </span>
          )}
          {breakdown.focusSessionBonus > 0 && (
            <span className="flex items-center gap-1">
              <Zap className="w-4 h-4 text-blue-300" />
              +{breakdown.focusSessionBonus}
            </span>
          )}
        </div>
        <span className="text-lg">🎉</span>
      </div>
    </div>
  );
};

interface NotificationState {
  particles: Particle[];
  showConfetti: boolean;
  showBadge: boolean;
  currentBreakdown: XPBreakdown | null;
}

export const XPNotification = ({
  breakdown,
  onDismiss,
}: XPNotificationProps) => {
  const [state, setState] = useState<NotificationState>({
    particles: [],
    showConfetti: false,
    showBadge: false,
    currentBreakdown: null,
  });
  const timeoutRefs = useRef<NodeJS.Timeout[]>([]);
  const breakdownIdRef = useRef<string | null>(null);

  const cleanup = useCallback(() => {
    timeoutRefs.current.forEach(clearTimeout);
    timeoutRefs.current = [];
  }, []);

  useEffect(() => {
    if (!breakdown) return;

    const breakdownId = JSON.stringify(breakdown);
    if (breakdownId === breakdownIdRef.current) return;

    cleanup();
    breakdownIdRef.current = breakdownId;

    setState({
      particles: createParticles(),
      showConfetti: true,
      showBadge: true,
      currentBreakdown: breakdown,
    });

    const confettiTimer = setTimeout(() => {
      setState((prev) => ({ ...prev, showConfetti: false }));
    }, 2000);

    const dismissTimer = setTimeout(() => {
      setState((prev) => ({ ...prev, showBadge: false }));
      onDismiss();
      breakdownIdRef.current = null;
    }, 3000);

    timeoutRefs.current = [confettiTimer, dismissTimer];

    return cleanup;
  }, [breakdown, onDismiss, cleanup]);

  if (!state.currentBreakdown) return null;

  return (
    <>
      {state.showConfetti && <Confetti particles={state.particles} />}
      <XPBadge
        breakdown={state.currentBreakdown}
        isVisible={state.showBadge}
      />
    </>
  );
};
