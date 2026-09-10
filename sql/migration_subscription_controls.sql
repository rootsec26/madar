-- ============================================
-- Migration: Dynamic Subscription Controls
-- Adds: system_config table (pricing + feature rules)
--       + lifetime_access column on team_members
-- ============================================

-- ============================================
-- Global System Config (pricing & feature rules)
--   key    : SYSTEM_CONFIG_KEY ("subscription_config")
--   config : JSONB document {
--              proMonthly, proYearly, enterpriseMonthly, enterpriseYearly,
--              freeAiLimit, currency,
--              featureAccess: { feature -> "free"|"pro"|"enterprise"|"disabled" }
--            }
-- ============================================

CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Public read so every client can fetch the latest prices/rules,
-- writes go through the admin/service-role client (bypasses RLS).
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read system config" ON system_config;
CREATE POLICY "Public read system config"
    ON system_config
    FOR SELECT
    USING (true);

-- Seed the default configuration (matches src/lib/premium.ts defaults)
INSERT INTO system_config (key, config, updated_at)
VALUES (
    'subscription_config',
    '{
        "proMonthly": 9.99,
        "proYearly": 99.99,
        "enterpriseMonthly": 24.99,
        "enterpriseYearly": 249.99,
        "freeAiLimit": 5,
        "currency": "$",
        "featureAccess": {
            "voice_to_task": "pro",
            "unlimited_ai": "pro",
            "burnout_prediction": "pro",
            "invoice": "pro",
            "team_management": "enterprise"
        }
    }'::jsonb,
    NOW()
)
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- User Profile Subscription Columns
-- ============================================

-- Per-user subscription tier (idempotent with invoicing migration)
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS subscription_tier TEXT NOT NULL DEFAULT 'free'
    CHECK (subscription_tier IN ('free', 'pro', 'enterprise'));

-- Lifetime Rootsec Premium access (admin-granted, never expires)
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS lifetime_access BOOLEAN NOT NULL DEFAULT FALSE;

-- Paid-subscription expiry (NULL = lifetime / no expiry)
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ;

-- AI calls used by a free-tier user (limited daily)
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS ai_calls_used INTEGER NOT NULL DEFAULT 0;