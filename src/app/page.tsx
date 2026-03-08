"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight, Cpu, Zap, Shield, Code, Database,
  Check, Mail, Globe, BarChart2, ChevronRight,
  RefreshCcw, Search, Layout,
} from "lucide-react";
import { AsciiFluid } from "@/components/ui/ascii-fluid";

/* ═══════════════════════════════════════════════════════════════
   BRAND SVG MARKS  (fill="currentColor" — colour set by parent)
═══════════════════════════════════════════════════════════════ */

function ShopifyMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M15.337 3.345c-.012-.09-.09-.157-.18-.157-.09 0-1.575-.045-1.575-.045s-1.057-1.057-1.17-1.17a.256.256 0 0 0-.203-.067l-.518.158C11.4 1.462 11.128.742 10.553.493A2.13 2.13 0 0 0 9.743.36c-.18 0-.36.045-.518.113-.202.09-.652.27-1.17.698C7.2 1.597 6.908.877 6.218 1.147l-.81.27C4.95.967 4.23.7 3.937.7 2.813.7 1.688 1.867 1.148 3.61L0 3.99c0 .045 0 8.46 0 8.46l9.743 1.71 4.095-1.013c.09 0 .18-.09.225-.18z"/>
    </svg>
  );
}

function ZendropMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M3 5h18v3.5L7.8 17H21v3H3v-3.5L16.2 8H3z"/>
    </svg>
  );
}

function TeemdropMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M3 4h18v4h-7v12h-4V8H3z"/>
      <path d="M12 13l-2.5 4.5h5z"/>
    </svg>
  );
}

function AutoDSMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
    </svg>
  );
}

function LemonSqueezeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <ellipse cx="12" cy="12" rx="9" ry="6.5" transform="rotate(-30 12 12)"/>
      <ellipse cx="12" cy="12" rx="4.5" ry="3" transform="rotate(-30 12 12)" opacity="0.35"/>
    </svg>
  );
}

function StripeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"/>
    </svg>
  );
}

function WiseMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M10.584 5.89L0 21.14h3.16l2.61-4.33 2.39 4.33H12L8.69 14.8l3.95-6.55-2.06-2.36zm2.84.97l-7.8 12.97h3.17l6.2-10.3-1.57-2.67zm4.44 0l-3.48 5.78 1.59 2.65 5.02-8.43H17.87z"/>
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DATA
═══════════════════════════════════════════════════════════════ */

/* Global Ecosystem partners — always-on brand colours */
const PARTNERS = [
  { name: "Shopify",       color: "#96bf47", Icon: ShopifyMark      },
  { name: "Zendrop",       color: "#7c3aed", Icon: ZendropMark      },
  { name: "Teemdrop",      color: "#f97316", Icon: TeemdropMark     },
  { name: "AutoDS",        color: "#0ea5e9", Icon: AutoDSMark       },
  { name: "Lemon Squeezy", color: "#fbbf24", Icon: LemonSqueezeMark },
  { name: "Stripe",        color: "#635bff", Icon: StripeMark       },
  { name: "Wise",          color: "#9fe870", Icon: WiseMark         },
] as const;

/* Partner badge — brand colour always visible, glows on hover */
function PartnerBadge({
  name, color, Icon,
}: { name: string; color: string; Icon: React.ComponentType<{ className?: string }> }) {
  const [on, setOn] = useState(false);
  return (
    <div
      className="flex items-center gap-1.5 cursor-default select-none"
      style={{
        color,
        opacity: on ? 1 : 0.55,
        filter: on ? `drop-shadow(0 0 8px ${color}66)` : "none",
        transition: "opacity 0.25s ease, filter 0.25s ease",
      }}
      onMouseEnter={() => setOn(true)}
      onMouseLeave={() => setOn(false)}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="text-[13px] font-semibold tracking-tight whitespace-nowrap">
        {name}
      </span>
    </div>
  );
}

