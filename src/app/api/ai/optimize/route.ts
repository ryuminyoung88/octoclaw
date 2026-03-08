/**
 * src/app/api/ai/optimize/route.ts
 *
 * POST /api/ai/optimize
 * ─────────────────────────────────────────────────────────────────
 * Reads one or more rows from products_raw, sends each to Claude
 * for product-name / description / tag optimization, then upserts
 * the results into products_ai.
 *
 * Request body (one of):
 *   { raw_id:  string }           — optimize a single product
 *   { raw_ids: string[] }         — batch optimize (max 20)
 *
 * Response 200:
 *   { ok: true,  results: AIOptimizeRecord[] }
 * Response 4xx/5xx:
 *   { ok: false, error: string }
 *
 * Auth: uses service-role key — caller must be a signed-in user.
 *       user_id is resolved from the anon-key JWT in Authorization header.
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createClient }               from "@/lib/supabase";
import {
  optimizeProductsBatch,
  isMockAI,
  type RawProductContext,
} from "@/lib/ai";

/* ── Types ───────────────────────────────────────────────────────── */

interface RawRow {
  id:              string;
  user_id:         string;
  source_url:      string;
  raw_name:        string | null;
  raw_brand:       string | null;
  raw_price:       number | null;
  raw_ingredients: string | null;
}

export interface AIOptimizeRecord {
  raw_id:         string;
  ai_id:          string | null;
  title:          string;
  description:    string;
  tags:           string[];
  selling_price:  number | null;
  ai_model:       string;
  mock:           boolean;
  error?:         string;
}

/* ── Helpers ─────────────────────────────────────────────────────── */

/** Resolve caller user_id from the Bearer JWT (anon-key client) */
async function resolveUserId(req: NextRequest): Promise<string | null> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token      = authHeader.replace(/^Bearer\s+/i, "").trim();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const browserClient: any = createClient();

  if (token) {
    const { data } = await browserClient.auth.getUser(token);
    if (data?.user?.id) return data.user.id;
  }
  // Fallback: active session cookie (SSR context)
  const { data } = await browserClient.auth.getUser();
  return data?.user?.id ?? null;
}

/* ── Route handler ───────────────────────────────────────────────── */

export async function POST(req: NextRequest) {
  try {
    /* 1 — Parse body */
    let body: { raw_id?: string; raw_ids?: string[] };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const rawIds: string[] = body.raw_ids
      ?? (body.raw_id ? [body.raw_id] : []);

    if (!rawIds.length) {
      return NextResponse.json(
        { ok: false, error: "Provide raw_id or raw_ids" },
        { status: 400 },
      );
    }
    if (rawIds.length > 20) {
      return NextResponse.json(
        { ok: false, error: "Batch limit is 20 products per request" },
        { status: 400 },
      );
    }

    /* 2 — Auth */
    const userId = await resolveUserId(req);
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "Unauthenticated" },
        { status: 401 },
      );
    }

    /* 3 — Fetch raw rows (service-role bypasses RLS, filter by user_id) */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();

    const { data: rows, error: fetchErr } = await db
      .from("products_raw")
      .select("id, user_id, source_url, raw_name, raw_brand, raw_price, raw_ingredients")
      .eq("user_id", userId)
      .in("id", rawIds);

    if (fetchErr) {
      return NextResponse.json(
        { ok: false, error: `DB fetch failed: ${fetchErr.message}` },
        { status: 500 },
      );
    }
    if (!rows?.length) {
      return NextResponse.json(
        { ok: false, error: "No matching products_raw rows found for this user" },
        { status: 404 },
      );
    }

    /* 4 — Batch optimize via Claude */
    const batchInput = (rows as RawRow[]).map((r) => ({
      raw_id: r.id,
      product: {
        raw_name:        r.raw_name,
        raw_brand:       r.raw_brand,
        raw_price:       r.raw_price,
        raw_ingredients: r.raw_ingredients,
        source_url:      r.source_url,
      } satisfies RawProductContext,
    }));

    const batchResults = await optimizeProductsBatch(batchInput, { delayMs: 300 });

    /* 5 — Upsert successful results into products_ai */
    const records: AIOptimizeRecord[] = [];

    for (const br of batchResults) {
      if (!br.result || br.error) {
        records.push({
          raw_id:        br.raw_id,
          ai_id:         null,
          title:         "",
          description:   "",
          tags:          [],
          selling_price: null,
          ai_model:      "error",
          mock:          false,
          error:         br.error ?? "Optimization failed",
        });
        continue;
      }

      const { output, ai_model, prompt_hash, mock } = br.result;

      const upsertRow = {
        user_id:         userId,
        raw_id:          br.raw_id,
        title:           output.title,
        description:     output.description,
        tags:            output.tags,
        selling_price:   output.selling_price,
        publish_status:  "draft" as const,
        status:          "COMPLETED" as const,
        ai_error_msg:    null,
        ai_model,
        ai_prompt_hash:  prompt_hash,
        updated_at:      new Date().toISOString(),
      };

      const { data: aiRow, error: upsertErr } = await db
        .from("products_ai")
        .upsert(upsertRow, {
          onConflict:       "user_id,raw_id",
          ignoreDuplicates: false,
        })
        .select("id")
        .single();

      if (upsertErr) {
        console.error("[optimize] products_ai upsert error:", upsertErr.message);
      }

      records.push({
        raw_id:        br.raw_id,
        ai_id:         aiRow?.id ?? null,
        title:         output.title,
        description:   output.description,
        tags:          output.tags,
        selling_price: output.selling_price,
        ai_model,
        mock,
      });
    }

    /* 6 — Return */
    return NextResponse.json({
      ok:      true,
      mock_ai: isMockAI,
      count:   records.length,
      results: records,
    });

  } catch (err) {
    console.error("[optimize] Unexpected error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

/* ── GET — health / capability check ────────────────────────────── */
export async function GET() {
  return NextResponse.json({
    ok:      true,
    route:   "POST /api/ai/optimize",
    model:   "claude-sonnet-4-6",
    mock_ai: isMockAI,
    accepts: {
      single: { raw_id:  "<uuid>" },
      batch:  { raw_ids: ["<uuid>", "..."] },
    },
  });
}
