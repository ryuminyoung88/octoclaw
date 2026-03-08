/**
 * POST /api/webhook/lemon-squeezy
 * ─────────────────────────────────────────────────────────────
 * Receives signed webhook events from Lemon Squeezy and updates
 * the user's subscription_status in Supabase.
 *
 * Handled events:
 *   • order_created        — one-time purchase completed
 *   • subscription_created — recurring subscription activated
 *
 * Security:
 *   Every request is verified against an HMAC-SHA256 signature
 *   using LEMON_SQUEEZY_WEBHOOK_SECRET before any DB write.
 *
 * Supabase setup required:
 *   CREATE TABLE IF NOT EXISTS profiles (
 *     id                  uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
 *     email               text,
 *     subscription_status text DEFAULT 'free',
 *     updated_at          timestamptz DEFAULT now()
 *   );
 *   ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
 * ─────────────────────────────────────────────────────────────
 */
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse }                from "next/server";
import { createClient }                from "@supabase/supabase-js";

/* ── Types ─────────────────────────────────────────────────── */
type LsEventName =
  | "order_created"
  | "order_refunded"
  | "subscription_created"
  | "subscription_updated"
  | "subscription_cancelled"
  | "subscription_expired"
  | string; // forward-compat

interface LsWebhookMeta {
  event_name:  LsEventName;
  test_mode?:  boolean;
  custom_data?: Record<string, string>; // data passed via checkoutData.custom
}

interface LsWebhookPayload {
  meta: LsWebhookMeta;
  data: {
    id: string;
    attributes: {
      user_email:          string;
      user_name?:          string;
      status?:             string;
      order_id?:           number;
      customer_id?:        number;
      first_order_item?: {
        variant_id?: number;
        product_name?: string;
      };
    };
  };
}

/* ── Helpers ───────────────────────────────────────────────── */

/**
 * Constant-time HMAC-SHA256 comparison.
 * Returns false instead of throwing if lengths differ.
 */
function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  try {
    const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
    return timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

/**
 * Supabase admin client — uses service_role key to bypass RLS.
 * ONLY used server-side; never exposed to the browser.
 */
function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "[webhook] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/* ── Route handler ─────────────────────────────────────────── */
export async function POST(request: Request) {
  /* 1 ── Read raw body (must happen before any .json() call) */
  const rawBody = await request.text();

  /* 2 ── Validate presence of required env var */
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook/ls] LEMON_SQUEEZY_WEBHOOK_SECRET is not set");
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  /* 3 ── Verify HMAC-SHA256 signature */
  const signature = request.headers.get("X-Signature") ?? "";
  if (!signature || !verifySignature(rawBody, signature, secret)) {
    console.warn("[webhook/ls] Invalid or missing signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  /* 4 ── Parse payload */
  let payload: LsWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const eventName  = payload.meta?.event_name;
  const customData = payload.meta?.custom_data ?? {};
  const attrs      = payload.data?.attributes   ?? {};

  console.log(`[webhook/ls] ${eventName} — test_mode: ${payload.meta?.test_mode ?? false}`);

  /* 5 ── Handle target events */
  const HANDLED: LsEventName[] = ["order_created", "subscription_created"];

  if (!HANDLED.includes(eventName)) {
    // Acknowledge unhandled events so LS doesn't retry them
    return NextResponse.json({ received: true, action: "ignored" });
  }

  /* 6 ── Resolve which user to update
          Priority:  custom_data.user_id  >  user_email  */
  const userId    = customData.user_id   ?? null;
  const userEmail = attrs.user_email     ?? null;

  if (!userId && !userEmail) {
    console.error("[webhook/ls] No user identifier in payload", payload.data?.id);
    return NextResponse.json({ error: "No user identifier" }, { status: 400 });
  }

  /* 7 ── Update profiles.subscription_status → 'pro' */
  try {
    const supabase = createAdminClient();

    const updatePayload = {
      subscription_status: "pro",
      updated_at:          new Date().toISOString(),
    };

    const { error } = userId
      ? await supabase.from("profiles").update(updatePayload).eq("id", userId)
      : await supabase.from("profiles").update(updatePayload).eq("email", userEmail!);

    if (error) {
      console.error("[webhook/ls] Supabase update error:", error.message);
      // Return 500 so Lemon Squeezy retries the delivery
      return NextResponse.json(
        { error: "Database update failed" },
        { status: 500 }
      );
    }

    console.log(
      `[webhook/ls] ✓ profiles.subscription_status → 'pro'`,
      userId ? `user_id=${userId}` : `email=${userEmail}`
    );
  } catch (err) {
    console.error("[webhook/ls] Unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  /* 8 ── Acknowledge */
  return NextResponse.json({ received: true, event: eventName });
}
