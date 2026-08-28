-- ============================================
-- System Announcements (Broadcast) Migration
-- ============================================

-- Create system_announcements table
CREATE TABLE IF NOT EXISTS public.system_announcements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    message TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.system_announcements ENABLE ROW LEVEL SECURITY;

-- Create policy (dev mode - full access)
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE policyname = 'System announcements full access' AND tablename = 'system_announcements'
    ) THEN
        CREATE POLICY "System announcements full access" ON public.system_announcements
            FOR ALL USING (true) WITH CHECK (true);
    END IF;
END $$;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_system_announcements_active ON public.system_announcements(is_active);
CREATE INDEX IF NOT EXISTS idx_system_announcements_created_at ON public.system_announcements(created_at DESC);

-- Enable Realtime
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'system_announcements'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.system_announcements;
    END IF;
END $$;
