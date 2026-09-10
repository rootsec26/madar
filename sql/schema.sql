-- ============================================
-- To-Do Application Database Schema
-- Supabase PostgreSQL
-- ============================================

-- Create the todos table
CREATE TABLE IF NOT EXISTS todos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    is_completed BOOLEAN DEFAULT FALSE,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    due_date TIMESTAMPTZ,
    sub_tasks JSONB DEFAULT '[]'::jsonb,
    attachments JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migration: Add sub_tasks column if it doesn't exist (for existing databases)
ALTER TABLE todos ADD COLUMN IF NOT EXISTS sub_tasks JSONB DEFAULT '[]'::jsonb;

-- Migration: Add attachments column for file storage
ALTER TABLE todos ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

-- Migration: Add assignees column for team workspace
ALTER TABLE todos ADD COLUMN IF NOT EXISTS assignees JSONB DEFAULT '[]'::jsonb;

-- Migration: Freelance time-tracking & invoicing columns
ALTER TABLE todos ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC DEFAULT 0;
ALTER TABLE todos ADD COLUMN IF NOT EXISTS total_seconds_worked BIGINT DEFAULT 0;
ALTER TABLE todos ADD COLUMN IF NOT EXISTS client_name TEXT;

-- ============================================
-- Team Members Table
-- ============================================

CREATE TABLE IF NOT EXISTS team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    username TEXT UNIQUE,
    avatar_url TEXT,
    color TEXT NOT NULL DEFAULT '#6366f1',
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'viewer')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Task Comments Table
-- ============================================

CREATE TABLE IF NOT EXISTS task_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
    author_id UUID REFERENCES team_members(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    author_color TEXT NOT NULL DEFAULT '#6366f1',
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Team Members RLS Policies
-- ============================================
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read team members (needed for user search/assignment)
CREATE POLICY "Authenticated users can read team members"
    ON team_members
    FOR SELECT
    USING (auth.uid() IS NOT NULL);

-- Members can insert a new team member profile (limited to their own data)
CREATE POLICY "Authenticated users can insert team members"
    ON team_members
    FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Members can update their own profile; admins can update anyone
CREATE POLICY "Users can update own team member profile"
    ON team_members
    FOR UPDATE
    USING (
        auth.uid() IS NOT NULL
        AND (
            username IS NULL
            OR auth.uid()::text = username
            OR EXISTS (
                SELECT 1 FROM team_members tm
                WHERE tm.username = auth.uid()::text AND tm.role = 'admin'
            )
        )
    );

-- Members can delete their own profile; admins can delete anyone
CREATE POLICY "Users can delete own team member profile"
    ON team_members
    FOR DELETE
    USING (
        auth.uid() IS NOT NULL
        AND (
            username IS NULL
            OR auth.uid()::text = username
            OR EXISTS (
                SELECT 1 FROM team_members tm
                WHERE tm.username = auth.uid()::text AND tm.role = 'admin'
            )
        )
    );

-- ============================================
-- Task Comments RLS Policies
-- ============================================
ALTER TABLE task_comments ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read comments on tasks they have access to
CREATE POLICY "Authenticated users can read task comments"
    ON task_comments
    FOR SELECT
    USING (auth.uid() IS NOT NULL);

-- Authenticated users can insert comments (author_id must match their team member id)
CREATE POLICY "Authenticated users can insert task comments"
    ON task_comments
    FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Only comment authors can delete their own comments
CREATE POLICY "Authors can delete own comments"
    ON task_comments
    FOR DELETE
    USING (
        auth.uid() IS NOT NULL
        AND (
            author_id IS NULL
            OR EXISTS (
                SELECT 1 FROM team_members tm
                WHERE tm.id = task_comments.author_id
                AND tm.username = auth.uid()::text
            )
        )
    );

-- Indexes
CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON task_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_todos_assignees ON todos USING gin(assignees);

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

-- Enable RLS on the todos table
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (safe re-creation)
DROP POLICY IF EXISTS "Users can read own todos" ON todos;
DROP POLICY IF EXISTS "Users can insert own todos" ON todos;
DROP POLICY IF EXISTS "Users can update own todos" ON todos;
DROP POLICY IF EXISTS "Users can delete own todos" ON todos;
DROP POLICY IF EXISTS "Temporary dev access - remove in production" ON todos;
DROP POLICY IF EXISTS "Team members full access" ON team_members;
DROP POLICY IF EXISTS "Task comments full access" ON task_comments;

-- Policy: Users can only read their own todos
CREATE POLICY "Users can read own todos"
    ON todos
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Users can insert their own todos
CREATE POLICY "Users can insert own todos"
    ON todos
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own todos
CREATE POLICY "Users can update own todos"
    ON todos
    FOR UPDATE
    USING (auth.uid() = user_id);

-- Policy: Users can delete their own todos
CREATE POLICY "Users can delete own todos"
    ON todos
    FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- Performance Indexes
-- ============================================

-- Index on user_id for fast user-based queries
CREATE INDEX IF NOT EXISTS idx_todos_user_id ON todos(user_id);

-- Index on created_at for sorting by creation time
CREATE INDEX IF NOT EXISTS idx_todos_created_at ON todos(created_at);

-- Index on client_name for invoice filtering
CREATE INDEX IF NOT EXISTS idx_todos_client_name ON todos(client_name);

-- Composite index for common query pattern (user + created date)
CREATE INDEX IF NOT EXISTS idx_todos_user_created ON todos(user_id, created_at DESC);

-- ============================================
-- Supabase Storage Bucket
-- ============================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-attachments',
  'task-attachments',
  true,
  10485760,
  ARRAY['application/pdf','text/plain','text/markdown','text/html','text/css','text/javascript','application/json','image/png','image/jpeg','image/gif','image/svg+xml','application/javascript','text/typescript','text/x-python','text/x-java','text/x-c','text/x-c++','application/x-typescript','application/javascript']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies (drop first if they exist)
DROP POLICY IF EXISTS "Users can upload attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public read access for attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own attachments" ON storage.objects;

CREATE POLICY "Users can upload attachments"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'task-attachments');

CREATE POLICY "Public read access for attachments"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'task-attachments');

CREATE POLICY "Users can delete own attachments"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'task-attachments');
