"use client";

import { useState, useTransition } from "react";
import { optimizeRawProduct, optimizeRawProductsBatch } from "@/app/actions/ai";
import { Zap, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function OptimizeButton({ rawId }: { rawId: string }) {
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const router = useRouter();

  const handleClick = () => {
    startTransition(async () => {
      await optimizeRawProduct(rawId);
      setDone(true);
      router.refresh();
    });
  };

  if (done) return null;

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg
                 bg-blue-600 hover:bg-blue-500 disabled:opacity-50
                 text-white text-[10px] font-mono transition-colors"
    >
      {isPending
        ? <Loader2 className="w-3 h-3 animate-spin" />
        : <Zap className="w-3 h-3" />}
      {isPending ? "처리 중" : "AI 최적화"}
    </button>
  );
}

export function BatchOptimizeButton({ ids }: { ids: string[] }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleClick = () => {
    startTransition(async () => {
      await optimizeRawProductsBatch(ids.slice(0, 20));
      router.refresh();
    });
  };

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                 bg-blue-600 hover:bg-blue-500 disabled:opacity-50
                 text-white text-xs font-medium transition-colors"
    >
      {isPending
        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
        : <Zap className="w-3.5 h-3.5" />}
      {isPending ? `처리 중...` : `전체 AI 최적화 (${ids.length}개)`}
    </button>
  );
}