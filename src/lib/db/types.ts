/**
 * src/lib/db/types.ts
 * TypeScript types that mirror the Supabase database schema.
 * Keep in sync with schema.sql + migrations/.
 *
 * Migration history:
 *   001 — subscription_level (lowercase), ai_status text
 *   002 — subscription_tier (uppercase), ai_processing_status ENUM,
 *          keywords[], total_sourced_count, status column
 */

/* ── Enums ───────────────────────────────────────────────────────── */

/** migration 002: canonical subscription ENUM (uppercase) */
export type SubscriptionTier = "FREE" | "PRO" | "BUSINESS";

/** @deprecated migration 001 legacy — use SubscriptionTier */
export type SubscriptionLevel = "free" | "pro" | "business";

export type ProductStatus = "pending" | "scraped" | "error";
export type PublishStatus = "draft" | "ready" | "published" | "archived";

/** migration 002: canonical AI pipeline ENUM (uppercase) */
export type AIProcessingStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

/** @deprecated migration 001 legacy text column — use AIProcessingStatus */
export type AIStatus = "pending" | "processing" | "completed" | "failed";

/* ── Table row types ─────────────────────────────────────────────── */

export interface Profile {
  id:                     string;         // uuid — matches auth.users.id
  email:                  string | null;
  display_name:           string | null;
  /** @deprecated use `tier` (SubscriptionTier) */
  plan:                   "starter" | "pro" | "elite";
  /** migration 002: canonical field (uppercase ENUM) */
  tier:                   SubscriptionTier;
  stripe_customer_id:     string | null;
  stripe_subscription_id: string | null;
  subscription_ends_at:   string | null;  // ISO timestamptz
  is_active:              boolean;
  /** total products ever added to products_raw by this user */
  total_sourced_count:    number;
  created_at:             string;
  updated_at:             string;
}

export interface ProductRaw {
  id:              string;
  user_id:         string;
  source_url:      string;
  source_name:     string;               // 'oliveyoung' | 'coupang' | …
  raw_name:        string | null;
  raw_brand:       string | null;
  raw_price:       number | null;        // KRW
  raw_image:       string | null;
  raw_ingredients: string | null;
  status:          ProductStatus;
  error_msg:       string | null;
  scraped_at:      string | null;
  created_at:      string;
}

export interface ProductAI {
  id:              string;
  user_id:         string;
  raw_id:          string | null;        // FK → products_raw.id
  // Content
  title:           string | null;
  description:     string | null;
  tags:            string[];             // editorial tags
  // SEO
  seo_title:       string | null;        // Google <title> tag (≤ 60 chars)
  seo_description: string | null;        // meta description (≤ 160 chars)
  keywords:        string[];             // SEO keyword list (migration 002)
  // Pricing
  selling_price:   number | null;        // KRW
  margin_pct:      number | null;
  // Publishing
  shopify_id:      string | null;
  publish_status:  PublishStatus;
  // AI pipeline — migration 002 canonical columns
  status:          AIProcessingStatus;   // ENUM: PENDING | PROCESSING | COMPLETED | FAILED
  /** @deprecated migration 001 text column — use `status` */
  ai_status:       AIStatus | null;
  ai_error_msg:    string | null;
  ai_model:        string | null;
  ai_prompt_hash:  string | null;
  created_at:      string;
  updated_at:      string;
}

export interface ScrapedProduct {
  id:          string;
  url:         string;
  name:        string | null;
  brand:       string | null;
  price_krw:   number | null;
  image_url:   string | null;
  ingredients: string | null;
  scraped_at:  string;
}

/* ── Insert / Update helpers ─────────────────────────────────────── */

export type ProfileUpdate = Partial<
  Pick<Profile,
    | "display_name"
    | "tier"
    | "stripe_customer_id"
    | "stripe_subscription_id"
    | "subscription_ends_at"
    | "is_active"
    | "total_sourced_count"
  >
>;

export type ProductRawInsert = Omit<ProductRaw, "id" | "created_at">;

export type ProductAIInsert = Omit<ProductAI, "id" | "created_at" | "ai_status">;

export type ProductAIUpdate = Partial<
  Pick<ProductAI,
    | "title"
    | "description"
    | "tags"
    | "seo_title"
    | "seo_description"
    | "keywords"
    | "selling_price"
    | "margin_pct"
    | "shopify_id"
    | "publish_status"
    | "status"
    | "ai_error_msg"
    | "ai_model"
    | "ai_prompt_hash"
    | "updated_at"
  >
>;

/* ── Supabase Database helper type ───────────────────────────────── */

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row:    Profile;
        Insert: Omit<Profile, "created_at" | "updated_at">;
        Update: ProfileUpdate;
      };
      products_raw: {
        Row:    ProductRaw;
        Insert: ProductRawInsert;
        Update: Partial<ProductRawInsert>;
      };
      products_ai: {
        Row:    ProductAI;
        Insert: ProductAIInsert;
        Update: ProductAIUpdate;
      };
      scraped_products: {
        Row:    ScrapedProduct;
        Insert: Omit<ScrapedProduct, "id">;
        Update: Partial<Omit<ScrapedProduct, "id">>;
      };
    };
  };
}
