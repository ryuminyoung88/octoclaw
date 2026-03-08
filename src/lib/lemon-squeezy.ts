/**
 * src/lib/lemon-squeezy.ts
 * ─────────────────────────────────────────────────────────────
 * Initialises the Lemon Squeezy SDK for server-side use.
 *
 * ⚠️  SERVER-ONLY — never import this in "use client" components.
 *     LEMON_SQUEEZY_API_KEY must not be exposed to the browser.
 *
 * REQUIRED — add to .env.local:
 *
 *   LEMON_SQUEEZY_API_KEY=your_api_key_here
 *
 * Optional (needed for webhook verification):
 *
 *   LEMON_SQUEEZY_WEBHOOK_SECRET=your_webhook_secret_here
 *   LEMON_SQUEEZY_STORE_ID=your_numeric_store_id
 *
 * Where to find them:
 *   API key      → app.lemonsqueezy.com → Settings → API → New API key
 *   Webhook secret → Settings → Webhooks → (create webhook) → Signing secret
 *   Store ID     → Settings → Stores → your store row
 * ─────────────────────────────────────────────────────────────
 */
import { lemonSqueezySetup } from "@lemonsqueezy/lemonsqueezy.js";

/* ── Runtime guard ───────────────────────────────────────────
   Throws at module-load time so a missing key is immediately
   visible in the terminal rather than silently failing at the
   first API call.                                             */
const apiKey = process.env.LEMON_SQUEEZY_API_KEY;

if (!apiKey) {
  throw new Error(
    "[lemon-squeezy] LEMON_SQUEEZY_API_KEY is not set.\n" +
    "Add it to .env.local:\n" +
    "  LEMON_SQUEEZY_API_KEY=your_api_key_here\n" +
    "Get one at: https://app.lemonsqueezy.com/settings/api"
  );
}

/**
 * Call once at the top of any server-side file that uses the SDK.
 * lemonSqueezySetup() is idempotent — safe to call multiple times.
 *
 * Usage:
 *   import { configureLemonSqueezy } from "@/lib/lemon-squeezy";
 *   import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";
 *
 *   configureLemonSqueezy();
 *   const { data, error } = await createCheckout(storeId, variantId, { ... });
 */
export function configureLemonSqueezy() {
  lemonSqueezySetup({
    apiKey,
    onError(error) {
      console.error("[lemon-squeezy]", error);
    },
  });
}

/* Convenience: export env vars so callers don't reach into process.env */
export const LEMON_STORE_ID      = process.env.LEMON_SQUEEZY_STORE_ID      ?? "";
export const LEMON_WEBHOOK_SECRET = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET ?? "";
