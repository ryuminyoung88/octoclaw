"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Store, Plus, X, Loader2, RefreshCw, CheckCircle2 } from "lucide-react";

/* ── Connect modal ───────────────────────────────────────────── */
function ConnectModal({ onClose }: { onClose: () => void }) {
  const [domain, setDomain]   = useState("");
  const [token, setToken]     = useState("");
  const [error, setError]     = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, start]    = useTransition();
  const router                = useRouter();

  const handleConnect = () => {
    setError(null);
    start(async () => {
      try {
        const res  = await fetch("/api/shopify/connect", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ shop_domain: domain, access_token: token }),
        });
        const json = await res.json() as { ok: boolean; error?: string; store?: { name: string } };

        if (!json.ok) {
          setError(json.error ?? "연결 실패");
          return;
        }

        setSuccess(true);
        router.refresh();
        setTimeout(onClose, 1200);
      } catch {
        setError("네트워크 오류가 발생했습니다");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-[420px] bg-[#111] border border-[#2a2a2a] rounded-2xl shadow-2xl p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-green-500/10 border border-green-500/20">
              <Store className="w-3.5 h-3.5 text-green-400" />
            </div>
            <h2 className="text-sm font-semibold text-slate-200">Shopify 스토어 연동</h2>
          </div>
          <button onClick={onClose} className="text-slate-600 hover:text-slate-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {success ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle2 className="w-10 h-10 text-emerald-400" />
            <p className="text-sm text-emerald-300 font-medium">연결 성공!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Domain */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
                스토어 도메인
              </label>
              <input
                type="text"
                placeholder="my-store.myshopify.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg
                           text-sm text-slate-200 placeholder-slate-600
                           focus:outline-none focus:border-green-500/50 focus:ring-1 focus:ring-green-500/20
                           font-mono transition-colors"
              />
            </div>

            {/* Token */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
                Admin API 액세스 토큰
              </label>
              <input
                type="password"
                placeholder="shpat_xxxxxxxxxxxxxxxxxxxx"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg
                           text-sm text-slate-200 placeholder-slate-600
                           focus:outline-none focus:border-green-500/50 focus:ring-1 focus:ring-green-500/20
                           font-mono transition-colors"
              />
              <p className="text-[10px] text-slate-600">
                Shopify Admin → Settings → Apps and sales channels → Develop apps → API credentials
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                <p className="text-xs text-red-400">{error}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-[#2a2a2a] text-sm text-slate-500 hover:text-slate-300 hover:border-[#3a3a3a] transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleConnect}
                disabled={isPending || !domain.trim() || !token.trim()}
                className="flex-1 py-2.5 rounded-lg bg-green-600 hover:bg-green-500
                           disabled:opacity-40 disabled:cursor-not-allowed
                           text-sm font-medium text-white flex items-center justify-center gap-2
                           transition-colors"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isPending ? "연결 중..." : "연결하기"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Sync button ─────────────────────────────────────────────── */
function SyncButton({ domain }: { domain: string }) {
  const [isPending, start] = useTransition();
  const [result, setResult] = useState<{ synced: number } | null>(null);
  const router = useRouter();

  const handleSync = () => {
    setResult(null);
    start(async () => {
      try {
        const res  = await fetch("/api/shopify/sync", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ shop_domain: domain }),
        });
        const json = await res.json() as { ok: boolean; synced?: number };
        if (json.ok && json.synced != null) {
          setResult({ synced: json.synced });
          router.refresh();
        }
      } catch {
        // silent fail — user can retry
      }
    });
  };

  return (
    <button
      onClick={handleSync}
      disabled={isPending}
      title={`${domain} 동기화`}
      className="p-1 rounded text-slate-600 hover:text-green-400 disabled:opacity-40 transition-colors"
    >
      {isPending
        ? <Loader2 className="w-3 h-3 animate-spin" />
        : <RefreshCw className="w-3 h-3" />}
      {result && <span className="sr-only">{result.synced}개 동기화됨</span>}
    </button>
  );
}

/* ── Main export ─────────────────────────────────────────────── */
export function ShopifyConnectButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg
                   border border-dashed border-[#2a2a2a] hover:border-green-500/30
                   text-[10px] text-slate-600 hover:text-green-400
                   transition-colors"
      >
        <Plus className="w-3 h-3" />
        스토어 추가
      </button>
      {open && <ConnectModal onClose={() => setOpen(false)} />}
    </>
  );
}

export { SyncButton };
