/**
 * src/app/api/scrape/route.ts
 * POST /api/scrape
 *
 * Accepts an Olive Young product URL, runs scraping logic,
 * and stores the result in Supabase `scraped_products` table.
 *
 * Request body:
 *   { url: string }          — Olive Young product page URL
 *
 * Response:
 *   200  { ok: true,  product: ScrapedProduct }
 *   400  { ok: false, error: string }          — invalid / missing URL
 *   422  { ok: false, error: string }          — scrape failed
 *   500  { ok: false, error: string }          — unexpected error
 *
 * ── Supabase table schema (run once in the SQL editor) ─────────
 *   create table scraped_products (
 *     id          uuid primary key default gen_random_uuid(),
 *     url         text not null,
 *     name        text,
 *     brand       text,
 *     price_krw   integer,
 *     image_url   text,
 *     ingredients text,
 *     scraped_at  timestamptz not null default now()
 *   );
 * ──────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { scrapeOliveYoung } from "./scraper";

/* ── Types ───────────────────────────────────────────────────── */
export interface ScrapedProduct {
  url:          string;
  name:         string | null;
  brand:        string | null;
  price_krw:    number | null;
  image_url:    string | null;
  ingredients:  string | null;
  scraped_at:   string;           // ISO timestamp
}

/* ── Validation ──────────────────────────────────────────────── */
const OLIVE_YOUNG_PATTERN =
  /^https?:\/\/(www\.)?oliveyoung\.co\.kr\//i;

function isOliveYoungUrl(url: string): boolean {
  return OLIVE_YOUNG_PATTERN.test(url);
}

/* ── Route handler ───────────────────────────────────────────── */
export async function POST(req: NextRequest) {
  try {
    /* 1 — Parse & validate request body */
    let body: { url?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    const { url } = body;

    if (!url || typeof url !== "string" || !url.trim()) {
      return NextResponse.json(
        { ok: false, error: "Missing required field: url" },
        { status: 400 },
      );
    }

    if (!isOliveYoungUrl(url.trim())) {
      return NextResponse.json(
        { ok: false, error: "URL must be an Olive Young product page (oliveyoung.co.kr)" },
        { status: 400 },
      );
    }

    /* 2 — Scrape */
    let scraped: Omit<ScrapedProduct, "scraped_at">;
    try {
      scraped = await scrapeOliveYoung(url.trim());
    } catch (err) {
      const message = err instanceof Error ? err.message : "Scrape failed";
      return NextResponse.json(
        { ok: false, error: message },
        { status: 422 },
      );
    }

    /* 3 — Persist to Supabase */
    const product: ScrapedProduct = {
      ...scraped,
      scraped_at: new Date().toISOString(),
    };

    const db = await createServerSupabaseClient();
    const { error: dbError } = await db
      .from("scraped_products")
      .insert(product);

    if (dbError) {
      // Log but don't fail the request — caller still gets the scraped data
      console.error("[scrape] Supabase insert error:", dbError.message);
    }

    /* 4 — Return result */
    return NextResponse.json({ ok: true, product });

  } catch (err) {
    console.error("[scrape] Unexpected error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

/* ── GET — health check ──────────────────────────────────────── */
export async function GET() {
  return NextResponse.json({
    ok:      true,
    route:   "POST /api/scrape",
    accepts: { url: "https://www.oliveyoung.co.kr/..." },
  });
}
