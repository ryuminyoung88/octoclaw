"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { scrapeAndSave } from "@/app/actions/scrape";
import { Link2, Loader2, CheckCircle2, AlertCircle, X } from "lucide-react";

interface ScrapedItem {
  id: string;
  raw_name: string | null;
  raw_brand: string | null;
  raw_price: number | null;
  source_url: string;
  ok: true;
}

export function ScrapeForm() {
  const [url, setUrl] = useState("");
  const [isPending, startTransition] = useTransition();
  const [results, setResults] = useState<(ScrapedItem | { ok: false; url: string; error: string })[]>([]);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || isPending) return;

    const targetUrl = url.trim();
    setUrl("");

    startTransition(async () => {
      const res = await scrapeAndSave(targetUrl);
      if (res.ok && res.product) {
        setResults((prev) => [{ ok: true, ...res.product! }, ...prev]);
        router.refresh();
      } else {
        setResults((prev) => [{ ok: false, url: targetUrl, error: res.error ?? "알 수 없는 오류" }, ...prev]);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {/* URL Input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="flex-1 relative">
          <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="oliveyoung.co.kr 또는 global.oliveyoung.com 상품 URL..."
            disabled={isPending}
            className="w-full h-9 pl-9 pr-4 bg-[#111] border border-[#2a2a2a] rounded-lg text-xs text-slate-300 placeholder:text-slate-700 focus:outline-none focus:border-blue-500/50 focus:bg-[#0d1117] transition-colors disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          disabled={!url.trim() || isPending}
          className="h-9 px-4 flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg text-xs font-medium text-white transition-colors shrink-0"
        >
          {isPending ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              스크레이핑 중...
            </>
          ) : (
            "상품 추가"
          )}
        </button>
      </form>

      {/* Results */}
      {results.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[9px] font-mono uppercase tracking-widest text-slate-600">최근 추가 결과</p>
          {results.slice(0, 5).map((r, i) => (
            r.ok ? (
              <div key={i} className="flex items-start gap-3 px-3 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-200 truncate">{r.raw_name ?? "—"}</p>
                  {r.raw_brand && <p className="text-[10px] text-slate-600 mt-0.5">{r.raw_brand}</p>}
                  {r.raw_price && (
                    <p className="text-[10px] text-emerald-400 font-mono mt-0.5">
                      {new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" }).format(r.raw_price)}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setResults((prev) => prev.filter((_, j) => j !== i))}
                  className="text-slate-700 hover:text-slate-500 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div key={i} className="flex items-start gap-3 px-3 py-2.5 rounded-lg bg-red-500/5 border border-red-500/15">
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-red-400">{r.error}</p>
                  <p className="text-[10px] text-slate-700 truncate mt-0.5">{r.url}</p>
                </div>
                <button
                  onClick={() => setResults((prev) => prev.filter((_, j) => j !== i))}
                  className="text-slate-700 hover:text-slate-500 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )
          ))}
        </div>
      )}
    </div>
  );
}
