-- ═══════════════════════════════════════════════════════════════════
-- Migration 002 — Canonical ENUM upgrade + keyword/count columns
-- Prereq: migration 001 must have been run first.
-- Safe to re-run (all statements are idempotent).
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. New ENUM types ─────────────────────────────────────────────
-- subscription_tier  : uppercase, replaces subscription_level
-- ai_processing_status : proper ENUM, replaces ai_status text+CHECK

DO $$ BEGIN
  CREATE TYPE public.subscription_tier AS ENUM ('FREE', 'PRO', 'BUSINESS');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.ai_processing_status AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN null;
END $$;


-- ── 2. profiles.tier — migrate column type ────────────────────────
-- Was: subscription_level ('free','pro','business')  [migration 001]
-- Now: subscription_tier  ('FREE','PRO','BUSINESS')
--
-- USING UPPER() converts existing lowercase values safely.
-- Must drop DEFAULT, ALTER, re-set DEFAULT (Postgres requirement).

DO $$ BEGIN
  -- Only run if column still has the old type
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name   = 'profiles'
      AND column_name  = 'tier'
      AND udt_name     = 'subscription_level'
  ) THEN
    ALTER TABLE public.profiles ALTER COLUMN tier DROP DEFAULT;
    ALTER TABLE public.profiles
      ALTER COLUMN tier TYPE public.subscription_tier
      USING (UPPER(tier::text))::public.subscription_tier;
    ALTER TABLE public.profiles ALTER COLUMN tier SET DEFAULT 'FREE';
  END IF;
END $$;

-- If tier column doesn't exist at all (fresh DB, skipped 001)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tier public.subscription_tier NOT NULL DEFAULT 'FREE';


-- ── 3. profiles — new columns ─────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS total_sourced_count integer NOT NULL DEFAULT 0;


-- ── 4. products_ai — SEO columns (safe if 001 already added them) ─
ALTER TABLE public.products_ai
  ADD COLUMN IF NOT EXISTS seo_title       text,
  ADD COLUMN IF NOT EXISTS seo_description text;


-- ── 5. products_ai — keywords ─────────────────────────────────────
-- Separate from `tags` (editorial) — keywords is SEO-targeted.
ALTER TABLE public.products_ai
  ADD COLUMN IF NOT EXISTS keywords text[] NOT NULL DEFAULT '{}';


-- ── 6. products_ai — status ENUM ─────────────────────────────────
-- New canonical pipeline column (ENUM).
-- The old `ai_status text` column stays for backward compat
-- and is backfilled → backfilled → can be dropped in migration 003.
ALTER TABLE public.products_ai
  ADD COLUMN IF NOT EXISTS status public.ai_processing_status NOT NULL DEFAULT 'PENDING';

-- Partial index for queue workers
CREATE INDEX IF NOT EXISTS products_ai_status_queue_idx
  ON public.products_ai (status)
  WHERE status IN ('PENDING', 'PROCESSING');


-- ── 7. Backfill products_ai.status from ai_status ─────────────────
-- Only runs once: touches rows where status is still at default AND
-- ai_status has a known value from migration 001.
UPDATE public.products_ai
SET status = CASE ai_status
  WHEN 'completed'  THEN 'COMPLETED'::public.ai_processing_status
  WHEN 'processing' THEN 'PROCESSING'::public.ai_processing_status
  WHEN 'failed'     THEN 'FAILED'::public.ai_processing_status
  ELSE                   'PENDING'::public.ai_processing_status
END
WHERE status = 'PENDING'
  AND ai_status IS NOT NULL
  AND ai_status <> 'pending';   -- skip rows that are genuinely pending


-- ── Verify ────────────────────────────────────────────────────────
SELECT
  table_name,
  column_name,
  udt_name       AS type,
  column_default AS default_val
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name   IN ('profiles', 'products_ai')
  AND column_name  IN (
    'tier', 'total_sourced_count',
    'seo_title', 'seo_description', 'keywords', 'status'
  )
ORDER BY table_name, column_name;
