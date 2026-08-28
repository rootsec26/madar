-- ============================================
-- Migration: Team Workspace & Realtime
-- Adds: team_members, task_comments, assignees, realtime
-- ============================================

-- 1. Create team_members table
CREATE TABLE IF NOT EXISTS team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    avatar_url TEXT,
    color TEXT NOT NULL DEFAULT '#6366f1',
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'viewer')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add assignees column to todos (JSONB array of team member IDs)
ALTER TABLE todos ADD COLUMN IF NOT EXISTS assignees JSONB DEFAULT '[]'::jsonb;

-- 3. Create task_comments table
CREATE TABLE IF NOT EXISTS task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
    author_id UUID REFERENCES team_members(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    author_color TEXT NOT NULL DEFAULT '#6366f1',
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Enable RLS on team_members
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

-- Team members: allow all operations (dev mode)
CREATE POLICY "Team members full access"
    ON team_members
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- 5. Enable RLS on task_comments
ALTER TABLE task_comments ENABLE ROW LEVEL SECURITY;

-- Task comments: allow all operations (dev mode)
CREATE POLICY "Task comments full access"
    ON task_comments
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- 6. Performance indexes
CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_created_at ON task_comments(created_at);
CREATE INDEX IF NOT EXISTS idx_todos_assignees ON todos USING gin(assignees);

-- 7. Enable Realtime on both tables
ALTER PUBLICATION supabase_realtime ADD TABLE todos;
ALTER PUBLICATION supabase_realtime ADD TABLE task_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE team_members;

-- 8. (Removed) Mock team members - users now create their own accounts
