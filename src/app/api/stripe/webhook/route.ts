/**
 * POST /api/stripe/webhook
 *
 * Receives Stripe webhook events and updates the Supabase profiles table.
 *
 * Events handled:
 *   checkout.session.completed       → activate subscription
 *   customer.subscription.updated    → sync tier & status
 *   customer.subscription.deleted    → downgrade to FREE
 *   invoice.payment_failed           → mark is_active = false
 *
 * Setup in Stripe Dashboard:
 *   Webhooks → Add endpoint → https://your-domain/api/stripe/webhook
 *   Events: checkout.session.completed, customer.subscription.updated,
 *           customer.subscription.deleted, invoice.payment_failed
 */

import { NextRequest, NextResponse } from "next/server";
import { stripe, isStripeEnabled, WEBHOOK_SECRET } from "@/lib/stripe";
import { createClient } from "@supabase/supabase-js";
import type Stripe from "stripe";

/* Use service-role client so webhooks bypass RLS */
function getServiceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, key, { auth: { persistSession: false } });
}

type Tier = "FREE" | "PRO" | "BUSINESS";

function planToTier(plan: string | undefined): Tier {
  if (plan === "PRO")      return "PRO";
  if (plan === "BUSINESS") return "BUSINESS";
  return "FREE";
}

async function updateProfile(
  userId: string,
  fields: {
    tier?:                   Tier;
    stripe_subscription_id?: string | null;
    subscription_ends_at?:   string | null;
    is_active?:              boolean;
  },
) {
  const db = getServiceDb();
  const { error } = await db
    .from("profiles")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (error) {
    console.error("[stripe/webhook] updateProfile error:", error.message);
  }
}

async function getUserIdByCustomer(customerId: string): Promise<string | null> {
  const db = getServiceDb();
  const { data } = await db
    .from("profiles")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .single();
  return data?.id ?? null;
}

/* ── Route handler ───────────────────────────────────────────────── */
export async function POST(req: NextRequest) {
  if (!isStripeEnabled || !stripe) {
    return NextResponse.json({ ok: false, error: "Stripe not configured" }, { status: 503 });
  }

  const body      = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, WEBHOOK_SECRET);
  } catch (err) {
    console.error("[stripe/webhook] Signature verification failed:", err);
    return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {

      /* ── Checkout completed → activate plan ──────────────────── */
      case "checkout.session.completed": {
        const session  = event.data.object as Stripe.Checkout.Session;
        const userId   = session.metadata?.supabase_user_id;
        const plan     = session.metadata?.plan;
        const subId    = typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id ?? null;

        if (!userId) break;

        await updateProfile(userId, {
          tier:                   planToTier(plan),
          stripe_subscription_id: subId,
          subscription_ends_at:   null,
          is_active:              true,
        });
        break;
      }

      /* ── Subscription updated (plan change, renewal) ─────────── */
      case "customer.subscription.updated": {
        const sub    = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id
          ?? await getUserIdByCustomer(sub.customer as string);

        if (!userId) break;

        const plan = sub.metadata?.plan;
        const active = sub.status === "active" || sub.status === "trialing";
        const endsAt = sub.cancel_at
          ? new Date(sub.cancel_at * 1000).toISOString()
          : null;

        await updateProfile(userId, {
          tier:                   planToTier(plan),
          stripe_subscription_id: sub.id,
          subscription_ends_at:   endsAt,
          is_active:              active,
        });
        break;
      }

      /* ── Subscription cancelled → downgrade to FREE ──────────── */
      case "customer.subscription.deleted": {
        const sub    = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id
          ?? await getUserIdByCustomer(sub.customer as string);

        if (!userId) break;

        await updateProfile(userId, {
          tier:                   "FREE",
          stripe_subscription_id: null,
          subscription_ends_at:   null,
          is_active:              true,
        });
        break;
      }

      /* ── Payment failed → flag account ──────────────────────── */
      case "invoice.payment_failed": {
        const invoice  = event.data.object as Stripe.Invoice;
        const custId   = typeof invoice.customer === "string"
          ? invoice.customer
          : invoice.customer?.id;

        if (!custId) break;
        const userId = await getUserIdByCustomer(custId);
        if (!userId) break;

        await updateProfile(userId, { is_active: false });
        break;
      }

      default:
        // Ignore unhandled event types
        break;
    }
  } catch (err) {
    console.error("[stripe/webhook] Handler error:", err);
    return NextResponse.json({ ok: false, error: "Handler error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, received: event.type });
}
