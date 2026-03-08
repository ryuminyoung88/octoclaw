/**
 * POST /api/shopify/sync
 *
 * Fetches all products from a connected Shopify store and
 * upserts them into products_raw. Marks source_name = 'shopify'.
 *
 * Body: { shop_domain: string }
 *
 * Shopify REST API docs:
 *   GET /admin/api/{version}/products.json?limit=250&fields=...
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

const SHOPIFY_API_VERSION = "2024-10";
const PAGE_SIZE           = 250;   // Shopify max per page

interface ShopifyVariant {
  price:    string;
  sku:      string | null;
  inventory_quantity: number;
}

interface ShopifyImage {
  src: string;
}

interface ShopifyProduct {
  id:          number;
  title:       string;
  vendor:      string;
  body_html:   string | null;
  tags:        string;
  images:      ShopifyImage[];
  variants:    ShopifyVariant[];
  handle:      string;
  status:      string;
}

async function fetchProductsPage(
  domain: string,
  token: string,
  pageInfo?: string,
): Promise<{ products: ShopifyProduct[]; nextPageInfo: string | null }> {
  const params = new URLSearchParams({
    limit:  String(PAGE_SIZE),
    status: "active",
    fields: "id,title,vendor,body_html,tags,images,variants,handle,status",
  });

  if (pageInfo) {
    params.set("page_info", pageInfo);
    // When using cursor pagination, limit still required but other filters not allowed
    params.delete("status");
    params.delete("fields");
  }

  const url = `https://${domain}/admin/api/${SHOPIFY_API_VERSION}/products.json?${params}`;

  const res = await fetch(url, {
    headers: { "X-Shopify-Access-Token": token },
    next: { revalidate: 0 },
  });

  if (!res.ok) {
    throw new Error(`Shopify products API error ${res.status}`);
  }

  // Extract cursor from Link header for pagination
  const linkHeader = res.headers.get("link") ?? "";
  const nextMatch  = linkHeader.match(/<[^>]*page_info=([^&>]+)[^>]*>;\s*rel="next"/);
  const nextPageInfo = nextMatch ? nextMatch[1] : null;

  const json = await res.json() as { products: ShopifyProduct[] };
  return { products: json.products, nextPageInfo };
}

/** Strip HTML tags from body_html for clean ingredient/description text */
function stripHtml(html: string | null): string | null {
  if (!html) return null;
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 2000);
}

export async function POST(req: NextRequest) {
  try {
    let body: { shop_domain?: string };
    try { body = await req.json(); } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const { shop_domain } = body;
    if (!shop_domain?.trim()) {
      return NextResponse.json({ ok: false, error: "shop_domain required" }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();
    const { data: { user }, error: authErr } = await db.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ ok: false, error: "Unauthenticated" }, { status: 401 });
    }

    // Load store credentials
    const { data: store, error: storeErr } = await db
      .from("shopify_stores")
      .select("access_token, currency")
      .eq("user_id", user.id)
      .eq("shop_domain", shop_domain.trim())
      .single();

    if (storeErr || !store) {
      return NextResponse.json(
        { ok: false, error: "Store not found. Connect it first via /api/shopify/connect." },
        { status: 404 },
      );
    }

    const { access_token, currency: storeCurrency } = store as { access_token: string; currency: string };

    // Fetch all products (cursor pagination)
    const allProducts: ShopifyProduct[] = [];
    let pageInfo: string | undefined;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { products, nextPageInfo } = await fetchProductsPage(
        shop_domain.trim(),
        access_token,
        pageInfo,
      );
      allProducts.push(...products);
      if (!nextPageInfo || products.length < PAGE_SIZE) break;
      pageInfo = nextPageInfo;
    }

    if (allProducts.length === 0) {
      return NextResponse.json({ ok: true, synced: 0, message: "No active products found" });
    }

    // Map to products_raw rows
    const rows = allProducts.map((p) => {
      const variant   = p.variants[0];
      const priceRaw  = variant?.price ? parseFloat(variant.price) : null;
      // Store price as integer cents if USD/EUR, or as-is integer for KRW
      const priceInt  = priceRaw != null ? Math.round(priceRaw * 100) : null;

      return {
        user_id:         user.id,
        source_url:      `https://${shop_domain}/products/${p.handle}`,
        source_name:     "shopify",
        external_id:     String(p.id),
        raw_name:        p.title,
        raw_brand:       p.vendor || null,
        raw_price:       priceInt,
        currency:        storeCurrency,
        raw_image:       p.images[0]?.src ?? null,
        raw_ingredients: stripHtml(p.body_html),
        status:          "scraped",
        scraped_at:      new Date().toISOString(),
      };
    });

    // Batch upsert in chunks of 50 to stay under Supabase limits
    const CHUNK = 50;
    let inserted = 0;

    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK);
      const { error: insertErr } = await db
        .from("products_raw")
        .upsert(chunk, { onConflict: "user_id,source_url", ignoreDuplicates: false });

      if (insertErr) {
        console.error("[shopify/sync] upsert error:", insertErr.message);
      } else {
        inserted += chunk.length;
      }
    }

    // Update synced_at + product_count on the store row
    await db
      .from("shopify_stores")
      .update({
        synced_at:     new Date().toISOString(),
        product_count: inserted,
        updated_at:    new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .eq("shop_domain", shop_domain.trim());

    return NextResponse.json({ ok: true, synced: inserted, total: allProducts.length });

  } catch (err) {
    console.error("[shopify/sync] Unexpected:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
