"use server";

import { createServerSupabaseClient } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

export interface ReplaceRule {
  from: string;
  to:   string;
}

export interface UserSettings {
  // 가격 정책
  price_multiplier: number;
  margin_pct:       number;
  currency_out:     string;
  // 브랜드 전략
  store_concept:  string;
  brand_tags:     string[];
  target_market:  "global" | "korean" | "japanese" | "european";
  store_style:    "dropshipping" | "luxury" | "budget" | "organic";
  // 데이터 클렌징
  blacklist_words: string[];
  replace_rules:   ReplaceRule[];
}

export const DEFAULT_SETTINGS: UserSettings = {
  price_multiplier: 1.40,
  margin_pct:       40,
  currency_out:     "USD",
  store_concept:    "",
  brand_tags:       [],
  target_market:    "global",
  store_style:      "dropshipping",
  blacklist_words:  [],
  replace_rules:    [],
};

export interface SettingsResult {
  ok:     boolean;
  data?:  UserSettings;
  error?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getDb(): Promise<any> {
  return createServerSupabaseClient();
}

async function getUserId(): Promise<string | null> {
  const db = await getDb();
  const { data } = await db.auth.getUser();
  return data?.user?.id ?? null;
}

/* ── read ─────────────────────────────────────────────────────────── */
export async function getUserSettings(): Promise<SettingsResult> {
  try {
    const db = await getDb();
    const userId = await getUserId();
    if (!userId) return { ok: true, data: DEFAULT_SETTINGS };

    const { data, error } = await db
      .from("user_settings")
      .select(
        "price_multiplier, margin_pct, currency_out, store_concept, brand_tags, target_market, store_style, blacklist_words, replace_rules"
      )
      .eq("user_id", userId)
      .single();

    if (error || !data) return { ok: true, data: DEFAULT_SETTINGS };

    return {
      ok: true,
      data: {
        price_multiplier: data.price_multiplier ?? DEFAULT_SETTINGS.price_multiplier,
        margin_pct:       data.margin_pct       ?? DEFAULT_SETTINGS.margin_pct,
        currency_out:     data.currency_out     ?? DEFAULT_SETTINGS.currency_out,
        store_concept:    data.store_concept    ?? DEFAULT_SETTINGS.store_concept,
        brand_tags:       data.brand_tags       ?? DEFAULT_SETTINGS.brand_tags,
        target_market:    data.target_market    ?? DEFAULT_SETTINGS.target_market,
        store_style:      data.store_style      ?? DEFAULT_SETTINGS.store_style,
        blacklist_words:  data.blacklist_words  ?? DEFAULT_SETTINGS.blacklist_words,
        replace_rules:    data.replace_rules    ?? DEFAULT_SETTINGS.replace_rules,
      },
    };
  } catch {
    return { ok: true, data: DEFAULT_SETTINGS };
  }
}

/* ── save ─────────────────────────────────────────────────────────── */
export async function saveUserSettings(
  input: Partial<UserSettings>,
): Promise<SettingsResult> {
  try {
    const db = await getDb();
    const userId = await getUserId();
    if (!userId) return { ok: false, error: "로그인이 필요합니다" };

    if (
      input.price_multiplier !== undefined &&
      (input.price_multiplier < 1.0 || input.price_multiplier > 10.0)
    ) {
      return { ok: false, error: "배율은 1.0 ~ 10.0 사이여야 합니다" };
    }
    if (
      input.margin_pct !== undefined &&
      (input.margin_pct < 0 || input.margin_pct > 90)
    ) {
      return { ok: false, error: "마진율은 0 ~ 90% 사이여야 합니다" };
    }

    const row = {
      user_id:          userId,
      price_multiplier: input.price_multiplier ?? DEFAULT_SETTINGS.price_multiplier,
      margin_pct:       input.margin_pct       ?? DEFAULT_SETTINGS.margin_pct,
      currency_out:     input.currency_out     ?? DEFAULT_SETTINGS.currency_out,
      store_concept:    input.store_concept    ?? DEFAULT_SETTINGS.store_concept,
      brand_tags:       input.brand_tags       ?? DEFAULT_SETTINGS.brand_tags,
      target_market:    input.target_market    ?? DEFAULT_SETTINGS.target_market,
      store_style:      input.store_style      ?? DEFAULT_SETTINGS.store_style,
      blacklist_words:  input.blacklist_words  ?? DEFAULT_SETTINGS.blacklist_words,
      replace_rules:    input.replace_rules    ?? DEFAULT_SETTINGS.replace_rules,
      updated_at:       new Date().toISOString(),
    };

    const { error } = await db
      .from("user_settings")
      .upsert(row, { onConflict: "user_id" });

    if (error) return { ok: false, error: error.message };

    revalidatePath("/dashboard/ai");
    return { ok: true, data: row as UserSettings };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "저장 실패" };
  }
}
