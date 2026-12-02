-- ==============================================================================
-- SERVICE CYCLE SYNC MIGRATION (SUPABASE)
-- Adds:
--   1. difficulty & weight columns on public.services
--   2. public.emergency_roster_configs (per-date presence, active services, manual swaps)
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ==============================================================================

-- 1. Service Difficulty & Weight columns on public.services
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS difficulty TEXT;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS weight NUMERIC(4, 2);

-- 2. Emergency Roster Per-Date Configuration Table
CREATE TABLE IF NOT EXISTS public.emergency_roster_configs (
    date_str TEXT PRIMARY KEY,
    present_member_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    active_service_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    custom_assignments JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Row Level Security
ALTER TABLE public.emergency_roster_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read for emergency_roster_configs" ON public.emergency_roster_configs;
CREATE POLICY "Public read for emergency_roster_configs" ON public.emergency_roster_configs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Manage emergency_roster_configs" ON public.emergency_roster_configs;
CREATE POLICY "Manage emergency_roster_configs" ON public.emergency_roster_configs FOR ALL USING (true);

-- 4. Realtime Replication
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.emergency_roster_configs;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
END $$;
