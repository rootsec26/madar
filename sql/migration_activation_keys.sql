-- ============================================
-- Migration: WhatsApp Payment & Activation Keys
-- Adds: activation_keys table
-- ============================================

CREATE TABLE IF NOT EXISTS public.activation_keys (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    tier TEXT NOT NULL DEFAULT 'pro' CHECK (tier IN ('pro', 'enterprise')),
    duration_days INTEGER,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMP WITH TIME ZONE,
    used_by TEXT,
    -- Backwards-compatible alias preserved for the existing admin UI.
    redeemed_by TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Idempotent column additions for databases created before this migration.
ALTER TABLE public.activation_keys ADD COLUMN IF NOT EXISTS used_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.activation_keys ADD COLUMN IF NOT EXISTS used_by TEXT;

-- Backfill used_by from redeemed_by for rows created before this migration.
UPDATE public.activation_keys SET used_by = redeemed_by WHERE used_by IS NULL AND redeemed_by IS NOT NULL;

-- RLS: No SELECT/INSERT/UPDATE/DELETE policies for the anon or authenticated
-- roles. This guarantees plain clients can NEVER view or mutate unredeemed
-- keys. All key verification + one-time redemption goes through the
-- server-side RPC / service-role routes only (which bypass RLS).
ALTER TABLE public.activation_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activation_keys FORCE ROW LEVEL SECURITY;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_activation_keys_code ON public.activation_keys(code);
CREATE INDEX IF NOT EXISTS idx_activation_keys_used ON public.activation_keys(is_used);
CREATE INDEX IF NOT EXISTS idx_activation_keys_tier ON public.activation_keys(tier);