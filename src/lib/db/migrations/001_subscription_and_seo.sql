-- ═══════════════════════════════════════════════════════════════════
-- Migration 001 — Subscription tier + SEO columns
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Safe to re-run (all statements are idempotent)
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. ENUM type ──────────────────────────────────────────────────
-- CREATE TYPE is NOT idempotent — skip if already exists.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'subscription_level'
      AND typnamespace = 'public'::regnamespace
  ) THEN
    CREATE TYPE public.subscription_level AS ENUM ('free', 'pro', 'business');
  END IF;
END;
$$;


-- ── 2. profiles — subscription columns ───────────────────────────
-- NOTE: the existing `plan` column (text CHECK) stays for backward
-- compat. `tier` is the canonical source going forward.
-- Once all code migrates to `tier`, drop `plan` in migration 002.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tier
    public.subscription_level NOT NULL DEFAULT 'free',

  ADD COLUMN IF NOT EXISTS stripe_customer_id
    text,                          -- set by webhook on first checkout

  ADD COLUMN IF NOT EXISTS stripe_subscription_id
    text,                          -- active subscription ID (null = free)

  ADD COLUMN IF NOT EXISTS subscription_ends_at
    timestamptz,                   -- null = active/no expiry, set on cancel

  ADD COLUMN IF NOT EXISTS is_active
    boolean NOT NULL DEFAULT true; -- false = churned / payment failed


-- Index for Stripe webhook lookups (frequent stripe_customer_id queries)
CREATE INDEX IF NOT EXISTS profiles_stripe_customer_id_idx
  ON public.profiles (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_tier_idx
  ON public.profiles (tier);


-- ── 3. products_ai — SEO + pipeline status ────────────────────────
-- ai_status tracks the AI processing pipeline stage,
-- separate from publish_status (editorial workflow stage).
--   pending     → row created, not yet sent to AI
--   processing  → Claude API call in-flight
--   completed   → AI output written to title/description/tags
--   failed      → last AI attempt errored (see ai_error_msg)

ALTER TABLE public.products_ai
  ADD COLUMN IF NOT EXISTS seo_title
    text,                          -- Google title tag (≤ 60 chars)

  ADD COLUMN IF NOT EXISTS seo_description
    text,                          -- Meta description (≤ 160 chars)

  ADD COLUMN IF NOT EXISTS ai_status
    text NOT NULL DEFAULT 'pending'
    CHECK (ai_status IN ('pending', 'processing', 'completed', 'failed')),

  ADD COLUMN IF NOT EXISTS ai_error_msg
    text;                          -- last error message when ai_status = 'failed'


-- Index for queue workers polling pending/processing rows
CREATE INDEX IF NOT EXISTS products_ai_ai_status_idx
  ON public.products_ai (ai_status)
  WHERE ai_status IN ('pending', 'processing');


-- ── 4. Back-fill existing products_ai rows ────────────────────────
-- Rows inserted before this migration have no ai_status yet.
-- Mark them 'completed' if title is populated, else 'pending'.
UPDATE public.products_ai
SET ai_status = CASE
  WHEN title IS NOT NULL AND title <> '' THEN 'completed'
  ELSE 'pending'
END
WHERE ai_status = 'pending'   -- only touch rows at default
  AND created_at < now();     -- safety: only pre-existing rows


-- ── Verify ────────────────────────────────────────────────────────
-- Quick sanity check — returns column names added by this migration.
SELECT
  table_name,
  column_name,
  data_type,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name   IN ('profiles', 'products_ai')
  AND column_name  IN (
    'tier', 'stripe_customer_id', 'stripe_subscription_id',
    'subscription_ends_at', 'is_active',
    'seo_title', 'seo_description', 'ai_status', 'ai_error_msg'
  )
ORDER BY table_name, column_name;
