-- ============================================
-- Admin Panel & Teams System Migration
-- ============================================

-- ============================================
-- Teams Table
-- ============================================

CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES team_members(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- Team Memberships Table (with pending/accepted states)
-- ============================================

CREATE TABLE IF NOT EXISTS team_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    UNIQUE(team_id, member_id)
);

-- ============================================
-- Improve UNIQUE constraint on username
-- ============================================

-- Drop existing partial index if it exists
DROP INDEX IF EXISTS idx_team_members_username;

-- Add proper UNIQUE constraint with clear error message
ALTER TABLE team_members ADD CONSTRAINT uq_team_members_username UNIQUE (username);

-- ============================================
-- RLS Policies for Teams
-- ============================================

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teams full access" ON teams FOR ALL USING (true) WITH CHECK (true);

-- ============================================
-- RLS Policies for Team Memberships
-- ============================================

ALTER TABLE team_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team memberships full access" ON team_memberships FOR ALL USING (true) WITH CHECK (true);

-- ============================================
-- Indexes for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_teams_owner_id ON teams(owner_id);
CREATE INDEX IF NOT EXISTS idx_team_memberships_team_id ON team_memberships(team_id);
CREATE INDEX IF NOT EXISTS idx_team_memberships_member_id ON team_memberships(member_id);
CREATE INDEX IF NOT EXISTS idx_team_memberships_status ON team_memberships(status);

-- ============================================
-- Enable Realtime for new tables
-- ============================================

ALTER PUBLICATION supabase_realtime ADD TABLE teams;
ALTER PUBLICATION supabase_realtime ADD TABLE team_memberships;
