"use server";

/**
 * src/app/actions/products.ts
 * Server Actions for the products_raw table.
 *
 * upsertRawProduct  — insert or update a single scraped product row
 * upsertRawProducts — batch version (up to 100 rows)
 * getRawProducts    — list the calling user's raw products
 * deleteRawProduct  — soft-delete via status = 'error' (or hard-delete)
 */

import { createServerSupabaseClient } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

/* ── Types ───────────────────────────────────────────────────────── */

export type ProductSource = "oliveyoung" | "coupang" | "naver" | string;
export type ProductStatus = "pending" | "scraped" | "error";

/** Shape accepted from external callers (scraper, form, API webhook) */
export interface RawProductInput {
  /** Canonical product URL — used as the upsert key */
  source_url:      string;
  source_name?:    ProductSource;
  raw_name?:       string | null;
  raw_brand?:      string | null;
  /** KRW integer */
  raw_price?:      number | null;
  raw_image?:      string | null;
  raw_ingredients?: string | null;
  status?:         ProductStatus;
  error_msg?:      string | null;
  scraped_at?:     string | null;   // ISO timestamp string
}

/** Row as stored in products_raw */
export interface RawProductRow extends RawProductInput {
  id:         string;
  user_id:    string;
  created_at: string;
}

/** Uniform return shape for every action */
export interface ActionResult<T = null> {
  ok:    boolean;
  data?: T;
  error?: string;
}

/* ── Helpers ─────────────────────────────────────────────────────── */

/** Resolve the current user_id — throws if not authenticated */
async function requireUserId(): Promise<string> {
  const db = await createServerSupabaseClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) {
    throw new Error("Unauthenticated — sign in before accessing products");
  }
  return data.user.id;
}

function validateUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function sanitize(input: RawProductInput): RawProductInput {
  return {
    ...input,
    source_url:  input.source_url.trim(),
    source_name: input.source_name ?? "oliveyoung",
    status:      input.status ?? "scraped",
    scraped_at:  input.scraped_at ?? new Date().toISOString(),
  };
}

/* ── upsertRawProduct ────────────────────────────────────────────── */
/**
 * Insert a new row or update the existing one that matches
 * (user_id, source_url).  Returns the persisted row.
 *
 * Usage:
 *   const result = await upsertRawProduct({
 *     source_url:  "https://www.oliveyoung.co.kr/...",
 *     raw_name:    "닥터자르트 세라마이딘 크림",
 *     raw_brand:   "닥터자르트",
 *     raw_price:   45000,
 *     raw_image:   "https://...",
 *     raw_ingredients: "Water, Glycerin ...",
 *   });
 */
export async function upsertRawProduct(
  input: RawProductInput,
): Promise<ActionResult<RawProductRow>> {
  try {
    if (!input.source_url?.trim()) {
      return { ok: false, error: "source_url is required" };
    }
    if (!validateUrl(input.source_url.trim())) {
      return { ok: false, error: "source_url must be a valid URL" };
    }

    const user_id            = await requireUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any            = await createServerSupabaseClient();
    const row                = sanitize(input);

    const { data, error } = await db
      .from("products_raw")
      .upsert(
        { ...row, user_id },
        {
          onConflict:        "user_id,source_url",
          ignoreDuplicates:  false,   // always overwrite with fresh data
        },
      )
      .select()
      .single();

    if (error) {
      console.error("[upsertRawProduct]", error.message);
      return { ok: false, error: error.message };
    }

    revalidatePath("/dashboard");
    return { ok: true, data: data as RawProductRow };

  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    return { ok: false, error: msg };
  }
}

/* ── upsertRawProducts (batch) ───────────────────────────────────── */
/**
 * Upsert up to 100 products in a single round-trip.
 * Returns counts of successful and failed rows.
 */
export async function upsertRawProducts(
  inputs: RawProductInput[],
): Promise<ActionResult<{ inserted: number; failed: number }>> {
  try {
    if (!inputs.length) {
      return { ok: true, data: { inserted: 0, failed: 0 } };
    }
    if (inputs.length > 100) {
      return { ok: false, error: "Batch limit is 100 products per call" };
    }

    const user_id = await requireUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    const rows = inputs
      .filter((i) => i.source_url?.trim() && validateUrl(i.source_url.trim()))
      .map((i) => ({ ...sanitize(i), user_id }));

    const failed = inputs.length - rows.length;

    if (!rows.length) {
      return { ok: false, error: "No valid URLs in batch" };
    }

    const { error } = await db
      .from("products_raw")
      .upsert(rows, {
        onConflict:       "user_id,source_url",
        ignoreDuplicates: false,
      });

    if (error) {
      console.error("[upsertRawProducts]", error.message);
      return { ok: false, error: error.message };
    }

    revalidatePath("/dashboard");
    return { ok: true, data: { inserted: rows.length, failed } };

  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    return { ok: false, error: msg };
  }
}

/* ── getRawProducts ──────────────────────────────────────────────── */
/**
 * Return all raw products for the current user, newest first.
 * Optionally filter by status.
 */
export async function getRawProducts(opts?: {
  status?: ProductStatus;
  limit?:  number;
}): Promise<ActionResult<RawProductRow[]>> {
  try {
    const user_id = await requireUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = db
      .from("products_raw")
      .select("*")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false });

    if (opts?.status) {
      query = query.eq("status", opts.status);
    }
    if (opts?.limit) {
      query = query.limit(opts.limit);
    }

    const { data, error } = await query;

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true, data: (data ?? []) as RawProductRow[] };

  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    return { ok: false, error: msg };
  }
}

/* ── deleteRawProduct ────────────────────────────────────────────── */
/**
 * Hard-delete a single raw product by id.
 * The row must belong to the current user (RLS enforced).
 */
export async function deleteRawProduct(
  id: string,
): Promise<ActionResult> {
  try {
    if (!id?.trim()) {
      return { ok: false, error: "id is required" };
    }

    const user_id = await requireUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    const { error } = await db
      .from("products_raw")
      .delete()
      .eq("id", id)
      .eq("user_id", user_id);   // extra guard on top of RLS

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/dashboard");
    return { ok: true };

  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    return { ok: false, error: msg };
  }
}
