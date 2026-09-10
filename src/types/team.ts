export interface TeamMember {
  id: string;
  name: string;
  username: string | null;
  avatar_url: string | null;
  color: string;
  role: "admin" | "member" | "viewer";
  created_at: string;
  subscription_tier?: "free" | "pro" | "enterprise";
  lifetime_access?: boolean;
  subscription_expires_at?: string | null;
  ai_calls_used?: number;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string | null;
  author_name: string;
  author_color: string;
  content: string;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  owner_id: string | null;
  created_at: string;
}

export interface TeamMembership {
  id: string;
  team_id: string;
  member_id: string;
  status: "pending" | "accepted" | "rejected";
  invited_at: string;
  responded_at: string | null;
}
