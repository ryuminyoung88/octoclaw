"use server";

/**
 * src/app/actions/ai.ts
 * Server Actions — thin wrappers around the AI optimize core.
 *
 * Client components call these directly (no fetch boilerplate needed):
 *
 *   import { optimizeRawProduct } from "@/app/actions/ai";
 *   const result = await optimizeRawProduct(rawId);
 */

import { revalidatePath }       from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import {
  optimizeProduct,
  optimizeProductsBatch,
  type RawProductContext,
  type OptimizeResult,
} from "@/lib/ai";
import { getUserSettings, DEFAULT_SETTINGS, type UserSettings } from "./settings";

async function loadSettings(): Promise<UserSettings> {
  const { data } = await getUserSettings();
  return data ?? DEFAULT_SETTINGS;
}

/* ── Types ───────────────────────────────────────────────────────── */

export interface ActionResult<T = null> {
  ok:     boolean;
  data?:  T;
  error?: string;
}

export interface OptimizedProduct {
  raw_id:        string;
  ai_id:         string | null;
  title:         string;
  description:   string;
  tags:          string[];
  selling_price: number | null;
  ai_model:      string;
  mock:          boolean;
}

/* ── Internal helpers ────────────────────────────────────────────── */

async function getCurrentUserId(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = await createServerSupabaseClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data?.user) throw new Error("Unauthenticated");
  return data.user.id;
}

async function fetchRawRow(
  db:      ReturnType<typeof createServerSupabaseClient> extends Promise<infer T> ? T : never,
  rawId:   string,
  userId:  string,
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (db as any)
    .from("products_raw")
    .select("id, user_id, source_url, raw_name, raw_brand, raw_price, raw_ingredients")
    .eq("id", rawId)
    .eq("user_id", userId)
    .single();

  if (error || !data) return null;
  return data;
}

async function persistAIResult(
  db:      unknown,
  userId:  string,
  rawId:   string,
  res:     OptimizeResult,
): Promise<string | null> {
  const row = {
    user_id:        userId,
    raw_id:         rawId,
    title:          res.output.title,
    seo_title:      res.output.title,
    description:    res.output.description,
    tags:           res.output.tags,
    selling_price:  res.output.selling_price,
    publish_status: "draft",
    status:         "COMPLETED" as const,
    ai_error_msg:   null,
    ai_model:       res.ai_model,
    ai_prompt_hash: res.prompt_hash,
    updated_at:     new Date().toISOString(),
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (db as any)
    .from("products_ai")
    .upsert(row, { onConflict: "user_id,raw_id", ignoreDuplicates: false })
    .select("id")
    .single();

  if (error) console.error("[ai action] upsert error:", error.message);
  return data?.id ?? null;
}

/* ── optimizeRawProduct ──────────────────────────────────────────── */
/**
 * Optimize a single product by its products_raw id.
 * Reads from DB → calls Claude → writes to products_ai.
 *
 * @example
 *   const result = await optimizeRawProduct("uuid-of-raw-row");
 */
export async function optimizeRawProduct(
  rawId: string,
): Promise<ActionResult<OptimizedProduct>> {
  try {
    if (!rawId?.trim()) {
      return { ok: false, error: "rawId is required" };
    }

    const userId = await getCurrentUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    const row = await fetchRawRow(db, rawId.trim(), userId);
    if (!row) {
      return { ok: false, error: "Product not found or access denied" };
    }

    const ctx: RawProductContext = {
      raw_name:        row.raw_name,
      raw_brand:       row.raw_brand,
      raw_price:       row.raw_price,
      raw_ingredients: row.raw_ingredients,
      source_url:      row.source_url,
    };

    const settings  = await loadSettings();
    const optimized = await optimizeProduct(ctx, settings);
    const aiId      = await persistAIResult(db, userId, rawId, optimized);

    revalidatePath("/dashboard");

    return {
      ok:   true,
      data: {
        raw_id:        rawId,
        ai_id:         aiId,
        title:         optimized.output.title,
        description:   optimized.output.description,
        tags:          optimized.output.tags,
        selling_price: optimized.output.selling_price,
        ai_model:      optimized.ai_model,
        mock:          optimized.mock,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error" };
  }
}

/* ── optimizeRawProductsBatch ────────────────────────────────────── */
/**
 * Batch-optimize up to 20 products_raw rows.
 * Returns per-item success/failure — never throws.
 *
 * @example
 *   const result = await optimizeRawProductsBatch(["uuid1", "uuid2"]);
 */
export async function optimizeRawProductsBatch(
  rawIds: string[],
): Promise<ActionResult<OptimizedProduct[]>> {
  try {
    if (!rawIds.length) {
      return { ok: true, data: [] };
    }
    if (rawIds.length > 20) {
      return { ok: false, error: "Batch limit is 20 products per call" };
    }

    const userId = await getCurrentUserId();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    /* Fetch all rows in one query */
    const { data: rows, error: fetchErr } = await db
      .from("products_raw")
      .select("id, user_id, source_url, raw_name, raw_brand, raw_price, raw_ingredients")
      .eq("user_id", userId)
      .in("id", rawIds);

    if (fetchErr) {
      return { ok: false, error: fetchErr.message };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const batchInput = (rows as any[]).map((r) => ({
      raw_id:  r.id as string,
      product: {
        raw_name:        r.raw_name,
        raw_brand:       r.raw_brand,
        raw_price:       r.raw_price,
        raw_ingredients: r.raw_ingredients,
        source_url:      r.source_url,
      } satisfies RawProductContext,
    }));

    const settings     = await loadSettings();
    const batchResults = await optimizeProductsBatch(batchInput, { delayMs: 300, settings });

    const output: OptimizedProduct[] = [];

    for (const br of batchResults) {
      if (!br.result) {
        // Still include in output so caller knows which ids failed
        output.push({
          raw_id:        br.raw_id,
          ai_id:         null,
          title:         "",
          description:   br.error ?? "Optimization failed",
          tags:          [],
          selling_price: null,
          ai_model:      "error",
          mock:          false,
        });
        continue;
      }

      const aiId = await persistAIResult(db, userId, br.raw_id, br.result);

      output.push({
        raw_id:        br.raw_id,
        ai_id:         aiId,
        title:         br.result.output.title,
        description:   br.result.output.description,
        tags:          br.result.output.tags,
        selling_price: br.result.output.selling_price,
        ai_model:      br.result.ai_model,
        mock:          br.result.mock,
      });
    }

    revalidatePath("/dashboard");

    return { ok: true, data: output };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error" };
  }
}

