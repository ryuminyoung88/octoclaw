"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check, Zap, ArrowRight, Loader2, AlertCircle,
  Package, Shield, Cpu, BarChart2,
} from "lucide-react";

/* ── Plan config ─────────────────────────────────────────────────
   After creating products in Stripe Dashboard, set env vars:
     STRIPE_PRICE_PRO=price_xxx
     STRIPE_PRICE_BUSINESS=price_xxx
   ─────────────────────────────────────────────────────────────── */
const PLANS = [
  {
    id:          "FREE",
    name:        "Starter",
    price:       "무료",
    period:      "",
    badge:       null,
    description: "시작하는 셀러를 위한 무료 플랜",
    features: [
      "Shopify 스토어 1개 연동",
      "월 50개 상품 AI 최적화",
      "기본 대시보드",
      "커뮤니티 지원",
    ],
    cta:         "무료 시작",
    href:        "/login",
    stripe:      false,
    featured:    false,
  },
  {
    id:          "PRO",
    name:        "Pro",
    price:       "$79",
    period:      "/ 월",
    badge:       "MOST POPULAR",
    description: "성장하는 셀러를 위한 풀 자동화",
    features: [
      "Shopify 스토어 무제한 연동",
      "월 2,000개 상품 AI 최적화",
      "AI 제목·설명·태그·판매가 생성",
      "Shopify 실시간 동기화",
      "우선 이메일 지원",
    ],
    cta:         "Pro 시작하기",
    href:        null,
    stripe:      true,
    featured:    true,
  },
  {
    id:          "BUSINESS",
    name:        "Business",
    price:       "$199",
    period:      "/ 월",
    badge:       null,
    description: "연 매출 1억+ 팀을 위한 엔터프라이즈",
    features: [
      "Pro 플랜 전체 포함",
      "무제한 상품 AI 처리",
      "Shopify 스토어 무제한",
      "1:1 전략 컨설팅 월 4회",
      "전용 Slack 채널 지원",
    ],
    cta:         "Business 시작하기",
    href:        null,
    stripe:      true,
    featured:    false,
  },
] as const;

/* ── Checkout button ──────────────────────────────────────────── */
function CheckoutButton({
  plan,
  featured,
}: {
  plan: typeof PLANS[number];
  featured: boolean;
}) {
  const [isPending, start] = useTransition();
  const [error, setError]  = useState<string | null>(null);

  const handleClick = () => {
    setError(null);
    start(async () => {
      try {
        const res  = await fetch("/api/stripe/checkout", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ plan: plan.id }),
        });
        const json = await res.json() as { ok: boolean; url?: string; error?: string };

        if (!json.ok || !json.url) {
          setError(json.error ?? "결제 페이지 생성 실패");
          return;
        }

        window.location.href = json.url;
      } catch {
        setError("네트워크 오류가 발생했습니다");
      }
    });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        onClick={handleClick}
        disabled={isPending}
        className={`w-full h-10 rounded-lg flex items-center justify-center gap-2
                    text-sm font-medium transition-all
                    disabled:opacity-40 disabled:cursor-not-allowed
                    ${featured
                      ? "bg-blue-600 hover:bg-blue-500 text-white"
                      : "border border-[#1f2937] text-slate-300 hover:bg-[#1a1a1a] hover:text-white"
                    }`}
      >
        {isPending
          ? <><Loader2 className="w-4 h-4 animate-spin" /> 처리 중…</>
          : <>{plan.cta} <ArrowRight className="w-4 h-4" /></>
        }
      </button>
      {error && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-red-500/10 border border-red-500/20">
          <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
          <p className="text-[10px] text-red-400">{error}</p>
        </div>
      )}
    </div>
  );
}

/* ── Plan Card ────────────────────────────────────────────────── */
function PlanCard({ plan }: { plan: typeof PLANS[number] }) {
  return (
    <div
      className={`relative flex flex-col rounded-xl border bg-[#0d0d0d] p-6 transition-shadow
                  ${plan.featured
                    ? "border-blue-500/50 shadow-[0_0_40px_-8px_rgba(59,130,246,0.18)]"
                    : "border-[#1f2937]"
                  }`}
    >
      {plan.badge && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold tracking-wide uppercase">
            <Zap className="w-2.5 h-2.5" /> {plan.badge}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="mb-4">
        <p className="text-[10px] font-mono text-slate-600 uppercase tracking-widest mb-1">{plan.name}</p>
        <div className="flex items-baseline gap-1 mb-1.5">
          <span className="text-3xl font-bold tracking-tight text-slate-100">{plan.price}</span>
          {plan.period && <span className="text-sm text-slate-500 font-mono">{plan.period}</span>}
        </div>
        <p className="text-xs text-slate-500">{plan.description}</p>
      </div>

      {/* Divider */}
      <div className="h-px bg-[#1f2937] mb-5" />

      {/* Features */}
      <ul className="flex-1 space-y-2.5 mb-6">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-xs text-slate-300">
            <Check className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${plan.featured ? "text-blue-400" : "text-emerald-400"}`} />
            {f}
          </li>
        ))}
      </ul>

      {/* CTA */}
      {plan.stripe ? (
        <CheckoutButton plan={plan} featured={plan.featured} />
      ) : (
        <Link
          href={plan.href!}
          className={`w-full h-10 rounded-lg flex items-center justify-center gap-2
                      text-sm font-medium transition-colors
                      border border-[#1f2937] text-slate-400 hover:text-slate-200 hover:bg-[#1a1a1a]`}
        >
          {plan.cta} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE
══════════════════════════════════════════════════════════════ */
export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-slate-200 flex flex-col items-center px-4 py-20">

      {/* Grid overlay */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "linear-gradient(#3b82f6 1px,transparent 1px)," +
            "linear-gradient(90deg,#3b82f6 1px,transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Header */}
      <div className="text-center mb-12 relative z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#1f2937]
                        bg-[#0d0d0d] text-[11px] font-mono text-slate-500 mb-6">
          <Cpu className="w-3 h-3 text-blue-400" />
          Powered by Stripe · 안전한 결제
        </div>
        <h1 className="text-4xl font-bold tracking-tight mb-3">서비스 플랜</h1>
        <p className="text-sm text-slate-500 max-w-sm">
          규모에 맞는 플랜을 선택하세요. 언제든지 변경 가능합니다.
        </p>
      </div>

      {/* Plan cards */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-4xl">
        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} />
        ))}
      </div>

      {/* Trust badges */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-6 mt-12">
        {[
          { icon: Shield,    text: "30일 환불 보장"     },
          { icon: Package,   text: "언제든지 취소 가능" },
          { icon: BarChart2, text: "월 단위 결제"        },
        ].map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
            <Icon className="w-3.5 h-3.5 text-slate-700" />
            {text}
          </div>
        ))}
      </div>

      <p className="relative z-10 mt-6 text-[10px] font-mono text-slate-700 text-center">
        결제는 Stripe를 통해 안전하게 처리됩니다.
      </p>
    </div>
  );
}
