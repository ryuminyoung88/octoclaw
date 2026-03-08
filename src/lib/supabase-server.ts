/**
 * src/lib/supabase-server.ts
 * Server-side Supabase client (uses service-role key for trusted writes).
 * Falls back to mock when env vars are placeholders.
 */

import { createClient } from "@supabase/supabase-js";

const url         = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const anon        = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const isMock =
  !url ||
  url.includes("placeholder") ||
  (!anon && (!serviceRole || serviceRole.includes("your-service-role")));

/* ── Typed mock ──────────────────────────────────────────────── */
const mockFrom = () => ({
  select:  (_cols?: string) => Promise.resolve({ data: [] as unknown[], error: null }),
  insert:  (_rows: unknown) => Promise.resolve({ data: [] as unknown[], error: null }),
  update:  (_vals: unknown) => Promise.resolve({ data: [] as unknown[], error: null }),
  delete:  ()              => Promise.resolve({ data: [] as unknown[], error: null }),
  upsert:  (_rows: unknown) => Promise.resolve({ data: [] as unknown[], error: null }),
  eq:      (_col: string, _val: unknown) => ({
    select:  () => Promise.resolve({ data: [] as unknown[], error: null }),
    single:  () => Promise.resolve({ data: null, error: null }),
  }),
  single:  () => Promise.resolve({ data: null, error: null }),
  order:   () => Promise.resolve({ data: [] as unknown[], error: null }),
  limit:   () => Promise.resolve({ data: [] as unknown[], error: null }),
});

const mockServerClient = {
  auth: {
    getUser:                async () => ({ data: { user: null }, error: null }),
    getSession:             async () => ({ data: { session: null }, error: null }),
    exchangeCodeForSession: async (_code: string) => ({ data: { session: null }, error: null }),
  },
  from: (_table: string) => mockFrom(),
};

/* ── Factory used by API routes ──────────────────────────────── */
export async function createServerSupabaseClient() {
  if (isMock) return mockServerClient;

  // Service-role key bypasses RLS — use anon key as fallback when not set
  const key = serviceRole && !serviceRole.includes("your-service-role") ? serviceRole : anon;
  return createClient(url, key, {
    auth: { persistSession: false },
  });
}

/** Convenience re-export for one-liner usage in route handlers */
export async function getServerClient() {
  return createServerSupabaseClient();
}
