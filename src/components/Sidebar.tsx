"use client";

import { useState, useEffect } from "react";
import { TodoFilters } from "@/types/todo";
import {
  CheckSquare,
  Home,
  ClipboardList,
  CheckCircle,
  Star,
  Calendar,
  BarChart3,
  Settings,
  Rocket,
  Grid3X3,
  PieChart,
  Shield,
  Menu,
  X,
  FileText,
  Crown,
  Lock,
} from "lucide-react";
import { useSubscription, openUpgrade, canUse, getSubscriptionBadge } from "@/lib/subscriptionStore";
import { TIER_LABELS } from "@/lib/premium";
import { useSystemConfig } from "@/lib/systemConfigStore";

export type ActiveView =
  | "home"
  | "all"
  | "completed"
  | "important"
  | "calendar"
  | "stats"
  | "settings"
  | "matrix"
  | "analytics"
  | "admin_panel"
  | "invoices";

interface SidebarProps {
  filters: TodoFilters;
  onFiltersChange: (filters: TodoFilters) => void;
  stats: { total: number; completed: number; active: number };
  highPriorityCount: number;
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  userName: string;
  dailyTarget: number;
  username: string;
}

export const Sidebar = ({
  stats,
  highPriorityCount,
  activeView,
  onViewChange,
  userName,
  dailyTarget,
  username,
}: SidebarProps) => {
  const [isMounted, setIsMounted] = useState(false);
  const { tier } = useSubscription();
  useSystemConfig();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const navItems = [
    {
      icon: <Home className="w-5 h-5" />,
      label: "الرئيسية",
      view: "home" as ActiveView,
    },
    {
      icon: <ClipboardList className="w-5 h-5" />,
      label: "جميع المهام",
      view: "all" as ActiveView,
      badge: stats.total,
    },
    {
      icon: <CheckCircle className="w-5 h-5" />,
      label: "المهام المكتملة",
      view: "completed" as ActiveView,
      badge: stats.completed,
    },
    {
      icon: <Star className="w-5 h-5" />,
      label: "المهام المهمة",
      view: "important" as ActiveView,
      badge: highPriorityCount,
    },
    {
      icon: <Grid3X3 className="w-5 h-5" />,
      label: "مصفوفة الأولويات 🎯",
      view: "matrix" as ActiveView,
    },
    {
      icon: <Calendar className="w-5 h-5" />,
      label: "التقويم",
      view: "calendar" as ActiveView,
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      label: "الإحصائيات",
      view: "stats" as ActiveView,
    },
    {
      icon: <PieChart className="w-5 h-5" />,
      label: "تحليل الإنتاجية 📊",
      view: "analytics" as ActiveView,
      requiresEnterprise: true,
    },
    {
      icon: <FileText className="w-5 h-5" />,
      label: "الفواتير 💼",
      view: "invoices" as ActiveView,
      requiresPro: true,
    },
    {
      icon: <Settings className="w-5 h-5" />,
      label: "الإعدادات",
      view: "settings" as ActiveView,
    },
  ];

  const adminNavItems = [
    {
      icon: <Shield className="w-5 h-5" />,
      label: "لوحة التحكم ⚙️",
      view: "admin_panel" as ActiveView,
    },
  ];

  const isAdmin = isMounted && typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return (
    <aside className="hidden md:flex fixed right-0 top-0 h-screen w-72 bg-white dark:bg-slate-900 border-l border-gray-200 dark:border-slate-700/50 flex-col z-40 transition-colors duration-300">
      {/* Logo */}
      <div className="p-6 flex items-center gap-3">
        <div className="p-2.5 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl shadow-lg shadow-teal-500/20">
          <CheckSquare className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white transition-colors">
          مَدار
        </h1>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isInvoiceLocked =
            isMounted &&
            (item as { requiresPro?: boolean }).requiresPro &&
            !canUse("invoice");
          const isAnalyticsLocked =
            isMounted &&
            (item as { requiresEnterprise?: boolean }).requiresEnterprise &&
            !canUse("productivity_reports");
          const isLocked = Boolean(isInvoiceLocked || isAnalyticsLocked);

          return (
          <button
            key={item.view}
            onClick={() => {
              if (isInvoiceLocked) {
                openUpgrade("invoice");
                return;
              }
              if (isAnalyticsLocked) {
                openUpgrade("productivity_reports");
                return;
              }
              onViewChange(item.view);
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
              activeView === item.view
                ? "bg-gradient-to-l from-teal-600/20 to-emerald-600/10 text-teal-600 dark:text-teal-400 border border-teal-500/20"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-800 dark:hover:text-gray-200"
            } ${isLocked ? "opacity-90" : ""}`}
            title={
              isLocked
                ? (item as { requiresPro?: boolean }).requiresPro
                  ? "متاح في Pro — اضغط للترقية"
                  : "متاح في Enterprise — اضغط للترقية"
                : item.label
            }
          >
            <span
              className={
                activeView === item.view
                  ? "text-teal-500 dark:text-teal-400"
                  : "text-gray-400 dark:text-gray-500"
              }
            >
              {item.icon}
            </span>
            <span className="flex-1 text-right">{item.label}</span>
            {isLocked && (
              <span className="flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Lock className="w-2.5 h-2.5" />
                {(item as { requiresPro?: boolean }).requiresPro ? "Pro" : "Ent"}
              </span>
            )}
            {item.badge !== undefined && item.badge > 0 && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${
                  activeView === item.view
                    ? "bg-teal-500/20 text-teal-600 dark:text-teal-300"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-gray-400"
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
          );
        })}

        {isAdmin && (
          <>
            <div className="border-t border-gray-200 dark:border-slate-700/50 my-2" />
            {adminNavItems.map((item) => (
              <button
                key={item.view}
                onClick={() => onViewChange(item.view)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeView === item.view
                    ? "bg-gradient-to-l from-purple-600/20 to-indigo-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                    : "text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10"
                }`}
              >
                <span
                  className={
                    activeView === item.view
                      ? "text-purple-500 dark:text-purple-400"
                      : "text-purple-400 dark:text-purple-500"
                  }
                >
                  {item.icon}
                </span>
                <span className="flex-1 text-right">{item.label}</span>
              </button>
            ))}
          </>
        )}
      </nav>

      {/* Subscription Promo Card */}
      <div className="mx-3 mb-3 p-4 bg-gradient-to-br from-teal-600/10 dark:from-teal-600/20 to-emerald-600/5 dark:to-emerald-600/10 border border-teal-500/15 dark:border-teal-500/20 rounded-2xl transition-colors">
        <button
          onClick={() => openUpgrade(null)}
          className="w-full text-right group"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 bg-teal-500/15 dark:bg-teal-500/20 rounded-lg group-hover:scale-110 transition-transform">
              <Rocket className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-300" suppressHydrationWarning>
                {isMounted && tier !== "free"
                  ? `خطة ${TIER_LABELS[tier]} مفعّلة`
                  : "ارتقِ إلى Pro"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5" suppressHydrationWarning>
                {isMounted && tier !== "free"
                  ? "استمر بالتميّز ⚡"
                  : "فواتير PDF، Voice & AI غير محدود"}
              </p>
            </div>
          </div>
        </button>
        <div className="mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[10px] px-2 py-1 rounded-full bg-amber-400/15 text-amber-600 dark:text-amber-400">
            <Crown className="w-3 h-3" />
            {isMounted && tier !== "free" ? TIER_LABELS[tier] : "غير مفعّل"}
          </span>
          {(!isMounted || tier === "free") && (
            <button
              onClick={() => openUpgrade(null)}
              className="text-[10px] font-bold text-teal-600 dark:text-teal-400 hover:underline"
            >
              $9.99/شهر
            </button>
          )}
        </div>
        {isMounted && tier !== "free" && (
          <div className="mt-2.5 pt-2.5 border-t border-teal-500/10 flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              الحالة: {getSubscriptionBadge().status}
            </span>
            {getSubscriptionBadge().expiresDisplay && (
              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                {getSubscriptionBadge().expiresDisplay}
              </span>
            )}
          </div>
        )}
      </div>

      {/* User Profile */}
      <div className="p-4 border-t border-gray-200 dark:border-slate-700/50 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg shrink-0" suppressHydrationWarning>
            {isMounted ? (userName.trim() ? userName.trim()[0] : "N") : "N"}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 dark:text-white transition-colors truncate" suppressHydrationWarning>
              {isMounted ? (userName.trim() || "مستخدم") : "مستخدم"}
            </p>
            {isMounted && username && (
              <p className="text-[11px] text-teal-500 dark:text-teal-400 transition-colors truncate" dir="ltr" suppressHydrationWarning>
                @{username}
              </p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400 transition-colors" suppressHydrationWarning>
              الهدف: {isMounted ? dailyTarget : 5} مهام/يوم
            </p>
          </div>
        </div>
        {isMounted && tier !== "free" && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
            <Crown className="w-3 h-3 text-emerald-500" />
            <span className="text-[10px] font-bold">{getSubscriptionBadge().label}</span>
            <span className="w-1 h-1 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-medium">{getSubscriptionBadge().status}</span>
          </div>
        )}
      </div>
    </aside>
  );
};