const TECH = [
  {
    icon: Code,
    title: "Shopify Liquid Custom",
    sub: "테마 설계 최적화",
    desc: "전환율 중심의 커스텀 Liquid 컴포넌트 설계. 불필요한 앱 없이 순수 코드로 구현하는 초고속 스토어.",
    tag: "Theme Engineering",
    color: "blue",
  },
  {
    icon: Database,
    title: "AI Scraper & Rewriter",
    sub: "저작권 회피형 상품 자동 생성",
    desc: "실시간 DB 스크래핑 + LLM 기반 상품 설명 재작성 엔진. 저작권 리스크 없이 무제한 상품 자동 등록.",
    tag: "AI Automation",
    color: "purple",
  },
  {
    icon: Zap,
    title: "Independent OS",
    sub: "플랫폼 종속 탈피",
    desc: "Lemon Squeezy 통합 결제망 + 독립 도메인 커머스. 플랫폼 수수료·정책 변화에 흔들리지 않는 자립 생태계.",
    tag: "Commerce OS",
    color: "emerald",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: "Free",
    period: "",
    desc: "1인 셀러를 위한 무료 시작 플랜",
    features: [
      "기본 스토어 분석 대시보드",
      "월 50건 상품 스크래핑",
      "Liquid 템플릿 2종 제공",
      "커뮤니티 지원",
    ],
    cta: "무료로 시작하기",
    href: "/login",
    highlight: false,
  },
  {
    name: "Pro",
    price: "$79",
    period: "/mo",
    desc: "성장하는 셀러를 위한 풀 자동화",
    features: [
      "무제한 상품 스크래핑 & AI 재작성",
      "실시간 경쟁사 가격 모니터링",
      "Liquid 커스텀 컴포넌트 제공",
      "Lemon Squeezy 결제 통합",
      "우선 이메일 지원",
    ],
    cta: "Pro 시작하기",
    href: "/login",
    highlight: true,
  },
  {
    name: "Elite",
    price: "$199",
    period: "/mo",
    desc: "연 매출 1억+ 셀러를 위한 1:1 컨설팅",
    features: [
      "Pro 플랜 전체 포함",
      "1:1 Liquid 커스텀 컨설팅",
      "전담 AI 운영 아키텍처 설계",
      "월 4회 전략 미팅",
      "전용 Slack 채널 지원",
    ],
    cta: "Elite 문의하기",
    href: "mailto:contact@ntropics.com?subject=Elite 플랜 문의",
    highlight: false,
  },
];

type ColorKey = "blue" | "purple" | "emerald";

