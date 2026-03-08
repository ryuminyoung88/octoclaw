/**
 * src/lib/ai.ts
 * Anthropic client + product-optimization core logic.
 *
 * Separated from the route handler so the same logic can be called
 * from Server Actions, background jobs, or tests without HTTP overhead.
 */

import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "crypto";
import type { UserSettings } from "@/app/actions/settings";

/* ── Client ──────────────────────────────────────────────────────── */

const apiKey = process.env.ANTHROPIC_API_KEY ?? "";

export const isMockAI =
  !apiKey || apiKey.includes("placeholder") || apiKey === "";

/** Lazily created — only instantiated when a real key is present */
const getClient = (() => {
  let client: Anthropic | null = null;
  return () => {
    if (isMockAI) return null;
    if (!client) client = new Anthropic({ apiKey });
    return client;
  };
})();

export const AI_MODEL = "claude-sonnet-4-6";

/* ── Types ───────────────────────────────────────────────────────── */

export interface RawProductContext {
  raw_name:        string | null;
  raw_brand:       string | null;
  raw_price:       number | null;   // KRW cost price
  raw_ingredients: string | null;
  source_url:      string;
}

/** Structured output Claude returns for each product */
export interface AIProductOutput {
  title:          string;         // optimized product title ≤ 80 chars
  description:    string;         // SEO description, 2–3 sentences
  tags:           string[];       // 3–8 tags
  selling_price:  number | null;  // suggested retail price
}

export interface OptimizeResult {
  output:          AIProductOutput;
  ai_model:        string;
  prompt_hash:     string;        // SHA-256 of prompt — used for cache dedup
  mock:            boolean;
}

/* ── Settings types re-exported for convenience ───────────────────── */

export interface PricingConfig {
  price_multiplier: number;   // e.g. 1.40
  margin_pct:       number;   // e.g. 40  (used in prompt instruction)
  currency_out:     string;   // e.g. "USD"
}

export const DEFAULT_PRICING: PricingConfig = {
  price_multiplier: 1.40,
  margin_pct:       40,
  currency_out:     "USD",
};

/* ── Data cleansing helpers ──────────────────────────────────────── */

/**
 * Apply blacklist + replace rules to a raw string.
 * Returns the cleaned string (or original if settings not provided).
 */
export function applyCleansingRules(
  text: string | null,
  settings: Pick<UserSettings, "blacklist_words" | "replace_rules">,
): string | null {
  if (!text) return text;

  let result = text;

  // 1. Replace rules first (order matters)
  for (const rule of settings.replace_rules ?? []) {
    if (rule.from) {
      result = result.split(rule.from).join(rule.to);
    }
  }

  // 2. Remove blacklist words
  for (const word of settings.blacklist_words ?? []) {
    if (word) {
      result = result.split(word).join("").trim();
    }
  }

  return result || null;
}

/* ── Prompt builder ──────────────────────────────────────────────── */