export const MobileNavbar = ({
  activeView,
  onViewChange,
  userName,
  stats,
  highPriorityCount,
  username,
  dailyTarget,
}: {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  userName: string;
  stats: { total: number; completed: number; active: number };
  highPriorityCount: number;
  username: string;
  dailyTarget: number;
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const { tier } = useSubscription();
  useSystemConfig();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const navItems = [
    { icon: <Home className="w-5 h-5" />, label: "الرئيسية", view: "home" as ActiveView },
    { icon: <ClipboardList className="w-5 h-5" />, label: "جميع المهام", view: "all" as ActiveView, badge: stats.total },
    { icon: <CheckCircle className="w-5 h-5" />, label: "المهام المكتملة", view: "completed" as ActiveView, badge: stats.completed },
    { icon: <Star className="w-5 h-5" />, label: "المهام المهمة", view: "important" as ActiveView, badge: highPriorityCount },
    { icon: <Grid3X3 className="w-5 h-5" />, label: "مصفوفة الأولويات", view: "matrix" as ActiveView },
    { icon: <Calendar className="w-5 h-5" />, label: "التقويم", view: "calendar" as ActiveView },
    { icon: <BarChart3 className="w-5 h-5" />, label: "الإحصائيات", view: "stats" as ActiveView },
    { icon: <FileText className="w-5 h-5" />, label: "الفواتير 💼", view: "invoices" as ActiveView, requiresPro: true },
    { icon: <PieChart className="w-5 h-5" />, label: "تحليل الإنتاجية", view: "analytics" as ActiveView, requiresEnterprise: true },
    { icon: <Settings className="w-5 h-5" />, label: "الإعدادات", view: "settings" as ActiveView },
  ];

  const adminNavItems = [
    { icon: <Shield className="w-5 h-5" />, label: "لوحة التحكم", view: "admin_panel" as ActiveView },
  ];

  const isAdmin = isMounted && typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const handleNav = (view: ActiveView) => {
    onViewChange(view);
    setDrawerOpen(false);
  };

  return (
    <>
      {/* Top Navbar for Mobile */}
      <div className="md:hidden fixed top-0 right-0 left-0 h-14 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700/50 flex items-center justify-between px-4 z-50 transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-lg">
            <CheckSquare className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-800 dark:text-white">مَدار</span>
        </div>
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-gray-400"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Drawer Overlay */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/40 z-50 transition-opacity"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Drawer */}
      <div
        className={`md:hidden fixed top-0 right-0 h-full w-72 bg-white dark:bg-slate-900 border-l border-gray-200 dark:border-slate-700/50 z-50 flex flex-col transition-transform duration-300 ${
          drawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-slate-700/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl">
              <CheckSquare className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-lg font-bold text-gray-800 dark:text-white">مَدار</h1>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-500 dark:text-gray-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Nav */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isInvoiceLocked =
              isMounted &&
              (item as { requiresPro?: boolean }).requiresPro &&
              !canUse("invoice");
            const isAnalyticsLocked =
              isMounted &&
              (item as { requiresEnterprise?: boolean }).requiresEnterprise &&
              !canUse("productivity_reports");
            const isLocked = Boolean(isInvoiceLocked || isAnalyticsLocked);

            return (
            <button
              key={item.view}
              onClick={() => {
                if (isInvoiceLocked) {
                  openUpgrade("invoice");
                  setDrawerOpen(false);
                  return;
                }
                if (isAnalyticsLocked) {
                  openUpgrade("productivity_reports");
                  setDrawerOpen(false);
                  return;
                }
                handleNav(item.view);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                activeView === item.view
                  ? "bg-gradient-to-l from-teal-600/20 to-emerald-600/10 text-teal-600 dark:text-teal-400 border border-teal-500/20"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-800 dark:hover:text-gray-200"
              } ${isLocked ? "opacity-90" : ""}`}
            >
              <span className={activeView === item.view ? "text-teal-500 dark:text-teal-400" : "text-gray-400 dark:text-gray-500"}>
                {item.icon}
              </span>
              <span className="flex-1 text-right">{item.label}</span>
              {isLocked && (
                <span className="flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Lock className="w-2.5 h-2.5" />
                  {(item as { requiresPro?: boolean }).requiresPro ? "Pro" : "Ent"}
                </span>
              )}
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  activeView === item.view
                    ? "bg-teal-500/20 text-teal-600 dark:text-teal-300"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-gray-400"
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
            );
          })}

          {isAdmin && (
            <>
              <div className="border-t border-gray-200 dark:border-slate-700/50 my-2" />
              {adminNavItems.map((item) => (
                <button
                  key={item.view}
                  onClick={() => handleNav(item.view)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    activeView === item.view
                      ? "bg-gradient-to-l from-purple-600/20 to-indigo-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                      : "text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10"
                  }`}
                >
                  <span className={activeView === item.view ? "text-purple-500 dark:text-purple-400" : "text-purple-400 dark:text-purple-500"}>
                    {item.icon}
                  </span>
                  <span className="flex-1 text-right">{item.label}</span>
                </button>
              ))}
            </>
          )}
        </nav>

        {/* Drawer User Profile */}
        <div className="p-4 border-t border-gray-200 dark:border-slate-700/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg shrink-0" suppressHydrationWarning>
              {isMounted ? (userName.trim() ? userName.trim()[0] : "N") : "N"}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 dark:text-white truncate" suppressHydrationWarning>
                {isMounted ? (userName.trim() || "مستخدم") : "مستخدم"}
              </p>
              {isMounted && username && (
                <p className="text-[11px] text-teal-500 dark:text-teal-400 truncate" dir="ltr" suppressHydrationWarning>
                  @{username}
                </p>
              )}
              <p className="text-xs text-gray-500 dark:text-gray-400" suppressHydrationWarning>
                الهدف: {isMounted ? dailyTarget : 5} مهام/يوم
              </p>
            </div>
          </div>
          {isMounted && tier !== "free" && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
              <Crown className="w-3 h-3 text-emerald-500" />
              <span className="text-[10px] font-bold">{getSubscriptionBadge().label}</span>
              <span className="w-1 h-1 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-medium">{getSubscriptionBadge().status}</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
