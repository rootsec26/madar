"use client";

import { useState, useCallback, useEffect } from "react";
import { useTodos } from "@/hooks/useTodos";
import { useGamification } from "@/hooks/useGamification";
import { useSettings } from "@/hooks/useSettings";
import { useTeamMembers } from "@/hooks/useTeam";
import { TeamMember } from "@/types/team";
import { TodoForm } from "@/components/TodoForm";
import { TodoList } from "@/components/TodoList";
import { FilterBar } from "@/components/FilterBar";
import { ProgressBar } from "@/components/ProgressBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Sidebar, MobileNavbar, type ActiveView } from "@/components/Sidebar";
import { InspirationCard } from "@/components/InspirationCard";
import { XPNotification } from "@/components/XPNotification";
import { CalendarView } from "@/components/CalendarView";
import { StatsView } from "@/components/StatsView";
import { SettingsView } from "@/components/SettingsView";
import { EisenhowerMatrix } from "@/components/EisenhowerMatrix";
import { AIScheduler } from "@/components/AIScheduler";
import { DailyDigest } from "@/components/DailyDigest";
import { UsernameBanner } from "@/components/UsernameBanner";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { AdminPanel } from "@/components/AdminPanel";
import { BroadcastBanner } from "@/components/BroadcastBanner";
import { InvoiceGenerator } from "@/components/InvoiceGenerator";
import { RequireUpgradeCard } from "@/components/RequireUpgradeCard";
import { SubscriptionModal } from "@/components/SubscriptionModal";
import { ActivateSubscriptionModal } from "@/components/ActivateSubscriptionModal";
import { useSubscription, setUserSubscription } from "@/lib/subscriptionStore";
import {
  canUseDynamic,
  loadSystemConfig,
  useSystemConfig,
} from "@/lib/systemConfigStore";

