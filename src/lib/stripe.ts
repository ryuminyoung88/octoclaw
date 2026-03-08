/**
 * src/lib/stripe.ts
 * SERVER-ONLY — never import in "use client" components.
 *
 * Initialises the Stripe SDK and defines plan → price ID mapping.
 *
 * Required env vars (.env.local):
 *   STRIPE_SECRET_KEY=sk_live_... (or sk_test_...)
 *   STRIPE_WEBHOOK_SECRET=whsec_...
 *   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_... (or pk_test_...)
 *
 * Stripe Dashboard → Products:
 *   Create one Product per plan with a recurring Price.
 *   Copy the Price ID (price_xxx) into the map below.
 */

import Stripe from "stripe";

const secretKey = process.env.STRIPE_SECRET_KEY ?? "";

export const isStripeEnabled = Boolean(secretKey && !secretKey.includes("placeholder"));

export const stripe = isStripeEnabled
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ? new Stripe(secretKey, { apiVersion: "2026-02-25.clover" as any })
  : null;

export const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";

/* ── Plan → Stripe Price ID mapping ─────────────────────────────── */
export const PRICE_IDS = {
  PRO:      process.env.STRIPE_PRICE_PRO      ?? "",
  BUSINESS: process.env.STRIPE_PRICE_BUSINESS ?? "",
} as const;

export type StripePlan = keyof typeof PRICE_IDS;

export function getPriceId(plan: StripePlan): string {
  return PRICE_IDS[plan];
}

/* ── Billing interval label ──────────────────────────────────────── */
export function formatInterval(interval: string, count: number): string {
  if (interval === "month" && count === 1) return "/월";
  if (interval === "year"  && count === 1) return "/년";
  return `/${count} ${interval}`;
}
