/**
 * POST /api/shopify/connect
 *
 * Validates and saves Shopify store credentials.
 * Tests the connection by fetching shop info from the Admin API.
 *
 * Body: { shop_domain: string, access_token: string }
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

const SHOPIFY_API_VERSION = "2024-10";

async function fetchShopInfo(domain: string, token: string) {
  const url = `https://${domain}/admin/api/${SHOPIFY_API_VERSION}/shop.json`;
  const res = await fetch(url, {
    headers: {
      "X-Shopify-Access-Token": token,
      "Content-Type": "application/json",
    },
    next: { revalidate: 0 },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify API error ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = await res.json() as { shop: { name: string; currency: string; domain: string } };
  return json.shop;
}

function normalizeDomain(raw: string): string {
  // Strip protocol, whitespace, trailing slash
  return raw.trim().replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
}

export async function POST(req: NextRequest) {
  try {
    let body: { shop_domain?: string; access_token?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const { shop_domain: rawDomain, access_token } = body;

    if (!rawDomain?.trim() || !access_token?.trim()) {
      return NextResponse.json(
        { ok: false, error: "shop_domain and access_token are required" },
        { status: 400 },
      );
    }

    const shop_domain = normalizeDomain(rawDomain);

    if (!shop_domain.includes(".myshopify.com") && !shop_domain.includes(".")) {
      return NextResponse.json(
        { ok: false, error: "shop_domain must be a valid Shopify domain (e.g. mystore.myshopify.com)" },
        { status: 400 },
      );
    }

    // Verify credentials by fetching shop info
    let shop: { name: string; currency: string };
    try {
      shop = await fetchShopInfo(shop_domain, access_token.trim());
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: `연결 실패: ${err instanceof Error ? err.message : "Unknown error"}` },
        { status: 422 },
      );
    }

    // Persist to DB
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();
    const { data: { user }, error: authErr } = await db.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ ok: false, error: "Unauthenticated" }, { status: 401 });
    }

    const { error: upsertErr } = await db
      .from("shopify_stores")
      .upsert(
        {
          user_id:      user.id,
          shop_domain,
          access_token: access_token.trim(),
          store_name:   shop.name,
          currency:     shop.currency,
          updated_at:   new Date().toISOString(),
        },
        { onConflict: "user_id,shop_domain" },
      );

    if (upsertErr) {
      console.error("[shopify/connect] DB error:", upsertErr.message);
      return NextResponse.json({ ok: false, error: upsertErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      store: { shop_domain, name: shop.name, currency: shop.currency },
    });

  } catch (err) {
    console.error("[shopify/connect] Unexpected:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
