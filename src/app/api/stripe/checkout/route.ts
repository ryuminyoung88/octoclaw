/**
 * POST /api/stripe/checkout
 *
 * Creates a Stripe Checkout Session for a subscription plan.
 * Redirects the user to Stripe's hosted checkout page.
 *
 * Body: { plan: "PRO" | "BUSINESS" }
 *
 * Flow:
 *   1. Verify user is authenticated
 *   2. Get or create Stripe Customer linked to user
 *   3. Create Checkout Session with the correct Price
 *   4. Return { url } — client redirects to it
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { stripe, isStripeEnabled, getPriceId, type StripePlan } from "@/lib/stripe";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

export async function POST(req: NextRequest) {
  if (!isStripeEnabled || !stripe) {
    return NextResponse.json(
      { ok: false, error: "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local." },
      { status: 503 },
    );
  }

  try {
    let body: { plan?: string };
    try { body = await req.json(); } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const plan = body.plan as StripePlan | undefined;
    if (!plan || !["PRO", "BUSINESS"].includes(plan)) {
      return NextResponse.json(
        { ok: false, error: "plan must be 'PRO' or 'BUSINESS'" },
        { status: 400 },
      );
    }

    const priceId = getPriceId(plan);
    if (!priceId) {
      return NextResponse.json(
        { ok: false, error: `Stripe price ID not configured for plan: ${plan}` },
        { status: 503 },
      );
    }

    // Auth
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db: any = await createServerSupabaseClient();
    const { data: { user }, error: authErr } = await db.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ ok: false, error: "Unauthenticated" }, { status: 401 });
    }

    // Fetch profile for existing stripe_customer_id
    const { data: profile } = await db
      .from("profiles")
      .select("stripe_customer_id, email")
      .eq("id", user.id)
      .single();

    let customerId: string | undefined = profile?.stripe_customer_id ?? undefined;

    // Create Stripe Customer if none exists
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? profile?.email ?? undefined,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;

      // Save customer ID
      await db
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id);
    }

    // Create Checkout Session
    const session = await stripe.checkout.sessions.create({
      customer:   customerId,
      mode:       "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${APP_URL}/dashboard?checkout=success&plan=${plan.toLowerCase()}`,
      cancel_url:  `${APP_URL}/pricing?checkout=cancelled`,
      metadata: {
        supabase_user_id: user.id,
        plan,
      },
      subscription_data: {
        metadata: { supabase_user_id: user.id, plan },
      },
      allow_promotion_codes: true,
      billing_address_collection: "auto",
    });

    return NextResponse.json({ ok: true, url: session.url });

  } catch (err) {
    console.error("[stripe/checkout]", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