const COLOR_MAP: Record<ColorKey, { icon: string; border: string; bg: string; tag: string }> = {
  blue:    { icon: "text-blue-400",    border: "border-blue-500/20",    bg: "bg-blue-500/10",    tag: "bg-blue-500/10 text-blue-400 border-blue-500/20"    },
  purple:  { icon: "text-purple-400",  border: "border-purple-500/20",  bg: "bg-purple-500/10",  tag: "bg-purple-500/10 text-purple-400 border-purple-500/20"  },
  emerald: { icon: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/10", tag: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
};

/* ── Animated Octopus Logo ─────────────────────────────────────────
   Cute cartoon octopus inspired by the reference image.
   · Round body with two blinking eyes + kiss bubble
   · 8 tentacles waving independently (SVG animateTransform)
   · Whole body gently floats up/down
   · Orange → Rose → Red gradient (existing brand colours)
   ─────────────────────────────────────────────────────────────── */
function OpenClawLogo() {
  /* ── tentacle wave helper ───────────────────────────────────── */
  /* Each row: [path_d, pivot_x, pivot_y, deg_from, deg_to, dur, begin] */
  const tentacles: [string, number, number, number, number, number, string][] = [
    // T1 far-right  (curls upward at tip)
    ["M156,103 C170,110 184,128 180,146 C177,156 169,160 164,154",
      156, 103,  -9,  7, 2.1, "0s"],
    // T2 right
    ["M146,121 C158,133 166,158 162,176",
      146, 121,  -7,  8, 2.4, "0.25s"],
    // T3 centre-right
    ["M130,134 C132,150 128,170 122,190",
      130, 134,  -4,  5, 2.8, "0.45s"],
    // T4 just-right of centre
    ["M111,141 C111,158 108,176 106,196",
      111, 141,  -3,  4, 3.1, "0.15s"],
    // T5 just-left of centre
    ["M89,141 C89,158 90,176 92,196",
       89, 141,   3, -4, 3.1, "0.35s"],
    // T6 centre-left
    ["M70,134 C68,150 72,170 78,190",
       70, 134,   4, -5, 2.8, "0.55s"],
    // T7 left
    ["M54,121 C42,133 36,158 38,176",
       54, 121,   7, -8, 2.4, "0.7s"],
    // T8 far-left  (curls upward at tip)
    ["M44,103 C30,110 16,128 20,146 C23,156 31,160 36,154",
       44, 103,   9, -7, 2.1, "0.9s"],
  ];

  return (
    <div className="relative flex items-center justify-center mb-10">
      <svg
        width="80" height="86" viewBox="0 0 200 214"
        fill="none" xmlns="http://www.w3.org/2000/svg"
        aria-label="N-thropic octopus"
        style={{ overflow: "visible" }}
      >
        <defs>
          {/* Radial body gradient — lighter warm centre, deeper orange/red edge */}
          <radialGradient id="bodyGrad" cx="42%" cy="35%" r="65%">
            <stop offset="0%"   stopColor="#fdba74" />
            <stop offset="55%"  stopColor="#fb923c" />
            <stop offset="100%" stopColor="#f43f5e" />
          </radialGradient>

          {/* Vertical gradient for tentacles: orange at root → rose at tip */}
          <linearGradient id="tentGrad" x1="0" y1="0" x2="0" y2="214"
            gradientUnits="userSpaceOnUse">
            <stop offset="0%"   stopColor="#fb923c" />
            <stop offset="70%"  stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#e11d48" />
          </linearGradient>

          {/* Soft drop-shadow under body */}
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="6" stdDeviation="8"
              floodColor="#e11d48" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* ── Whole-body float: translates up 9px and back ─────── */}
        <g>
          <animateTransform
            attributeName="transform" type="translate"
            values="0,0; 0,-9; 0,0"
            dur="3.4s" repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.45 0 0.55 1; 0.45 0 0.55 1"
            keyTimes="0;0.5;1"
          />

          {/* ── 8 tentacles (rendered below body circle) ──────── */}
          {tentacles.map(([d, px, py, a1, a2, dur, begin], i) => (
            <g key={i}>
              <path
                d={d}
                stroke="url(#tentGrad)"
                strokeWidth="17"
                strokeLinecap="round"
                fill="none"
              />
              <animateTransform
                attributeName="transform" type="rotate"
                values={`${a1},${px},${py}; ${a2},${px},${py}; ${a1},${px},${py}`}
                dur={`${dur}s`}
                begin={begin}
                repeatCount="indefinite"
                calcMode="spline"
                keySplines="0.4 0 0.6 1; 0.4 0 0.6 1"
                keyTimes="0;0.5;1"
              />
            </g>
          ))}

          {/* ── Round body (sits on top of tentacle roots) ─────── */}
          <circle
            cx="100" cy="82" r="63"
            fill="url(#bodyGrad)"
            filter="url(#shadow)"
          />

          {/* ── Left eye — slightly larger, blinks every 5 s ───── */}
          <ellipse cx="77" cy="76" rx="9" ry="9" fill="#1a0606">
            <animate
              attributeName="ry"
              values="9;9;9;9;9;9;9;9;9;9;0.6;9"
              dur="5s" repeatCount="indefinite"
            />
          </ellipse>

          {/* ── Right eye ─────────────────────────────────────── */}
          <circle cx="113" cy="74" r="8" fill="#1a0606" />

          {/* ── Kiss / puff bubble (right cheek, like the image) ─ */}
          <circle cx="128" cy="91" r="6"
            fill="#f97316" stroke="#e05a0a" strokeWidth="1.5"
            opacity="0.85"
          />
        </g>
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════════════════ */
export default function Page() {
  return (
    <div className="min-h-screen text-slate-200 overflow-x-hidden"
         style={{ backgroundColor: "#050505" }}>

      <AsciiFluid />

      {/* ── NAV ─────────────────────────────────────────────────── */}
      <nav
        className="relative z-10 flex items-center justify-between px-8 h-14
                   border-b border-[#1f2937] backdrop-blur-sm"
        style={{ backgroundColor: "rgba(5,5,5,0.9)" }}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center
                         bg-blue-500/10 border border-blue-500/20">
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-200">N-thropic Korea</span>
        </div>

        <span className="absolute left-1/2 -translate-x-1/2 text-sm font-semibold
                         tracking-tight whitespace-nowrap text-slate-400 hidden md:block">
          플랫폼의 한계를 넘어, 글로벌 셀러를 위한 지능형 인프라를 구축합니다.
        </span>

        <div className="flex items-center gap-3 shrink-0">
          <Link href="/login"
            className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors">
            Sign in
          </Link>
          <Link href="/login"
            className="h-8 px-4 flex items-center gap-1.5 rounded-lg
                       bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors">
            Get Started <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </nav>

      {/* ── HERO ──────────────────────────────────────────────────── */}
      <section className="relative z-10 flex flex-col items-center text-center px-6 pt-32 pb-28">

        <OpenClawLogo />

        {/* 뱃지 */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full
                        border border-[#1f2937] bg-white/[0.02] mb-8">
          <Globe className="w-3 h-3 text-blue-400" />
          <span className="text-[11px] font-mono text-slate-500 tracking-wide">
            Global Shopify Commerce OS · Est. 2024
          </span>
        </div>

        {/* 헤드라인 */}
        <h1 className="text-6xl sm:text-7xl lg:text-8xl font-bold tracking-tighter leading-[1.04] mb-6">
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(135deg,#fdba74 0%,#fb923c 45%,#f97316 100%)" }}
          >
            Octo-
          </span>
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "linear-gradient(135deg,#f43f5e 0%,#e11d48 50%,#be123c 100%)" }}
          >
            Claw
          </span>
        </h1>

        <p className="text-lg text-slate-400 max-w-xl leading-relaxed mb-10">
          Shopify 상품을 AI가 자동으로 소싱·SEO 최적화·등록합니다.<br />
          <span className="text-slate-300 font-medium">1인 셀러가 연 매출 30억을 달성하는 방법.</span>
        </p>

        {/* CTA */}
        <div className="flex items-center gap-3">
          <Link href="/login"
            className="h-11 px-7 flex items-center gap-2 rounded-lg
                       bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors">
            무료로 시작하기 <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/dashboard"
            className="h-11 px-5 flex items-center gap-2 rounded-lg
                       border border-[#1f2937] bg-white/[0.02] hover:bg-white/[0.05]
                       text-sm font-medium text-slate-300 transition-colors">
            대시보드 보기
          </Link>
        </div>

        {/* 신뢰 지표 */}
        <div className="flex items-center gap-6 mt-10">
          {[
            { icon: BarChart2, text: "50K+ 상품 AI 자동화" },
            { icon: Shield,    text: "저작권 안전 엔진"    },
            { icon: Zap,       text: "Shopify 원클릭 동기화" },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-1.5">
              <Icon className="w-3.5 h-3.5 text-blue-400/70" />
              <span className="text-[11px] font-mono text-slate-600">{text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── GLOBAL ECOSYSTEM ─────────────────────────────────────── */}
      {/* Bridge between Hero and Mission — partner logo bar        */}
      <section className="relative z-10 border-t border-[#1f2937] px-8 py-12">
        <div className="max-w-5xl mx-auto flex flex-col items-center gap-6">

          {/* Caption */}
          <p
            className="text-[12px] font-mono text-white uppercase"
            style={{ letterSpacing: "0.32em" }}
          >
            Powered by Global Ecosystem
          </p>

          {/* Thin divider accent */}
          <div className="flex items-center gap-3 w-full max-w-xl">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#1f2937]" />
            <div className="w-1 h-1 rounded-full bg-[#1f2937]" />
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#1f2937]" />
          </div>

          {/* Partner logos */}
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            {PARTNERS.map(({ name, color, Icon }) => (
              <PartnerBadge key={name} name={name} color={color} Icon={Icon} />
            ))}
          </div>

          {/* Bottom thin divider */}
          <div className="flex items-center gap-3 w-full max-w-xl">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#1f2937]" />
            <div className="w-1 h-1 rounded-full bg-[#1f2937]" />
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#1f2937]" />
          </div>

        </div>
      </section>

      {/* ── INTELLIGENCE WORKFLOW ────────────────────────────────── */}
      <section className="relative z-10 border-t border-[#1f2937] px-8 py-20">
        <div className="max-w-5xl mx-auto">

          {/* Section header */}
          <div className="flex flex-col items-center text-center mb-14">
            <p className="text-[9px] font-mono text-slate-700 uppercase mb-4"
               style={{ letterSpacing: "0.3em" }}>
              How It Works
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold tracking-tight bg-clip-text text-transparent"
              style={{ backgroundImage: "linear-gradient(135deg,#fb923c 0%,#f43f5e 55%,#e11d48 100%)" }}
            >
              N-thropic Intelligence Workflow
            </h2>
            <p className="mt-3 text-sm text-slate-500 max-w-md">
              4단계 AI 자동화 파이프라인 — 데이터 추출부터 Shopify 배포까지 원클릭
            </p>
          </div>

          {/* 4-step cards + arrows */}
          <div className="flex flex-col lg:flex-row items-stretch gap-3">
            {[
              {
                step: "01",
                phase: "Extract",
                title: "Smart Scraper",
                desc: "올리브영 등 타겟 사이트의 상품·가격·이미지를 AI가 지능적으로 추출합니다.",
                icon: Search,
              },
              {
                step: "02",
                phase: "Transform",
                title: "AI Rewriter",
                desc: "수집된 정보를 저작권 리스크 없는 다국어 상세페이지로 LLM이 재창조합니다.",
                icon: Cpu,
              },
              {
                step: "03",
                phase: "Design",
                title: "Liquid Optimization",
                desc: "15년 노하우가 집약된 Liquid 코드 기반의 고전환율 테마를 자동 커스텀합니다.",
                icon: Layout,
              },
              {
                step: "04",
                phase: "Deploy",
                title: "Auto Sync",
                desc: "Shopify API를 통한 실시간 상품 등록 및 재고 동기화를 자동으로 완료합니다.",
                icon: RefreshCcw,
              },
            ].map(({ step, phase, title, desc, icon: Icon }, idx, arr) => (
              <React.Fragment key={step}>
                {/* Card */}
                <div
                  className="flex-1 relative rounded-2xl p-6 flex flex-col gap-4
                             transition-all duration-300
                             hover:border-orange-500/40 hover:shadow-[0_0_28px_rgba(251,146,60,0.10)]"
                  style={{
                    background: "rgba(255,255,255,0.02)",
                    backdropFilter: "blur(12px)",
                    border: "1px solid rgba(251,146,60,0.14)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
                  }}
                >
                  {/* Step badge */}
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[10px] font-mono font-bold bg-clip-text text-transparent"
                      style={{ backgroundImage: "linear-gradient(135deg,#fb923c,#e11d48)" }}
                    >
                      STEP {step}
                    </span>
                    <span
                      className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border"
                      style={{
                        color: "#fb923c",
                        borderColor: "rgba(251,146,60,0.25)",
                        background: "rgba(251,146,60,0.06)",
                        letterSpacing: "0.12em",
                      }}
                    >
                      {phase}
                    </span>
                  </div>

                  {/* Icon */}
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{
                      background: "rgba(251,146,60,0.08)",
                      border: "1px solid rgba(251,146,60,0.20)",
                    }}
                  >
                    <Icon
                      className="w-5 h-5"
                      style={{ color: idx < 2 ? "#fb923c" : "#f43f5e" }}
                    />
                  </div>

                  {/* Text */}
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-slate-200 mb-2">{title}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
                  </div>

                  {/* Bottom gradient line accent */}
                  <div
                    className="h-px w-full rounded-full mt-1"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(251,146,60,0.4) 0%, rgba(225,29,72,0.2) 60%, transparent 100%)",
                    }}
                  />
                </div>

                {/* Arrow connector (between cards) */}
                {idx < arr.length - 1 && (
                  <div className="hidden lg:flex items-center justify-center shrink-0 px-1">
                    <ChevronRight
                      className="w-5 h-5"
                      style={{ color: "rgba(251,146,60,0.35)" }}
                    />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

        </div>
      </section>

      {/* ── 01 MISSION ───────────────────────────────────────────── */}
      <section className="relative z-10 border-t border-[#1f2937] px-8 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-12">
            <span className="text-[10px] font-mono text-blue-400/60 tracking-widest uppercase">01</span>
            <div className="h-px flex-1 bg-[#1f2937]" />
            <span className="text-[10px] font-mono text-slate-600 tracking-widest uppercase">Mission</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-slate-100 mb-6">우리의 목적</h2>
              <p className="text-slate-400 leading-relaxed text-[15px] mb-8">
                1인 셀러가 가진 한계를 기술로 돌파합니다.
                플랫폼 수수료와 정책 변화에 흔들리지 않는
                <span className="text-slate-200"> 독립적 커머스 생태계</span>를 구축하고,
                AI와 자동화로 운영 부담 없이
                <span className="text-slate-200"> N-th의 무한한 확장성</span>을 제공합니다.
              </p>
              <div className="space-y-3">
                {[
                  "플랫폼 종속 없는 독립 커머스 인프라",
                  "1인 운영으로 연 매출 30억 달성 구조",
                  "저작권 리스크 없는 AI 상품 자동화",
                  "Shopify 전문 15년 경력 기반 설계",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <div className="w-4 h-4 rounded-full bg-blue-500/10 border border-blue-500/30
                                    flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-2.5 h-2.5 text-blue-400" />
                    </div>
                    <span className="text-sm text-slate-400">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl border border-[#1f2937] p-8"
              style={{
                background: "rgba(255,255,255,0.02)",
                backdropFilter: "blur(12px)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
              }}
            >
              <div className="space-y-6">
                {[
                  { label: "글로벌 스토어 운영",   value: "12+",  unit: "개국"  },
                  { label: "AI 자동화 상품",        value: "50K+", unit: "SKU"   },
                  { label: "평균 전환율 향상",      value: "3.2×", unit: "증가"  },
                  { label: "운영 비용 절감",        value: "78%",  unit: "감소"  },
                ].map(({ label, value, unit }) => (
                  <div key={label}
                    className="flex items-center justify-between border-b border-[#1f2937]
                               pb-6 last:border-0 last:pb-0">
                    <span className="text-sm text-slate-500">{label}</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-bold text-slate-100 tabular-nums">{value}</span>
                      <span className="text-xs font-mono text-slate-600">{unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 02 TECHNOLOGY ────────────────────────────────────────── */}
      <section className="relative z-10 border-t border-[#1f2937] px-8 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[10px] font-mono text-blue-400/60 tracking-widest uppercase">02</span>
            <div className="h-px flex-1 bg-[#1f2937]" />
            <span className="text-[10px] font-mono text-slate-600 tracking-widest uppercase">Technology</span>
          </div>
          <h2 className="text-4xl font-bold tracking-tight text-slate-100 mb-3">핵심 기술</h2>
          <p className="text-slate-500 text-sm mb-12 max-w-lg">
            15년 경력과 최신 AI 기술을 결합한 3개의 핵심 엔진
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {TECH.map((item) => {
              const c = COLOR_MAP[item.color as ColorKey];
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`rounded-2xl border ${c.border} p-6 flex flex-col gap-4`}
                  style={{
                    background: "rgba(255,255,255,0.02)",
                    backdropFilter: "blur(12px)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
                  }}
                >
                  <div className={`w-10 h-10 rounded-xl ${c.bg} border ${c.border}
                                   flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${c.icon}`} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-slate-200 mb-1">{item.title}</h3>
                    <p className="text-[11px] font-mono text-slate-600 mb-3">{item.sub}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                  <div className={`inline-flex items-center gap-1.5 self-start
                                   px-2 py-1 rounded-full text-[10px] font-mono border ${c.tag}`}>
                    <ChevronRight className="w-2.5 h-2.5" />
                    {item.tag}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 03 PRICING ───────────────────────────────────────────── */}
      <section className="relative z-10 border-t border-[#1f2937] px-8 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[10px] font-mono text-blue-400/60 tracking-widest uppercase">03</span>
            <div className="h-px flex-1 bg-[#1f2937]" />
            <span className="text-[10px] font-mono text-slate-600 tracking-widest uppercase">Pricing</span>
          </div>
          <h2 className="text-4xl font-bold tracking-tight text-slate-100 mb-3">서비스 플랜</h2>
          <p className="text-slate-500 text-sm mb-12">
            규모에 맞는 플랜을 선택하세요. 언제든지 업그레이드 가능합니다.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl flex flex-col
                            ${plan.highlight ? "border-2 border-blue-500/50" : "border border-[#1f2937]"}`}
                style={{
                  background: plan.highlight ? "rgba(59,130,246,0.04)" : "rgba(255,255,255,0.02)",
                  backdropFilter: "blur(12px)",
                  boxShadow: plan.highlight
                    ? "inset 0 1px 0 rgba(59,130,246,0.1), 0 0 40px rgba(59,130,246,0.06)"
                    : "inset 0 1px 0 rgba(255,255,255,0.03)",
                }}
              >
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="px-3 py-1 rounded-full text-[10px] font-mono font-semibold
                                     bg-blue-600 text-white tracking-wide">
                      MOST POPULAR
                    </span>
                  </div>
                )}

                <div className="p-6 border-b border-[#1f2937]">
                  <p className="text-[10px] font-mono text-slate-600 uppercase tracking-widest mb-2">
                    {plan.name}
                  </p>
                  <div className="flex items-baseline gap-1 mb-2">
                    <span className="text-4xl font-bold text-slate-100">{plan.price}</span>
                    {plan.period && (
                      <span className="text-sm text-slate-600 font-mono">{plan.period}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{plan.desc}</p>
                </div>

                <div className="p-6 flex-1 flex flex-col gap-4">
                  <ul className="space-y-3 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className={`w-3.5 h-3.5 shrink-0 mt-0.5
                                          ${plan.highlight ? "text-blue-400" : "text-emerald-400"}`} />
                        <span className="text-xs text-slate-400">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={plan.href}
                    className={`w-full h-10 flex items-center justify-center gap-2
                                rounded-lg text-sm font-medium transition-colors mt-4
                                ${plan.highlight
                                  ? "bg-blue-600 hover:bg-blue-500 text-white"
                                  : "border border-[#1f2937] bg-white/[0.02] hover:bg-white/[0.05] text-slate-300"}`}
                  >
                    {plan.cta} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────── */}
      <footer className="relative z-10 border-t border-[#1f2937] px-8 py-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start
                        sm:items-center justify-between gap-4">

          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-blue-400/50 shrink-0" />
              <span
                className="text-xs font-semibold bg-clip-text text-transparent"
                style={{ backgroundImage: "linear-gradient(90deg,#94a3b8,#f1f5f9,#94a3b8)" }}
              >
                (주)엔트로픽코리아
              </span>
              <span className="text-[10px] font-mono text-slate-700">N-thropic Korea Co., Ltd.</span>
            </div>
            <p className="text-[10px] font-mono text-slate-700 pl-5">
              주식회사 NTROPICS &nbsp;·&nbsp; All rights reserved
            </p>
          </div>

          <div className="hidden lg:flex flex-col items-center gap-1">
            <p className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">
              Technical Stack &amp; 15Y Career
            </p>
            <div className="flex items-center gap-2">
              {["Shopify Liquid Expert", "AI Architect", "Commerce OS"].map((t) => (
                <span key={t}
                  className="text-[9px] font-mono text-slate-700 border border-[#1f2937]
                             rounded px-1.5 py-px">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="mailto:contact@ntropics.com?subject=협력문의&body=안녕하세요%2C%20협력 관련하여 문의드립니다."
              className="inline-flex items-center gap-1.5 text-[11px] font-mono
                         text-slate-500 hover:text-blue-400 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              협력문의 이메일 보내기
            </a>

            {/* Divider */}
            <span className="text-slate-700">·</span>

            {/* Vercel — brand: white on dark */}
            <a
              href="https://vercel.com"
              target="_blank"
              rel="noopener noreferrer"
              className="opacity-80 hover:opacity-100 transition-opacity duration-200"
              aria-label="Vercel"
            >
              <svg width="16" height="14" viewBox="0 0 76 65" fill="#ffffff">
                <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
              </svg>
            </a>

            {/* GitHub — brand: #6e40c9 purple */}
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="opacity-80 hover:opacity-100 transition-opacity duration-200"
              aria-label="GitHub"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="#6e40c9">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>

    </div>
  );
}
