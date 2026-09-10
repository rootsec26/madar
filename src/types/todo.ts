export type Priority = "high" | "medium" | "low";
export type FilterType = "All" | "Active" | "Completed";

export interface SubTask {
  id: string;
  title: string;
  is_completed: boolean;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  created_at: string;
}

export interface Todo {
  id: string;
  user_id: string | null;
  title: string;
  description: string | null;
  is_completed: boolean;
  priority: Priority;
  due_date: string | null;
  sub_tasks: SubTask[] | null;
  attachments: Attachment[] | null;
  assignees: string[] | null;
  created_at: string;
  focus_minutes?: number;
  pomodoro_sessions?: number;
  hourly_rate?: number;
  total_seconds_worked?: number;
  client_name?: string | null;
}

export interface TodoFilters {
  status: FilterType;
  priority?: Priority;
  sortBy: "due_date" | "priority" | "created_at";
}

export interface TodoInput {
  title: string;
  description?: string;
  priority: Priority;
  due_date?: string;
}
