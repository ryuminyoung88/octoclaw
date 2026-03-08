/**
 * src/app/api/scrape/scraper.ts
 * Olive Young product page scraper using fetch + cheerio.
 */

import { load } from "cheerio";
import type { ScrapedProduct } from "./route";

export async function scrapeOliveYoung(
  url: string,
): Promise<Omit<ScrapedProduct, "scraped_at">> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Referer": "https://www.oliveyoung.co.kr/",
    },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }

  const html = await res.text();
  const $ = load(html);

  // Product name
  const name =
    $(".prd-name").first().text().trim() ||
    $("h2.prd-name").first().text().trim() ||
    $(".goods_name").first().text().trim() ||
    null;

  // Brand
  const brand =
    $(".prd-brand").first().text().trim() ||
    $("span.brand-name").first().text().trim() ||
    $(".brand_name").first().text().trim() ||
    null;

  // Price (strip non-numeric, parse int)
  const priceRaw =
    $(".price-2 strong").first().text().trim() ||
    $(".price-1 strong").first().text().trim() ||
    $(".goods_price strong").first().text().trim() ||
    "";
  const price_krw = priceRaw
    ? parseInt(priceRaw.replace(/[^\d]/g, ""), 10) || null
    : null;

  // Main image
  const image_url =
    $("#mainImg").attr("src") ||
    $(".goods_img img").first().attr("src") ||
    $(".prd-img img").first().attr("src") ||
    null;

  // Ingredients
  const ingredients =
    $("#INCI_NAME_EN").text().trim() ||
    $(".ingredient-value").first().text().trim() ||
    $(".ingredients").first().text().trim() ||
    null;

  return {
    url,
    name:        name || null,
    brand:       brand || null,
    price_krw:   price_krw,
    image_url:   image_url || null,
    ingredients: ingredients || null,
  };
}
