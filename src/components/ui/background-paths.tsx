"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────────────────────────
   FLOATING PATHS
   Renders N animated SVG diagonal bezier paths behind all content.
───────────────────────────────────────────────────────────────── */
function FloatingPaths({ position = 1 }: { position?: number }) {
  const COUNT = 32;

  return (
    <>
      {/* Per-component keyframes — no framer-motion needed */}
      <style>{`
        @keyframes fp-drift {
          0%   { stroke-dashoffset: 0; opacity: var(--fp-op0); }
          50%  { opacity: var(--fp-op1); }
          100% { stroke-dashoffset: var(--fp-len); opacity: var(--fp-op0); }
        }
      `}</style>

      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        {Array.from({ length: COUNT }, (_, i) => {
          const color  = `rgba(59, 130, 246, ${0.05 + i * 0.02})`;
          const width  = 0.4 + i * 0.04;
          const dur    = 18 + i * 1.1;
          const delay  = -(i * 0.7);
          const len    = 1800 + i * 30;

          /* Fan out from bottom-left to top-right, warped by position */
          const x0 = -200 + i * 18 * position;
          const y0 = 950  - i * 8;
          const cx = 720  + i * 4  * position;
          const cy = 450  - i * 6;
          const x1 = 1640 - i * 14 * position;
          const y1 = -50  + i * 10;
          const d  = `M${x0},${y0} Q${cx},${cy} ${x1},${y1}`;

          return (
            <path
              key={i}
              d={d}
              stroke={color}
              strokeWidth={width}
              fill="none"
              strokeDasharray={len}
              strokeDashoffset={0}
              strokeLinecap="round"
              style={{
                "--fp-op0": 0.3 + i * 0.015,
                "--fp-op1": 0.7 + i * 0.01,
                "--fp-len": len,
                animation: `fp-drift ${dur}s linear ${delay}s infinite`,
              } as React.CSSProperties}
            />
          );
        })}
      </svg>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────
   BACKGROUND PATHS PAGE
───────────────────────────────────────────────────────────────── */
interface BackgroundPathsProps {
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  className?: string;
}

export function BackgroundPaths({
  title    = "The Next-Gen OS for Solo-Entrepreneurs",
  subtitle = "Ship faster with an integrated task manager, action log, and deployment terminal — all in one developer-first workspace.",
  ctaLabel = "Get Started",
  ctaHref  = "/login",
  className,
}: BackgroundPathsProps) {
  return (
    <div
      className={cn(
        "relative min-h-screen w-full overflow-hidden flex items-center justify-center",
        className,
      )}
      style={{ backgroundColor: "#0a0a0a" }}
    >
      {/* ── Grid lines (same as globals.css body background) ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(59,130,246,0.05) 1px, transparent 1px)," +
            "linear-gradient(90deg, rgba(59,130,246,0.05) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      {/* ── Animated paths layer (above grid, below content) ── */}
      <div className="absolute inset-0">
        <FloatingPaths position={1} />
        <FloatingPaths position={-1} />
      </div>

      {/* ── Radial vignette so centre content pops ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% 50%, transparent 30%, #0a0a0a 100%)",
        }}
      />

      {/* ── Content ── */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl mx-auto">

        {/* Eyebrow */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full
                        border border-blue-500/20 bg-blue-500/5 mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          <span className="text-[11px] font-mono text-blue-400 tracking-wide">
            developer workspace · open beta
          </span>
        </div>

        {/* H1 — gradient from white → blue-100 → blue-400/80 */}
        <h1
          className={cn(
            "text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.08]",
            "bg-clip-text text-transparent",
          )}
          style={{
            backgroundImage:
              "linear-gradient(160deg, #ffffff 0%, #bfdbfe 55%, rgba(96,165,250,0.8) 100%)",
          }}
        >
          {title}
        </h1>

        {/* Subtitle */}
        {subtitle && (
          <p className="mt-6 text-base text-slate-400 max-w-xl leading-relaxed">
            {subtitle}
          </p>
        )}

        {/* CTA button */}
        <div className="mt-10">
          <Link
            href={ctaHref}
            className={cn(
              "inline-flex items-center gap-2.5",
              "h-12 px-8 rounded-xl",
              "bg-[#0d0d0d] hover:bg-[#111]",
              "text-slate-200 hover:text-white",
              "text-sm font-semibold",
              "border border-[#1f2937] hover:border-blue-500/40",
              "shadow-[0_0_15px_rgba(59,130,246,0.2)]",
              "hover:shadow-[0_0_30px_rgba(59,130,246,0.35)]",
              "transition-all duration-200",
            )}
          >
            {ctaLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Trust footnote */}
        <p className="mt-6 text-[11px] font-mono text-slate-600">
          No credit card · no password · no tracking
        </p>
      </div>
    </div>
  );
}

export default BackgroundPaths;
