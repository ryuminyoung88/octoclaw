/**
 * src/lib/supabase.ts
 * Browser-side Supabase client.
 * Uses real @supabase/supabase-js when env vars are configured,
 * falls back to a no-op mock for local development without Supabase.
 */

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

const url  = process.env.NEXT_PUBLIC_SUPABASE_URL  ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when placeholder / missing env vars are detected */
export const isMockMode =
  !url || url.includes("placeholder") || !anon || anon.includes("placeholder");

/* ── Real client (tree-shaken in mock mode) ────────────────── */
const realClient = isMockMode ? null : createSupabaseClient(url, anon);

/* ── Typed mock that matches the supabase-js surface ────────── */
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

const mockClient = {
  auth: {
    getUser:                async () => ({ data: { user: null }, error: null }),
    getSession:             async () => ({ data: { session: null }, error: null }),
    signInWithOtp:          async () => ({ data: {}, error: null }),
    signOut:                async () => ({ error: null }),
    exchangeCodeForSession: async () => ({ data: {}, error: null }),
    onAuthStateChange:      () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  from: (_table: string) => mockFrom(),
};

/* ── Exported singleton ──────────────────────────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const supabase = (realClient ?? mockClient) as any;

export function createClient() {
  return supabase;
}
