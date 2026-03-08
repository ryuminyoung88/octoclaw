"use server";

import { scrapeOliveYoung } from "@/app/api/scrape/scraper";
import { scrapeOliveYoungGlobal } from "@/app/api/scrape/scraper-global";
import { upsertRawProduct } from "./products";
import { revalidatePath } from "next/cache";

export interface ScrapeResult {
  ok: boolean;
  product?: {
    id: string;
    raw_name: string | null;
    raw_brand: string | null;
    raw_price: number | null;
    raw_image: string | null;
    source_url: string;
    source_name: string;
  };
  error?: string;
}

const KR_PATTERN     = /^https?:\/\/(www\.)?oliveyoung\.co\.kr\//i;
const GLOBAL_PATTERN = /^https?:\/\/global\.oliveyoung\.com\//i;

function detectSource(url: string): "oliveyoung" | "oliveyoung_global" | null {
  if (KR_PATTERN.test(url)) return "oliveyoung";
  if (GLOBAL_PATTERN.test(url)) return "oliveyoung_global";
  return null;
}

export async function scrapeAndSave(url: string): Promise<ScrapeResult> {
  if (!url?.trim()) {
    return { ok: false, error: "URL을 입력해주세요" };
  }

  const source = detectSource(url.trim());
  if (!source) {
    return {
      ok: false,
      error: "OliveYoung URL만 지원합니다 (oliveyoung.co.kr 또는 global.oliveyoung.com)",
    };
  }

  let rawName:   string | null = null;
  let rawBrand:  string | null = null;
  let rawPrice:  number | null = null;
  let rawImage:  string | null = null;
  let rawIngred: string | null = null;

  try {
    if (source === "oliveyoung") {
      const scraped = await scrapeOliveYoung(url.trim());
      rawName   = scraped.name;
      rawBrand  = scraped.brand;
      rawPrice  = scraped.price_krw;
      rawImage  = scraped.image_url;
      rawIngred = scraped.ingredients;
    } else {
      // global.oliveyoung.com — Playwright-based scraping
      const scraped = await scrapeOliveYoungGlobal(url.trim());
      rawName   = scraped.name;
      rawBrand  = scraped.brand;
      // Store USD price as-is (decimal), frontend shows currency symbol
      rawPrice  = scraped.price_usd;
      rawImage  = scraped.image_url;
      rawIngred = scraped.ingredients;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "스크레이핑 실패";
    return { ok: false, error: msg };
  }

  const result = await upsertRawProduct({
    source_url:      url.trim(),
    source_name:     source,
    raw_name:        rawName,
    raw_brand:       rawBrand,
    raw_price:       rawPrice,
    raw_image:       rawImage,
    raw_ingredients: rawIngred,
    status:          "scraped",
  });

  if (!result.ok || !result.data) {
    return { ok: false, error: result.error ?? "DB 저장 실패" };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/products");

  return {
    ok: true,
    product: {
      id:          result.data.id,
      raw_name:    result.data.raw_name ?? null,
      raw_brand:   result.data.raw_brand ?? null,
      raw_price:   result.data.raw_price ?? null,
      raw_image:   result.data.raw_image ?? null,
      source_url:  result.data.source_url,
      source_name: result.data.source_name ?? source,
    },
  };
}
