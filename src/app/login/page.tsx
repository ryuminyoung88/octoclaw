"use client";

import { useState, useEffect } from "react";
import { Cpu, Mail, ArrowRight, Loader2, CheckCircle2, AlertCircle, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────── */
type Stage = "idle" | "loading" | "sent" | "error";

/* ── Boot lines — terminal animation on mount ───────────────── */
const BOOT: string[] = [
  "booting auth service…",
  "loading encryption module…",
  "connecting to supabase…",
  "ready.",
];

/* ══════════════════════════════════════════════════════════════
   PAGE
══════════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState("");
  const [bootIdx, setBootIdx] = useState(0);

  /* Staggered boot animation */
  useEffect(() => {
    if (bootIdx >= BOOT.length) return;
    const t = setTimeout(
      () => setBootIdx((i) => i + 1),
      300 + bootIdx * 90
    );
    return () => clearTimeout(t);
  }, [bootIdx]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setStage("loading");
    setError("");

    try {
      /* Lazy-import so the runtime guard only fires client-side */
      const { createClient } = await import("@/lib/supabase");
      const sb = createClient();

      const { error: sbError } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback`
              : "/auth/callback",
          shouldCreateUser: true,
        },
      });

      if (sbError) throw sbError;
      setStage("sent");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setStage("error");
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center px-4">

      {/* Subtle grid */}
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

      {/* ── Card ─────────────────────────────────────────────── */}
      <div className="relative w-full max-w-[360px] rounded-xl bg-[#0d0d0d] border border-[#1f2937] shadow-[0_0_80px_-20px_rgba(59,130,246,0.12)]">

        {/* ── Card header ── */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-[#1f2937]">
          <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold tracking-tight leading-none">WorkOS</p>
            <p className="text-[10px] font-mono text-slate-500 mt-0.5">developer workspace</p>
          </div>
          {/* Traffic lights */}
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1f2937]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#1f2937]" />
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500/30" />
          </div>
        </div>

        {/* ── Boot terminal ── */}
        <div className="px-6 pt-5 pb-4 border-b border-[#1f2937]">
          <div className="flex items-center gap-2 mb-2.5">
            <Terminal className="w-3 h-3 text-blue-400" />
            <span className="text-[10px] font-mono text-slate-600">auth.init</span>
          </div>
          <div className="space-y-0.5 min-h-[68px]" aria-live="polite">
            {BOOT.slice(0, bootIdx).map((line, i) => (
              <div key={i} className="flex gap-2 text-[11px] font-mono">
                <span className="text-blue-600 select-none">$</span>
                <span className={i === bootIdx - 1 ? "text-blue-300" : "text-slate-600"}>
                  {line}
                </span>
              </div>
            ))}
            {bootIdx < BOOT.length && (
              <div className="flex gap-2 text-[11px] font-mono">
                <span className="text-blue-600 select-none">$</span>
                <span className="text-blue-400 animate-pulse">▊</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Form area ── */}
        <div className="px-6 py-5 space-y-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              Sign in to your workspace
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Enter your email and we&apos;ll send a magic link — no password needed.
            </p>
          </div>

          {stage === "sent" ? (
            /* ── Success ── */
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-sm font-medium text-emerald-300">Check your inbox</span>
              </div>
              <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
                Magic link sent to{" "}
                <span className="text-slate-200">{email}</span>
                <br />
                Expires in 10 minutes.
              </p>
              <button
                onClick={() => { setStage("idle"); setEmail(""); }}
                className="text-[11px] font-mono text-blue-400 hover:text-blue-300 transition-colors pt-0.5"
              >
                ← use a different email
              </button>
            </div>
          ) : (
            /* ── Form ── */
            <form onSubmit={handleSubmit} className="space-y-3">

              {/* Error banner */}
              {stage === "error" && error && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2.5">
                  <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] font-mono text-red-300 leading-relaxed">{error}</p>
                </div>
              )}

              {/* Email input */}
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoFocus
                  autoComplete="email"
                  className={cn(
                    "w-full h-10 pl-9 pr-4 rounded-lg text-sm font-mono",
                    "bg-[#111] border border-[#1f2937] text-slate-200",
                    "placeholder:text-slate-600 outline-none transition-all",
                    "focus:border-blue-500/50 focus:shadow-[0_0_0_3px_rgba(59,130,246,0.07)]"
                  )}
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={stage === "loading" || !email.trim()}
                className={cn(
                  "w-full h-10 rounded-lg flex items-center justify-center gap-2",
                  "text-sm font-medium transition-all select-none",
                  "bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white",
                  "disabled:opacity-40 disabled:cursor-not-allowed",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                )}
              >
                {stage === "loading" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    Send Magic Link
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* ── Card footer ── */}
        <div className="flex items-center gap-2 px-6 py-3 border-t border-[#1f2937]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-[10px] font-mono text-slate-600">
            supabase auth · passwordless
          </span>
          <span className="ml-auto text-[10px] font-mono text-slate-700">v0.1</span>
        </div>
      </div>

      {/* Footnote */}
      <p className="mt-5 text-[10px] font-mono text-slate-700 text-center">
        No password stored · no tracking · no cookies without consent
      </p>
    </div>
  );
}
