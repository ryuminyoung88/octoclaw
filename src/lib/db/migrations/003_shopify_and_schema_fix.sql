-- ═══════════════════════════════════════════════════════════════════
-- Migration 003 — Shopify integration + products_raw schema fix
-- Safe to re-run (all statements are idempotent).
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. products_raw — add external_id + currency ─────────────────
-- external_id : platform-native ID (Shopify product ID, etc.)
-- currency    : ISO 4217 code of the raw price (default KRW)

ALTER TABLE public.products_raw
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS currency    text NOT NULL DEFAULT 'KRW';

-- Index for dedup lookups by external ID
CREATE INDEX IF NOT EXISTS products_raw_external_id_idx
  ON public.products_raw (external_id)
  WHERE external_id IS NOT NULL;


-- ── 2. shopify_stores ────────────────────────────────────────────
-- One row per connected Shopify store.
-- Access tokens are stored server-side only (not exposed to client).
CREATE TABLE IF NOT EXISTS public.shopify_stores (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  shop_domain  text NOT NULL,          -- e.g. 'my-store.myshopify.com'
  access_token text NOT NULL,          -- Admin API token (shpat_...)
  store_name   text,                   -- display name from Shopify
  currency     text NOT NULL DEFAULT 'USD',  -- store default currency
  synced_at    timestamptz,            -- last successful sync
  product_count integer,               -- products imported in last sync
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, shop_domain)
);

-- RLS
ALTER TABLE public.shopify_stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own stores"
  ON public.shopify_stores FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own stores"
  ON public.shopify_stores FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own stores"
  ON public.shopify_stores FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own stores"
  ON public.shopify_stores FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role full access to shopify_stores"
  ON public.shopify_stores FOR ALL
  USING     (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');


-- ── 3. products_ai — add unique constraint for upsert ────────────
-- Needed for ON CONFLICT (user_id, raw_id) in the AI action.
DO $$ BEGIN
  ALTER TABLE public.products_ai
    ADD CONSTRAINT products_ai_user_id_raw_id_key UNIQUE (user_id, raw_id);
EXCEPTION WHEN duplicate_table THEN null;
END $$;


-- ── Verify ────────────────────────────────────────────────────────
SELECT
  table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name   IN ('products_raw', 'shopify_stores')
  AND column_name  IN ('external_id', 'currency', 'shop_domain', 'access_token')
ORDER BY table_name, column_name;
