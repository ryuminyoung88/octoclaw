-- ═══════════════════════════════════════════════════════════════════
-- OctoClaw  —  Database Schema
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor → New Query)
-- ═══════════════════════════════════════════════════════════════════

-- ── Extensions ───────────────────────────────────────────────────
create extension if not exists "uuid-ossp";    -- gen_random_uuid()
create extension if not exists "pg_trgm";      -- future full-text product search

-- ── ENUM types ────────────────────────────────────────────────────
-- migration 001 legacy (kept for backward compat, unused in new code)
create type if not exists public.subscription_level
  as enum ('free', 'pro', 'business');

-- migration 002 canonical types
create type if not exists public.subscription_tier
  as enum ('FREE', 'PRO', 'BUSINESS');

create type if not exists public.ai_processing_status
  as enum ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');


-- ═══════════════════════════════════════════════════════════════════
-- SCHEMA: public  (standard SaaS tables)
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. profiles ──────────────────────────────────────────────────
--  One row per auth.users entry.  Created automatically via trigger.
create table if not exists public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  email                  text,
  display_name           text,
  -- `plan` kept for backward compat; canonical field is `tier` (migration 002)
  plan                   text not null default 'starter'
                             check (plan in ('starter', 'pro', 'elite')),
  -- Subscription (migration 002: uppercase ENUM)
  tier                   public.subscription_tier not null default 'FREE',
  stripe_customer_id     text,
  stripe_subscription_id text,
  subscription_ends_at   timestamptz,
  is_active              boolean not null default true,
  total_sourced_count    integer not null default 0,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- Auto-create profile on sign-up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);


