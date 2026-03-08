"use server";

import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";
import { configureLemonSqueezy, LEMON_STORE_ID } from "@/lib/lemon-squeezy";
import { createServerSupabaseClient }             from "@/lib/supabase-server";

export type CheckoutResult =
  | { url: string;   error?: never }
  | { error: string; url?: never  };

/**
 * generateCheckoutUrl
 * ─────────────────────────────────────────────────────────────
 * Server Action — called from the pricing page on button click.
 * Creates a Lemon Squeezy checkout session and returns the URL.
 *
 * @param variantId  The LS variant ID for the chosen plan.
 */
export async function generateCheckoutUrl(
  variantId: string
): Promise<CheckoutResult> {
  if (!variantId) {
    return { error: "No variant ID provided." };
  }

  // Initialise the SDK (idempotent — safe to call on every request)
  try {
    configureLemonSqueezy();
  } catch (err) {
    return { error: (err as Error).message };
  }

  // Optionally pre-fill the customer email from the current session
  let email: string | undefined;
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    email = user?.email ?? undefined;
  } catch {
    // Not authenticated — checkout still works without an email
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";

  const { data, error } = await createCheckout(
    LEMON_STORE_ID,
    variantId,
    {
      checkoutData: {
        ...(email ? { email } : {}),
      },
      checkoutOptions: {
        embed: false,        // set true to use Lemon.js overlay
        media:  true,
        logo:   true,
      },
      productOptions: {
        redirectUrl:          `${origin}/dashboard`,
        receiptButtonText:    "Go to Dashboard",
        receiptThankYouNote:  "Thank you! Your account has been upgraded.",
      },
    }
  );

  if (error) {
    console.error("[checkout]", error);
    return { error: error.message ?? "Failed to create checkout." };
  }

  const url = data?.data?.attributes?.url;
  if (!url) {
    return { error: "Lemon Squeezy returned no checkout URL." };
  }

  return { url };
}
