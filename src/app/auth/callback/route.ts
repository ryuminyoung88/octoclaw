/**
 * GET /auth/callback
 * ─────────────────────────────────────────────────────────────
 * Supabase redirects here after the user clicks a magic link.
 * Exchanges the one-time `code` for a session, stores it in
 * cookies, then sends the user to their intended destination.
 * ─────────────────────────────────────────────────────────────
 */
import { NextResponse }               from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard"; // honour ?next=

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  // Code missing or exchange failed — back to login with an error flag.
  return NextResponse.redirect(
    new URL("/login?error=auth_failed", origin)
  );
}