-- ── 2. products_raw ──────────────────────────────────────────────
--  Raw scraped product data (Olive Young, etc.)
--  Each user owns their own scrape queue and results.
create table if not exists public.products_raw (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  source_url   text not null,
  source_name  text not null default 'oliveyoung',   -- e.g. 'oliveyoung', 'coupang'
  raw_name     text,
  raw_brand    text,
  raw_price    integer,                               -- KRW
  raw_image    text,
  raw_ingredients text,
  status       text not null default 'pending'
                   check (status in ('pending', 'scraped', 'error')),
  error_msg    text,
  scraped_at   timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists products_raw_user_id_idx on public.products_raw (user_id);
create index if not exists products_raw_status_idx  on public.products_raw (status);

-- RLS
alter table public.products_raw enable row level security;

create policy "Users can read their own raw products"
  on public.products_raw for select
  using (auth.uid() = user_id);

create policy "Users can insert their own raw products"
  on public.products_raw for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own raw products"
  on public.products_raw for update
  using (auth.uid() = user_id);

create policy "Users can delete their own raw products"
  on public.products_raw for delete
  using (auth.uid() = user_id);

-- Service-role can write without RLS (used by API route)
create policy "Service role full access to raw products"
  on public.products_raw for all
  using     (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');


-- ── 3. products_ai ───────────────────────────────────────────────
--  AI-rewritten / enriched product listings.
--  Linked 1-to-1 with a products_raw row.
create table if not exists public.products_ai (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  raw_id          uuid references public.products_raw (id) on delete set null,
  -- AI-generated content
  title           text,                        -- AI-rewritten product title
  description     text,                        -- AI-rewritten body copy
  tags            text[] default '{}',         -- extracted tags / categories
  -- SEO metadata (separate from body copy — used for <head> tags)
  seo_title       text,                        -- Google title tag (≤ 60 chars)
  seo_description text,                        -- Meta description (≤ 160 chars)
  -- Pricing
  selling_price   integer,                     -- KRW, user-set or AI-suggested
  margin_pct      numeric(5,2),                -- calculated profit margin
  -- Publishing
  shopify_id      text,                        -- Shopify product ID once pushed
  publish_status  text not null default 'draft'
                      check (publish_status in ('draft', 'ready', 'published', 'archived')),
  -- AI pipeline tracking
  ai_status       text not null default 'pending'
                      check (ai_status in ('pending', 'processing', 'completed', 'failed')),
  ai_error_msg    text,                        -- populated when ai_status = 'failed'
  ai_model        text,                        -- model used, e.g. 'claude-sonnet-4-6'
  ai_prompt_hash  text,                        -- sha256 of prompt for cache dedup
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists products_ai_user_id_idx    on public.products_ai (user_id);
create index if not exists products_ai_status_idx     on public.products_ai (publish_status);
create index if not exists products_ai_raw_id_idx     on public.products_ai (raw_id);
create index if not exists products_ai_ai_status_idx  on public.products_ai (ai_status)
  where ai_status in ('pending', 'processing');

-- RLS
alter table public.products_ai enable row level security;

create policy "Users can read their own AI products"
  on public.products_ai for select
  using (auth.uid() = user_id);

create policy "Users can insert their own AI products"
  on public.products_ai for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own AI products"
  on public.products_ai for update
  using (auth.uid() = user_id);

create policy "Users can delete their own AI products"
  on public.products_ai for delete
  using (auth.uid() = user_id);

create policy "Service role full access to AI products"
  on public.products_ai for all
  using     (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');


-- ── 4. scraped_products (scrape API compat table) ────────────────
--  Simple flat table used by POST /api/scrape (no user_id required
--  for anonymous/internal scrape jobs).
create table if not exists public.scraped_products (
  id           uuid primary key default gen_random_uuid(),
  url          text not null,
  name         text,
  brand        text,
  price_krw    integer,
  image_url    text,
  ingredients  text,
  scraped_at   timestamptz not null default now()
);

-- Service-role-only: public scrape results are internal data
alter table public.scraped_products enable row level security;

create policy "Service role full access to scraped_products"
  on public.scraped_products for all
  using     (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');


-- ═══════════════════════════════════════════════════════════════════
-- SCHEMA: legal  (sensitive / restricted business data)
-- ═══════════════════════════════════════════════════════════════════
-- PURPOSE: Isolate legally sensitive information (contract details,
-- supplier agreements, customs filings, etc.) into a dedicated schema
-- with its own RLS context and audit trail.
--
-- Examples of data stored here:
--   · Youngshinpack supplier contracts & pricing
--   · Busan Eomuk distribution agreements
--   · Any data subject to non-disclosure or regulatory obligations
--
-- Access pattern:
--   · ONLY service-role key (server-side) can read/write.
--   · Anon key and user JWT tokens are rejected at the policy level.
--   · All mutations are recorded in legal.audit_log.
-- ═══════════════════════════════════════════════════════════════════

create schema if not exists legal;

-- Revoke default public access to the legal schema
revoke all on schema legal from public;
revoke all on schema legal from anon;
revoke all on schema legal from authenticated;

-- ── legal.business_entities ──────────────────────────────────────
create table if not exists legal.business_entities (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,            -- e.g. 'youngshinpack', 'busan_eomuk'
  legal_name    text not null,
  country       text not null default 'KR',
  registration_no text,                          -- 사업자등록번호
  contact_email text,
  notes         text,
  created_at    timestamptz not null default now()
);

-- ── legal.contracts ──────────────────────────────────────────────
create table if not exists legal.contracts (
  id              uuid primary key default gen_random_uuid(),
  entity_id       uuid not null references legal.business_entities (id),
  title           text not null,
  contract_type   text not null default 'supply',   -- 'supply' | 'distribution' | 'nda'
  effective_date  date,
  expiry_date     date,
  value_krw       bigint,
  storage_path    text,              -- Supabase Storage path (encrypted bucket)
  classification  text not null default 'confidential'
                      check (classification in ('internal', 'confidential', 'restricted')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── legal.audit_log ──────────────────────────────────────────────
--  Immutable append-only log of all legal schema access.
create table if not exists legal.audit_log (
  id           bigint generated always as identity primary key,
  ts           timestamptz not null default now(),
  actor        text,                              -- service / admin identifier
  action       text not null,                    -- 'read' | 'insert' | 'update' | 'delete'
  table_name   text not null,
  record_id    uuid,
  detail       jsonb
);

-- RLS: NO user JWT access — service_role only
-- (RLS not required on schemas with revoked public access,
--  but added as defence-in-depth)
alter table legal.business_entities enable row level security;
alter table legal.contracts         enable row level security;
alter table legal.audit_log         enable row level security;

create policy "Service role only — business_entities"
  on legal.business_entities for all
  using     (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create policy "Service role only — contracts"
  on legal.contracts for all
  using     (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create policy "Service role only — audit_log (insert)"
  on legal.audit_log for insert
  with check (auth.role() = 'service_role');

create policy "Service role only — audit_log (select)"
  on legal.audit_log for select
  using (auth.role() = 'service_role');


-- ── Seed: register known legal entities ──────────────────────────
insert into legal.business_entities (code, legal_name, country)
values
  ('youngshinpack', '영신팩', 'KR'),
  ('busan_eomuk',   '부산 어묵', 'KR')
on conflict (code) do nothing;


-- ═══════════════════════════════════════════════════════════════════
-- Helpful view (public schema, service-role access)
-- Lists all tables and their RLS status for a quick health check
-- ═══════════════════════════════════════════════════════════════════
create or replace view public.rls_status as
select
  n.nspname  as schema,
  c.relname  as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and n.nspname in ('public', 'legal')
order by n.nspname, c.relname;
