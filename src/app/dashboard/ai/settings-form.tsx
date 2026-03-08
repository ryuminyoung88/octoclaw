"use client";

import { useState, useTransition } from "react";
import {
  saveUserSettings,
  type UserSettings,
  type ReplaceRule,
} from "@/app/actions/settings";
import {
  Loader2, CheckCircle2, AlertCircle, ChevronDown,
  Plus, X, ArrowRight,
} from "lucide-react";

interface Props {
  initial: UserSettings;
}

/* ── TagInput ────────────────────────────────────────────────────── */
function TagInput({
  tags,
  onChange,
  placeholder,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}) {
  const [input, setInput] = useState("");

  function add() {
    const v = input.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput("");
  }

  function remove(tag: string) {
    onChange(tags.filter((t) => t !== tag));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="flex-1 h-8 px-2.5 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-500/50"
        />
        <button
          type="button"
          onClick={add}
          className="h-8 w-8 flex items-center justify-center bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1a1a1a] border border-[#2a2a2a] text-[10px] font-mono text-slate-400"
            >
              {tag}
              <button type="button" onClick={() => remove(tag)} className="text-slate-600 hover:text-red-400 transition-colors">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── ReplaceRulesEditor ──────────────────────────────────────────── */
function ReplaceRulesEditor({
  rules,
  onChange,
}: {
  rules: ReplaceRule[];
  onChange: (rules: ReplaceRule[]) => void;
}) {
  const [from, setFrom] = useState("");
  const [to,   setTo]   = useState("");

  function add() {
    if (!from.trim()) return;
    onChange([...rules, { from: from.trim(), to: to.trim() }]);
    setFrom(""); setTo("");
  }

  function remove(i: number) {
    onChange(rules.filter((_, idx) => idx !== i));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          placeholder="변경 전"
          className="flex-1 h-8 px-2.5 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-500/50"
        />
        <ArrowRight className="w-3.5 h-3.5 text-slate-700 shrink-0" />
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="변경 후 (빈칸=삭제)"
          className="flex-1 h-8 px-2.5 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-blue-500/50"
        />
        <button
          type="button"
          onClick={add}
          className="h-8 w-8 flex items-center justify-center bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg text-slate-400 hover:text-slate-200 transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
      {rules.length > 0 && (
        <div className="flex flex-col gap-1">
          {rules.map((rule, i) => (
            <div key={i} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0d0d0d] border border-[#1a1a1a]">
              <span className="text-[10px] font-mono text-slate-500 flex-1 truncate">{rule.from}</span>
              <ArrowRight className="w-3 h-3 text-slate-700 shrink-0" />
              <span className="text-[10px] font-mono text-slate-400 flex-1 truncate">{rule.to || "(삭제)"}</span>
              <button type="button" onClick={() => remove(i)} className="text-slate-700 hover:text-red-400 transition-colors">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Accordion section ───────────────────────────────────────────── */
function Section({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl bg-[#111] border border-[#222] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[#141414] transition-colors"
      >
        <div className="text-left">
          <p className="text-xs font-semibold text-slate-200">{title}</p>
          {subtitle && <p className="text-[10px] text-slate-600 mt-0.5">{subtitle}</p>}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-600 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 flex flex-col gap-4 border-t border-[#1a1a1a]">
          <div className="pt-3">{children}</div>
        </div>
      )}
    </div>
  );
}

/* ── Field label ─────────────────────────────────────────────────── */
function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-mono uppercase tracking-widest text-slate-600 mb-1.5">
      {children}
    </p>
  );
}

/* ── Main form ───────────────────────────────────────────────────── */
export function SettingsForm({ initial }: Props) {
  // ── 가격 정책
  const [multiplier, setMultiplier] = useState(initial.price_multiplier);
  const [currencyOut, setCurrencyOut] = useState(initial.currency_out);
  const marginPct = Math.round((multiplier - 1) * 100);

  // ── 브랜드 전략
  const [storeConcept,  setStoreConcept]  = useState(initial.store_concept);
  const [brandTags,     setBrandTags]     = useState<string[]>(initial.brand_tags);
  const [targetMarket,  setTargetMarket]  = useState(initial.target_market);
  const [storeStyle,    setStoreStyle]    = useState(initial.store_style);

  // ── 데이터 클렌징
  const [blacklistWords, setBlacklistWords] = useState<string[]>(initial.blacklist_words);
  const [replaceRules,   setReplaceRules]   = useState<ReplaceRule[]>(initial.replace_rules);

  // ── Status
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "ok" | "error">("idle");
  const [errMsg,  setErrMsg] = useState("");

  function handleMultiplierChange(val: string) {
    const n = parseFloat(val);
    if (!isNaN(n)) setMultiplier(Math.round(n * 100) / 100);
  }

  function handleSlider(val: string) {
    const m = parseInt(val);
    setMultiplier(Math.round((1 + m / 100) * 100) / 100);
  }

  function handleSave() {
    startTransition(async () => {
      setStatus("idle");
      const res = await saveUserSettings({
        price_multiplier: multiplier,
        margin_pct:       marginPct,
        currency_out:     currencyOut,
        store_concept:    storeConcept,
        brand_tags:       brandTags,
        target_market:    targetMarket,
        store_style:      storeStyle,
        blacklist_words:  blacklistWords,
        replace_rules:    replaceRules,
      });
      if (res.ok) {
        setStatus("ok");
        setTimeout(() => setStatus("idle"), 2500);
      } else {
        setStatus("error");
        setErrMsg(res.error ?? "저장 실패");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4 max-w-lg">

      {/* ── Section 1: 가격 정책 ─────────────────────────────────── */}
      <Section title="가격 정책" subtitle="판매가 계산 기준" defaultOpen>
        {/* Multiplier */}
        <div className="flex flex-col gap-3">
          <Label>가격 배율 (판매가 = 원가 × 배율)</Label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0} max={90} step={5}
              value={marginPct < 0 ? 0 : marginPct > 90 ? 90 : marginPct}
              onChange={(e) => handleSlider(e.target.value)}
              className="flex-1 accent-blue-500"
            />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 font-mono">×</span>
              <input
                type="number" min={1.0} max={10.0} step={0.05}
                value={multiplier}
                onChange={(e) => handleMultiplierChange(e.target.value)}
                className="w-20 h-8 px-2 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg text-xs font-mono text-slate-200 text-center focus:outline-none focus:border-blue-500/50"
              />
            </div>
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-700 -mt-1">
            <span>0%</span><span>45%</span><span>90%</span>
          </div>

          {/* Live preview */}
          <div className="grid grid-cols-3 gap-2 mt-1">
            {[10000, 30000, 50000].map((cost) => (
              <div key={cost} className="flex flex-col gap-0.5 px-2.5 py-2 rounded-lg bg-[#0d0d0d] border border-[#1a1a1a]">
                <p className="text-[9px] text-slate-700 font-mono">원가 {cost.toLocaleString()}원</p>
                <p className="text-[11px] text-emerald-400 font-mono font-semibold">
                  {Math.round(cost * multiplier).toLocaleString()}원
                </p>
                <p className="text-[9px] text-slate-600 font-mono">
                  마진 {marginPct}%
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Currency */}
        <div className="mt-4">
          <Label>출력 통화</Label>
          <div className="flex gap-2">
            {["USD", "KRW", "JPY", "EUR"].map((cur) => (
              <button
                key={cur} type="button"
                onClick={() => setCurrencyOut(cur)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-mono border transition-all ${
                  currencyOut === cur
                    ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                    : "border-[#2a2a2a] text-slate-500 hover:text-slate-300 hover:border-[#3a3a3a]"
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>
      </Section>

      {/* ── Section 2: 브랜드 전략 ───────────────────────────────── */}
      <Section title="브랜드 전략" subtitle="AI 프롬프트에 반영되는 스토어 정체성">

        {/* Store concept */}
        <div>
          <Label>스토어 컨셉</Label>
          <textarea
            value={storeConcept}
            onChange={(e) => setStoreConcept(e.target.value)}
            rows={2}
            placeholder="예: 민감성 피부를 위한 클린뷰티 전문 스토어"
            className="w-full px-3 py-2 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg text-xs text-slate-200 placeholder:text-slate-700 resize-none focus:outline-none focus:border-blue-500/50"
          />
        </div>

        {/* Brand tags */}
        <div>
          <Label>브랜드 키워드</Label>
          <TagInput
            tags={brandTags}
            onChange={setBrandTags}
            placeholder="키워드 입력 후 Enter (예: vegan, cruelty-free)"
          />
        </div>

        {/* Target market */}
        <div>
          <Label>타겟 시장</Label>
          <div className="flex flex-wrap gap-2">
            {(["global", "korean", "japanese", "european"] as const).map((m) => {
              const labels: Record<string, string> = {
                global: "글로벌", korean: "한국", japanese: "일본", european: "유럽",
              };
              return (
                <button
                  key={m} type="button"
                  onClick={() => setTargetMarket(m)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono border transition-all ${
                    targetMarket === m
                      ? "bg-violet-500/10 border-violet-500/30 text-violet-300"
                      : "border-[#2a2a2a] text-slate-500 hover:text-slate-300 hover:border-[#3a3a3a]"
                  }`}
                >
                  {labels[m]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Store style */}
        <div>
          <Label>스토어 스타일</Label>
          <div className="flex flex-wrap gap-2">
            {(["dropshipping", "luxury", "budget", "organic"] as const).map((s) => {
              const labels: Record<string, string> = {
                dropshipping: "드롭쉬핑", luxury: "럭셔리", budget: "가성비", organic: "유기농",
              };
              return (
                <button
                  key={s} type="button"
                  onClick={() => setStoreStyle(s)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono border transition-all ${
                    storeStyle === s
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "border-[#2a2a2a] text-slate-500 hover:text-slate-300 hover:border-[#3a3a3a]"
                  }`}
                >
                  {labels[s]}
                </button>
              );
            })}
          </div>
        </div>
      </Section>

      {/* ── Section 3: 데이터 클렌징 ─────────────────────────────── */}
      <Section title="데이터 클렌징" subtitle="상품명에서 제거/치환할 단어 설정">

        {/* Blacklist */}
        <div>
          <Label>블랙리스트 단어 (상품명에서 제거)</Label>
          <TagInput
            tags={blacklistWords}
            onChange={setBlacklistWords}
            placeholder="단어 입력 후 Enter (예: 사은품, 증정)"
          />
        </div>

        {/* Replace rules */}
        <div>
          <Label>치환 규칙</Label>
          <ReplaceRulesEditor rules={replaceRules} onChange={setReplaceRules} />
        </div>
      </Section>

      {/* ── Save ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="h-9 px-5 flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg text-xs font-medium text-white transition-colors"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          {isPending ? "저장 중..." : "설정 저장"}
        </button>

        {status === "ok" && (
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" /> 저장됨
          </span>
        )}
        {status === "error" && (
          <span className="flex items-center gap-1.5 text-[11px] text-red-400">
            <AlertCircle className="w-3.5 h-3.5" /> {errMsg}
          </span>
        )}
      </div>
    </div>
  );
}
