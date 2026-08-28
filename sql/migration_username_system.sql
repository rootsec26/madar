-- ============================================
-- Migration: Unique Username System
-- Adds: username column, removes mock users
-- ============================================

-- 1. Add unique username column to team_members
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS username TEXT;

-- 2. Create unique index (partial: only non-null usernames)
CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_username
    ON team_members(username)
    WHERE username IS NOT NULL;

-- 3. Remove all mock/demo team members
DELETE FROM team_members WHERE name IN ('أحمد', 'سارة', 'محمد', 'نورة', 'خالد');