function buildPrompt(
  p: RawProductContext,
  settings: Partial<UserSettings> & PricingConfig,
): string {
  const suggestedPrice = p.raw_price != null
    ? Math.round(p.raw_price * settings.price_multiplier)
    : null;

  const targetMarketMap: Record<string, string> = {
    global:   "글로벌 (US/EU/AU 등 영어권)",
    korean:   "한국 (국내 소비자)",
    japanese: "일본 (일본어권)",
    european: "유럽 (EU 소비자)",
  };
  const storeStyleMap: Record<string, string> = {
    dropshipping: "드롭쉬핑 (가성비 / 실용)",
    luxury:       "럭셔리 / 프리미엄",
    budget:       "가성비 / 저가형",
    organic:      "유기농 / 자연주의",
  };

  const lines = [
    `상품명: ${p.raw_name ?? "(없음)"}`,
    `브랜드: ${p.raw_brand ?? "(없음)"}`,
    `원가: ${p.raw_price != null ? p.raw_price.toLocaleString() : "(없음)"}`,
    `성분: ${p.raw_ingredients ? p.raw_ingredients.slice(0, 400) : "(없음)"}`,
    `출처 URL: ${p.source_url}`,
    `목표 마진율: ${settings.margin_pct}% (배율 ×${settings.price_multiplier})`,
    `권장 판매가: ${suggestedPrice != null ? suggestedPrice.toLocaleString() + " " + settings.currency_out : "null"}`,
    `출력 통화: ${settings.currency_out}`,
  ];

  const brandSection = [
    settings.store_concept ? `스토어 컨셉: ${settings.store_concept}` : "",
    settings.brand_tags?.length
      ? `브랜드 키워드: ${settings.brand_tags.join(", ")}`
      : "",
    settings.target_market
      ? `타겟 시장: ${targetMarketMap[settings.target_market] ?? settings.target_market}`
      : "",
    settings.store_style
      ? `스토어 스타일: ${storeStyleMap[settings.store_style] ?? settings.store_style}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const brandBlock = brandSection
    ? `\n브랜드 전략:\n${brandSection}\n`
    : "";

  return `당신은 글로벌 Shopify 드롭쉬핑 스토어 전문 카피라이터입니다.
아래 Olive Young 스크랩 데이터를 바탕으로 상품을 최적화하세요.

${lines.join("\n")}${brandBlock}

아래 JSON 형식으로만 답하세요. 절대 다른 텍스트나 마크다운 블록을 포함하지 마세요.

{
  "title": "최적화된 영문 상품명 (80자 이내, SEO 키워드 포함)",
  "description": "구매를 유도하는 SEO 설명문 (영어, 2~3문장, 핵심 효능 중심)",
  "tags": ["tag1", "tag2"],
  "selling_price": <${settings.currency_out} 숫자 또는 null>
}

규칙:
- title: 브랜드명 + 핵심 기능 키워드 + 용량/스펙 포함. 과장 표현 금지.
- description: 피부 타입, 주요 성분 효능, 사용 시 기대 효과를 간결하게.
- tags: 피부 타입 / 성분 / 카테고리 / 브랜드 등 3~8개. 영문 위주.
- selling_price: 권장 판매가(${suggestedPrice != null ? suggestedPrice.toLocaleString() + " " + settings.currency_out : "원가 미확인으로 null"})를 그대로 사용하되, 시장 적합성 고려해 소폭 조정 가능. 원가 정보 없으면 null.`;
}

/* ── Core optimize function ──────────────────────────────────────── */

/**
 * Call Claude to optimize a single raw product.
 * Returns a mock result when ANTHROPIC_API_KEY is a placeholder.
 */
export async function optimizeProduct(
  product: RawProductContext,
  settings: Partial<UserSettings> & PricingConfig = DEFAULT_PRICING,
): Promise<OptimizeResult> {
  // Apply cleansing rules to raw product name before prompting
  const cleanedProduct: RawProductContext = {
    ...product,
    raw_name: applyCleansingRules(product.raw_name, {
      blacklist_words: settings.blacklist_words ?? [],
      replace_rules:   settings.replace_rules   ?? [],
    }),
  };

  const prompt     = buildPrompt(cleanedProduct, settings);
  const promptHash = createHash("sha256").update(prompt).digest("hex");

  /* ── Mock path ─────────────────────────────────────────────────── */
  if (isMockAI) {
    const mockOutput: AIProductOutput = {
      title:         `[MOCK] ${cleanedProduct.raw_name ?? "상품명 없음"}`,
      description:   "[MOCK] Anthropic API 키를 설정하면 실제 AI 설명이 생성됩니다.",
      tags:          ["mock", "placeholder"],
      selling_price: product.raw_price
        ? Math.round(product.raw_price * settings.price_multiplier)
        : null,
    };
    return { output: mockOutput, ai_model: "mock", prompt_hash: promptHash, mock: true };
  }

  /* ── Real path ─────────────────────────────────────────────────── */
  const client = getClient()!;

  const message = await client.messages.create({
    model:      AI_MODEL,
    max_tokens: 1024,
    messages: [
      { role: "user", content: prompt },
    ],
  });

  const raw = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  // Strip accidental markdown fences if Claude adds them
  const jsonStr = raw
    .replace(/^```(?:json)?/m, "")
    .replace(/```$/m, "")
    .trim();

  let parsed: AIProductOutput;
  try {
    parsed = JSON.parse(jsonStr) as AIProductOutput;
  } catch {
    throw new Error(`Claude returned non-JSON: ${raw.slice(0, 200)}`);
  }

  // Normalise field types
  parsed.tags          = Array.isArray(parsed.tags) ? parsed.tags : [];
  parsed.selling_price = typeof parsed.selling_price === "number"
    ? parsed.selling_price
    : null;

  return {
    output:      parsed,
    ai_model:    AI_MODEL,
    prompt_hash: promptHash,
    mock:        false,
  };
}

/* ── Batch helper ────────────────────────────────────────────────── */

export interface BatchOptimizeResult {
  raw_id:  string;
  result?: OptimizeResult;
  error?:  string;
}

/**
 * Optimize up to N products sequentially (avoids rate-limit bursts).
 * Each item is attempted independently — failures don't stop the batch.
 */
export async function optimizeProductsBatch(
  items: Array<{ raw_id: string; product: RawProductContext }>,
  opts?: { delayMs?: number; settings?: Partial<UserSettings> & PricingConfig },
): Promise<BatchOptimizeResult[]> {
  const delayMs  = opts?.delayMs  ?? 300;
  const settings = opts?.settings ?? DEFAULT_PRICING;
  const results: BatchOptimizeResult[] = [];

  for (const { raw_id, product } of items) {
    try {
      const result = await optimizeProduct(product, settings);
      results.push({ raw_id, result });
    } catch (err) {
      results.push({
        raw_id,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }

  return results;
}