export default function Home() {
  const [activeView, setActiveView] = useState<ActiveView>("home");
  const [currentMember, setCurrentMember] = useState<TeamMember | null>(null);

  const { tier } = useSubscription();
  useSystemConfig();

  useEffect(() => {
    loadSystemConfig();
  }, []);

  const canUseAnalytics = canUseDynamic(tier, "productivity_reports");
  const canUseInvoices = canUseDynamic(tier, "invoice");

  const {
    totalXP,
    dailyStreak,
    level,
    levelProgressPercent,
    pendingXP,
    addXP,
    clearPendingXP,
  } = useGamification();

  const { settings, updateSettings, resetSettings } = useSettings();

  const { members, searchMembers, findMemberByUsername, updateMember, deleteMember, changeRole } = useTeamMembers();

  const {
    todos,
    allTodos,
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
    stats,
    isLoading,
  } = useTodos(addXP);

  useEffect(() => {
    if (settings.username && members.length > 0 && !currentMember) {
      const found = members.find(
        (m) =>
          m.username &&
          m.username.toLowerCase() === settings.username.toLowerCase()
      );
      if (found) {
        setCurrentMember(found);
      }
    }
  }, [settings.username, members, currentMember]);

  useEffect(() => {
    if (settings.username && !currentMember) {
      findMemberByUsername(settings.username).then((member) => {
        if (member) setCurrentMember(member);
      });
    }
  }, [settings.username, currentMember, findMemberByUsername]);

  // Sync the subscription store with the server-validated team_members record.
  // The DB row is the SOURCE OF TRUTH: this overwrites any localStorage-cached
  // tier/lifetime flag so hand-editing `todo_subscription_tier` /
  // `todo_lifetime_access` can never grant Pro/Enterprise without a matching
  // record in the database.
  useEffect(() => {
    if (!currentMember) return;
    const tier = currentMember.subscription_tier;
    setUserSubscription(
      tier === "pro" || tier === "enterprise" ? tier : "free",
      Boolean(currentMember.lifetime_access),
      currentMember.subscription_expires_at ?? null
    );
  }, [currentMember]);

  const highPriorityCount = allTodos.filter(
    (t) => t.priority === "high" && !t.is_completed
  ).length;

  const handleResetAllData = useCallback(async () => {
    const ids = allTodos.map((t) => t.id);
    for (const id of ids) {
      try {
        await deleteTodo(id);
      } catch (e) {
        console.error("Failed to delete todo:", id, e);
      }
    }
    resetSettings();
    localStorage.removeItem("todo_user_settings");
    window.location.reload();
  }, [allTodos, deleteTodo, resetSettings]);

  const viewTitle: Record<ActiveView, string> = {
    home: "لوحة التحكم",
    calendar: "التقويم",
    stats: "الإحصائيات",
    settings: "الإعدادات",
    all: "جميع المهام",
    completed: "المهام المكتملة",
    important: "المهام المهمة",
    matrix: "مصفوفة الأولويات",
    analytics: "تحليل الإنتاجية",
    admin_panel: "لوحة تحكم الأدمن",
    invoices: "الفواتير",
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex transition-colors duration-300 w-full max-w-full overflow-x-hidden">
      {/* Sidebar */}
      <Sidebar
        filters={filters}
        onFiltersChange={setFilters}
        stats={stats}
        highPriorityCount={highPriorityCount}
        activeView={activeView}
        onViewChange={setActiveView}
        userName={settings.displayName}
        dailyTarget={settings.dailyTarget}
        username={settings.username}
      />

      {/* Mobile Navbar */}
      <MobileNavbar
        activeView={activeView}
        onViewChange={setActiveView}
        userName={settings.displayName}
        stats={stats}
        highPriorityCount={highPriorityCount}
        username={settings.username}
        dailyTarget={settings.dailyTarget}
      />

      {/* Main Content */}
      <main className="flex-1 md:mr-72 p-4 md:p-8 transition-colors duration-300 mt-14 md:mt-0 w-full max-w-full box-border overflow-x-hidden">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white transition-colors">
              {viewTitle[activeView]}
            </h1>
            <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-0.5 transition-colors">
              نظّم يومك بذكاء
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <DailyDigest
              todos={allTodos}
              stats={stats}
              streak={dailyStreak}
              totalXP={totalXP}
              level={level}
            />
            <AIScheduler todos={allTodos} onUpdate={updateTodo} />
            <ThemeToggle />
          </div>
        </div>

        {/* Broadcast Banner */}
        <BroadcastBanner />

        {/* Username Banner */}
        {activeView === "home" && (
          <UsernameBanner settings={settings} onUpdateSettings={updateSettings} />
        )}

        {/* View Container with transition */}
        <div className="animate-fadeIn" key={activeView}>
          {/* Home View */}
          {activeView === "home" && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <ProgressBar
                  progress={stats.progress}
                  total={stats.total}
                  completed={stats.completed}
                />
                <InspirationCard />
              </div>

              <div className="mb-6">
                <TodoForm onAdd={addTodo} />
              </div>

              <div className="mb-4">
                <FilterBar
                  filters={filters}
                  onFiltersChange={setFilters}
                  taskCount={todos.length}
                />
              </div>

              <TodoList
                todos={todos}
                isLoading={isLoading}
                onToggle={toggleComplete}
                onDelete={deleteTodo}
                onUpdate={updateTodo}
                onUpdateSubTasks={updateSubTasks}
                onUpdateAttachments={updateAttachments}
                onUpdateAssignees={updateAssignees}
                onFocusComplete={focusComplete}
                teamMembers={members}
                currentMember={currentMember}
                onSetCurrentMember={setCurrentMember}
                onSearchMembers={searchMembers}
              />
            </>
          )}

          {/* All Tasks View */}
          {activeView === "all" && (
            <>
              <div className="mb-6">
                <ProgressBar
                  progress={stats.progress}
                  total={stats.total}
                  completed={stats.completed}
                />
              </div>
              <div className="mb-4">
                <FilterBar
                  filters={filters}
                  onFiltersChange={setFilters}
                  taskCount={todos.length}
                />
              </div>
              <TodoList
                todos={todos}
                isLoading={isLoading}
                onToggle={toggleComplete}
                onDelete={deleteTodo}
                onUpdate={updateTodo}
                onUpdateSubTasks={updateSubTasks}
                onUpdateAttachments={updateAttachments}
                onUpdateAssignees={updateAssignees}
                onFocusComplete={focusComplete}
                teamMembers={members}
                currentMember={currentMember}
                onSetCurrentMember={setCurrentMember}
                onSearchMembers={searchMembers}
              />
            </>
          )}

          {/* Completed View */}
          {activeView === "completed" && (
            <>
              <div className="mb-4">
                <FilterBar
                  filters={filters}
                  onFiltersChange={setFilters}
                  taskCount={todos.length}
                />
              </div>
              <TodoList
                todos={todos}
                isLoading={isLoading}
                onToggle={toggleComplete}
                onDelete={deleteTodo}
                onUpdate={updateTodo}
                onUpdateSubTasks={updateSubTasks}
                onUpdateAttachments={updateAttachments}
                onUpdateAssignees={updateAssignees}
                onFocusComplete={focusComplete}
                teamMembers={members}
                currentMember={currentMember}
                onSetCurrentMember={setCurrentMember}
                onSearchMembers={searchMembers}
              />
            </>
          )}

          {/* Important View */}
          {activeView === "important" && (
            <>
              <div className="mb-4">
                <FilterBar
                  filters={filters}
                  onFiltersChange={setFilters}
                  taskCount={todos.length}
                />
              </div>
              <TodoList
                todos={todos}
                isLoading={isLoading}
                onToggle={toggleComplete}
                onDelete={deleteTodo}
                onUpdate={updateTodo}
                onUpdateSubTasks={updateSubTasks}
                onUpdateAttachments={updateAttachments}
                onUpdateAssignees={updateAssignees}
                onFocusComplete={focusComplete}
                teamMembers={members}
                currentMember={currentMember}
                onSetCurrentMember={setCurrentMember}
                onSearchMembers={searchMembers}
              />
            </>
          )}

          {/* Eisenhower Matrix View */}
          {activeView === "matrix" && (
            <EisenhowerMatrix
              todos={allTodos}
              onUpdate={updateTodo}
              onDelete={deleteTodo}
              onToggle={toggleComplete}
            />
          )}

          {/* Calendar View */}
          {activeView === "calendar" && <CalendarView todos={allTodos} />}

          {/* Statistics View */}
          {activeView === "stats" && (
            <StatsView stats={stats} todos={allTodos} />
          )}

          {/* Analytics Dashboard View */}
          {activeView === "analytics" &&
            (canUseAnalytics ? (
              <AnalyticsDashboard
                stats={stats}
                todos={allTodos}
                members={members}
              />
            ) : (
              <RequireUpgradeCard
                feature="productivity_reports"
                requiredTier="enterprise"
              />
            ))}

          {/* Invoices View */}
          {activeView === "invoices" &&
            (canUseInvoices ? (
              <InvoiceGenerator todos={allTodos} settings={settings} />
            ) : (
              <RequireUpgradeCard feature="invoice" requiredTier="pro" />
            ))}

          {/* Settings View */}
          {activeView === "settings" && (
            <SettingsView
              settings={settings}
              onUpdateSettings={updateSettings}
              onResetSettings={resetSettings}
              allTodos={allTodos}
              onResetAllData={handleResetAllData}
            />
          )}

          {/* Admin Panel View */}
          {activeView === "admin_panel" && (
            <AdminPanel
              members={members}
              allTodos={allTodos}
              onAddTodo={addTodo}
              onUpdateTodo={updateTodo}
              onDeleteTodo={deleteTodo}
              onUpdateMember={updateMember}
              onDeleteMember={deleteMember}
              onChangeRole={changeRole}
            />
          )}
        </div>
      </main>

      {/* XP Notification */}
      <XPNotification breakdown={pendingXP} onDismiss={clearPendingXP} />

      {/* Subscription (Upgrade) Modal */}
      <SubscriptionModal />

      {/* WhatsApp Payment / Activation Modal */}
      <ActivateSubscriptionModal />
    </div>
  );
}
