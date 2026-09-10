-- ============================================
-- Migration: Freelance Invoicing & Subscription Tiers
-- Adds: hourly_rate, total_seconds_worked, client_name on todos
--       + subscription profile columns for tier gating
-- ============================================

-- ============================================
-- Time-Tracking & Invoicing Columns (todos)
-- ============================================

-- Hourly rate in USD ($/hr), defaults to 0 (not billable)
ALTER TABLE todos ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC DEFAULT 0;

-- Total tracked work time in seconds (accumulated via Pomodoro / Timer sessions)
ALTER TABLE todos ADD COLUMN IF NOT EXISTS total_seconds_worked BIGINT DEFAULT 0;

-- Optional client name used to group billable tasks into invoices
ALTER TABLE todos ADD COLUMN IF NOT EXISTS client_name TEXT;

-- Index for fast invoice filtering by client
CREATE INDEX IF NOT EXISTS idx_todos_client_name ON todos(client_name);

-- ============================================
-- User Profile Subscription Columns
-- ============================================

-- Track subscription tier per auth user
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS subscription_tier TEXT NOT NULL DEFAULT 'free'
    CHECK (subscription_tier IN ('free', 'pro', 'enterprise'));

-- Number of AI calls used by a free-tier user (limited daily)
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS ai_calls_used INTEGER NOT NULL DEFAULT 0;

-- ============================================
-- Pricing Constants (documented for reference)
--   free     : base features + limited AI calls
--   pro      : unlimited AI split, voice-to-task, burnout prediction,
--              calendar sync, PDF invoicing
--   enterprise: seat-based team management + aggregate productivity reports
-- ============================================

-- Safe-rollback if this migration is re-run
-- DROP INDEX IF EXISTS idx_todos_client_name;