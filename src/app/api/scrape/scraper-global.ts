/**
 * src/app/api/scrape/scraper-global.ts
 * Scraper for global.oliveyoung.com using Playwright.
 * Required because the site is a Vue.js SPA — product data loads via JS.
 */

export interface GlobalScrapedProduct {
  url:         string;
  name:        string | null;
  brand:       string | null;
  price_usd:   number | null;   // USD decimal e.g. 12.50
  image_url:   string | null;
  ingredients: string | null;
}

export async function scrapeOliveYoungGlobal(
  url: string,
): Promise<GlobalScrapedProduct> {
  const { chromium } = await import("playwright");

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      locale: "en-US",
      extraHTTPHeaders: { "Accept-Language": "en-US,en;q=0.9" },
    });

    const page = await context.newPage();

    // Block images/fonts/analytics to speed up scraping
    await page.route(/\.(png|jpg|jpeg|gif|webp|svg|woff2?|ttf|eot)($|\?)/, (r) => r.abort());
    await page.route(/analytics|amplitude|facebook|gtm|ads/, (r) => r.abort().catch(() => {}));

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

    // Wait for Vue to render product info
    await page.waitForSelector(".prd-detail-content, .prd-detail-title", {
      timeout: 15000,
    }).catch(() => null);

    await page.waitForTimeout(2500);

    const data = await page.evaluate(() => {
      const text = (el: Element | null) => el?.textContent?.trim() || null;
      const attr = (el: Element | null, a: string) =>
        el?.getAttribute(a)?.trim() || null;

      // Product name — try multiple selectors in order
      const name =
        text(document.querySelector(".prd-detail-title h2")) ||
        text(document.querySelector("[data-testid='product-name']")) ||
        text(document.querySelector(".prd-name")) ||
        null;

      // Brand
      const brand =
        text(document.querySelector(".prd-detail-title .brand")) ||
        text(document.querySelector("[data-testid='product-brand']")) ||
        text(document.querySelector(".brand-name")) ||
        null;

      // Price (USD)
      const priceEl =
        document.querySelector(".prc-sale") ||
        document.querySelector(".sale-price") ||
        document.querySelector("[data-testid='product-price'] .price") ||
        document.querySelector(".prd-price .price");
      const priceText = text(priceEl) ?? "";
      const price_usd = priceText
        ? parseFloat(priceText.replace(/[^0-9.]/g, "")) || null
        : null;

      // Main image (prefer cdn-image)
      const imgEl =
        document.querySelector(".prd-image img[src*='cdn-image']") ||
        document.querySelector("[data-testid='product-image'] img") ||
        document.querySelector(".prd-unit-img img");
      const image_url =
        attr(imgEl, "src") || attr(imgEl, "data-src") || null;

      // Ingredients
      const ingredients =
        text(document.querySelector("[data-testid='product-featuredingredients-content']")) ||
        text(document.querySelector(".ingredient-value")) ||
        null;

      return { name, brand, price_usd, image_url, ingredients };
    });

    return { url, ...data };
  } finally {
    await browser.close();
  }
}
