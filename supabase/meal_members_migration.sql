-- ==============================================================================
-- FULL MEAL MANAGEMENT SYSTEM SYNC MIGRATION (SUPABASE)
-- Covers: meal_members, meal_month_rosters, meal_month_settings,
--         meal_overrides, bazar_entries, meal_payments
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ==============================================================================

-- 1. Meal Members Directory (Independent of ashram service cycle roster)
CREATE TABLE IF NOT EXISTS public.meal_members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    cycle_order INTEGER DEFAULT 0,
    opening_balance NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    join_date TEXT NOT NULL DEFAULT '2026-01-01',
    leave_date TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Monthly Active Meal Member Rosters (Ordered list of member IDs per month YYYY-MM)
CREATE TABLE IF NOT EXISTS public.meal_month_rosters (
    month_key TEXT PRIMARY KEY,
    member_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Monthly Ledger Settings & Inline Overrides (Manager, Lock, Last Bal / Deposit / Meal Overrides)
CREATE TABLE IF NOT EXISTS public.meal_month_settings (
    month_key TEXT PRIMARY KEY,
    manager_name TEXT,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    meal_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    prev_balance_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    deposit_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Daily Meal Attendance & Guest Overrides
CREATE TABLE IF NOT EXISTS public.meal_overrides (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL,
    date_str DATE NOT NULL,
    breakfast BOOLEAN NOT NULL DEFAULT true,
    lunch BOOLEAN NOT NULL DEFAULT true,
    dinner BOOLEAN NOT NULL DEFAULT true,
    is_guest BOOLEAN NOT NULL DEFAULT false,
    guest_count INTEGER NOT NULL DEFAULT 0,
    is_ekadashi_fasting BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(member_id, date_str)
);

-- 5. Daily & Monthly Bazar Expenses
CREATE TABLE IF NOT EXISTS public.bazar_entries (
    id TEXT PRIMARY KEY,
    date_str DATE NOT NULL,
    month_str TEXT NOT NULL,
    buyer_name TEXT NOT NULL,
    buyer_member_id TEXT,
    category TEXT NOT NULL CHECK (category IN ('VEGETABLES', 'GRAINS_DAL', 'DAIRY_GHEE', 'SPICES_OIL', 'GAS_FUEL', 'CLEANING', 'FEAST_SPECIAL', 'OTHER')),
    items_detail TEXT NOT NULL,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    receipt_image_url TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Devotee Meal Deposits & Payments
CREATE TABLE IF NOT EXISTS public.meal_payments (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    date_str DATE NOT NULL,
    month_str TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'BKASH', 'NAGAD', 'BANK', 'OTHER')),
    trx_id TEXT,
    note TEXT,
    received_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Drop legacy foreign keys to public.members(id) if created from an older schema.sql,
-- so custom monthly meal members can have daily toggles, bazar logs, and payments.
ALTER TABLE public.meal_overrides DROP CONSTRAINT IF EXISTS meal_overrides_member_id_fkey;
ALTER TABLE public.meal_payments DROP CONSTRAINT IF EXISTS meal_payments_member_id_fkey;
ALTER TABLE public.bazar_entries DROP CONSTRAINT IF EXISTS bazar_entries_buyer_member_id_fkey;

-- Row Level Security
ALTER TABLE public.meal_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_month_rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_month_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bazar_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read for meal_members" ON public.meal_members;
CREATE POLICY "Public read for meal_members" ON public.meal_members FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage meal_members" ON public.meal_members;
CREATE POLICY "Manage meal_members" ON public.meal_members FOR ALL USING (true);

DROP POLICY IF EXISTS "Public read for meal_month_rosters" ON public.meal_month_rosters;
CREATE POLICY "Public read for meal_month_rosters" ON public.meal_month_rosters FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage meal_month_rosters" ON public.meal_month_rosters;
CREATE POLICY "Manage meal_month_rosters" ON public.meal_month_rosters FOR ALL USING (true);

DROP POLICY IF EXISTS "Public read for meal_month_settings" ON public.meal_month_settings;
CREATE POLICY "Public read for meal_month_settings" ON public.meal_month_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage meal_month_settings" ON public.meal_month_settings;
CREATE POLICY "Manage meal_month_settings" ON public.meal_month_settings FOR ALL USING (true);

DROP POLICY IF EXISTS "Public read for meal overrides" ON public.meal_overrides;
CREATE POLICY "Public read for meal overrides" ON public.meal_overrides FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage meal overrides" ON public.meal_overrides;
CREATE POLICY "Manage meal overrides" ON public.meal_overrides FOR ALL USING (true);

DROP POLICY IF EXISTS "Public read for bazar entries" ON public.bazar_entries;
CREATE POLICY "Public read for bazar entries" ON public.bazar_entries FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage bazar entries" ON public.bazar_entries;
CREATE POLICY "Manage bazar entries" ON public.bazar_entries FOR ALL USING (true);

DROP POLICY IF EXISTS "Public read for meal payments" ON public.meal_payments;
CREATE POLICY "Public read for meal payments" ON public.meal_payments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Manage meal payments" ON public.meal_payments;
CREATE POLICY "Manage meal payments" ON public.meal_payments FOR ALL USING (true);

-- Realtime Replication
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_members;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_month_rosters;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_month_settings;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_overrides;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.bazar_entries;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_payments;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
END $$;

-- Initial 12 Meal Members Seed (safe: will not overwrite existing customized rows)
INSERT INTO public.meal_members (id, name, phone, cycle_order, opening_balance, status, join_date) VALUES
('member_0', 'UTPOL P.', '+880 1790-839891', 1, 0, 'ACTIVE', '2026-01-01'),
('member_1', 'CHAITANYA P.', '+880 1331-982443', 2, 0, 'ACTIVE', '2026-01-01'),
('member_2', 'GIAN P.', '+8801571328549', 3, 0, 'ACTIVE', '2026-01-01'),
('member_3', 'PRANTO P.', '+880 1609-302008', 4, 0, 'ACTIVE', '2026-01-01'),
('member_4', 'SANGA P.', '+880 1722-711849', 5, 0, 'ACTIVE', '2026-01-01'),
('member_5', 'DIPEN P.', '01571422381', 6, 0, 'ACTIVE', '2026-01-01'),
('member_6', 'ANKON P.', '01933503979', 7, 0, 'ACTIVE', '2026-01-01'),
('member_7', 'ANTOR P.', '+880 1704-370139', 8, 0, 'ACTIVE', '2026-01-01'),
('member_8', 'ROTON P.', '+880 1750-504601', 9, 0, 'ACTIVE', '2026-01-01'),
('member_9', 'JOY S. P.', '+880 1734-550288', 10, 0, 'ACTIVE', '2026-01-01'),
('member_10', 'JOYKANT P.', '+880 1754-034183', 11, 0, 'ACTIVE', '2026-01-01'),
('member_11', 'BAPPI C. P.', NULL, 12, 0, 'ACTIVE', '2026-01-01')
ON CONFLICT (id) DO NOTHING;
