"use client";

import { Todo, SubTask, Attachment } from "@/types/todo";
import { TeamMember } from "@/types/team";
import { TodoItem } from "./TodoItem";
import { ClipboardList, Loader2 } from "lucide-react";

interface TodoListProps {
  todos: Todo[];
  isLoading: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Todo>) => void;
  onUpdateSubTasks: (id: string, subTasks: SubTask[]) => Promise<void>;
  onUpdateAttachments: (id: string, attachments: Attachment[]) => Promise<void>;
  onUpdateAssignees: (id: string, assignees: string[]) => Promise<void>;
  onFocusComplete: (todoId: string, minutes: number) => Promise<void>;
  teamMembers: TeamMember[];
  currentMember: TeamMember | null;
  onSetCurrentMember: (member: TeamMember) => void;
  onSearchMembers?: (query: string) => Promise<TeamMember[]>;
}

export const TodoList = ({
  todos,
  isLoading,
  onToggle,
  onDelete,
  onUpdate,
  onUpdateSubTasks,
  onUpdateAttachments,
  onUpdateAssignees,
  onFocusComplete,
  teamMembers,
  currentMember,
  onSetCurrentMember,
  onSearchMembers,
}: TodoListProps) => {
  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-12 border border-gray-200 dark:border-slate-700/50 text-center transition-colors">
        <Loader2 className="w-12 h-12 mx-auto text-teal-500 animate-spin mb-4" />
        <p className="text-gray-500 dark:text-gray-400 transition-colors">
          جارٍ تحميل المهام...
        </p>
      </div>
    );
  }

  if (todos.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-12 border border-gray-200 dark:border-slate-700/50 text-center transition-colors">
        <ClipboardList className="w-16 h-16 mx-auto text-gray-300 dark:text-slate-600 mb-4" />
        <h3 className="text-lg font-semibold text-gray-500 dark:text-gray-400 mb-2 transition-colors">
          لا توجد مهام حالياً
        </h3>
        <p className="text-sm text-gray-400 dark:text-gray-500 transition-colors">
          ابدأ بإضافة مهمة جديدة من النموذج أعلاه
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          onUpdate={onUpdate}
          onUpdateSubTasks={onUpdateSubTasks}
          onUpdateAttachments={onUpdateAttachments}
          onUpdateAssignees={onUpdateAssignees}
          onFocusComplete={onFocusComplete}
          teamMembers={teamMembers}
          currentMember={currentMember}
          onSetCurrentMember={onSetCurrentMember}
          onSearchMembers={onSearchMembers}
        />
      ))}
    </div>
  );
};
