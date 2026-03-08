import { createServerSupabaseClient } from "@/lib/supabase-server";
import { OptimizeButton } from "../optimize-button";
import { ScrapeForm } from "./scrape-form";
import {
  Package, CheckCircle2, AlertCircle, Clock, Loader2,
  Link2, Tag, DollarSign, Globe,
} from "lucide-react";

function formatRawPrice(price: number | null, source: string | null) {
  if (price == null) return "—";
  if (source === "oliveyoung_global") {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
  }
  return new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" }).format(price);
}

type AiStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

interface ProductRaw {
  id: string;
  raw_name: string | null;
  raw_brand: string | null;
  raw_price: number | null;
  raw_image: string | null;
  source_url: string;
  source_name: string | null;
  created_at: string;
  products_ai: {
    title: string | null;
    tags: string[] | null;
    selling_price: number | null;
    status: AiStatus;
  } | null;
}

const STATUS_MAP: Record<AiStatus | "NONE", {
  label: string; cls: string; icon: React.ElementType; spin?: boolean;
}> = {
  NONE:       { label: "미처리",  cls: "text-slate-400 bg-slate-500/10 border-slate-500/20",       icon: Clock },
  PENDING:    { label: "대기 중", cls: "text-slate-400 bg-slate-500/10 border-slate-500/20",       icon: Clock },
  PROCESSING: { label: "처리 중", cls: "text-blue-400  bg-blue-500/10  border-blue-500/20",        icon: Loader2, spin: true },
  COMPLETED:  { label: "완료",    cls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", icon: CheckCircle2 },
  FAILED:     { label: "실패",    cls: "text-red-400   bg-red-500/10   border-red-500/20",          icon: AlertCircle },
};

function AiStatusBadge({ status }: { status: AiStatus | "NONE" }) {
  const { label, cls, icon: Icon, spin } = STATUS_MAP[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono border ${cls}`}>
      <Icon className={`w-3 h-3 shrink-0 ${spin ? "animate-spin" : ""}`} />
      {label}
    </span>
  );
}

function timeAgo(iso: string | null) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

export default async function ProductsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = await createServerSupabaseClient();
  const { data: { user } } = await db.auth.getUser();

  let products: ProductRaw[] = [];

  if (user) {
    const { data } = await db
      .from("products_raw")
      .select(`
        id,
        raw_name,
        raw_brand,
        raw_price,
        raw_image,
        source_url,
        source_name,
        created_at,
        products_ai (
          title,
          tags,
          selling_price,
          status
        )
      `)
      .eq("user_id", user.id)
      .in("source_name", ["oliveyoung", "oliveyoung_global"])
      .order("created_at", { ascending: false });

    products = (data ?? []) as ProductRaw[];
  }

  return (
    <>
      {/* Top bar */}
      <div className="h-12 flex items-center gap-2 px-6 border-b border-[#1f2937] shrink-0">
        <Package className="w-4 h-4 text-slate-600" />
        <h1 className="text-sm font-semibold text-slate-200">상품 관리</h1>
        <span className="ml-auto text-[10px] font-mono text-slate-600">{products.length}개</span>
      </div>

      {/* Scrape input */}
      <div className="px-6 py-4 border-b border-[#1f2937] shrink-0">
        <p className="text-[9px] font-mono uppercase tracking-widest text-slate-600 mb-3 flex items-center gap-1.5">
          <Link2 className="w-3 h-3" />
          OliveYoung URL 스크레이핑
        </p>
        <ScrapeForm />
      </div>

      {/* Product list */}
      <div className="flex-1 overflow-y-auto">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-600">
            <Package className="w-10 h-10 opacity-30" />
            <p className="text-sm font-mono">OliveYoung 상품이 없습니다</p>
            <p className="text-xs">위에 URL을 붙여넣어 상품을 추가하세요</p>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0d0d0d] border-b border-[#1f2937]">
              <tr>
                {["이미지", "상품명", "원가", "AI 제목", "태그", "판매가", "상태", "등록일", "액션"].map((h) => (
                  <th
                    key={h}
                    className="text-left px-3 py-3 text-[9px] font-mono uppercase tracking-widest text-slate-600 font-normal whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1a1a]">
              {products.map((p) => {
                const ai = p.products_ai;
                const status: AiStatus | "NONE" = ai?.status ?? "NONE";
                return (
                  <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                    {/* 이미지 */}
                    <td className="px-3 py-2">
                      {p.raw_image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.raw_image}
                          alt={p.raw_name ?? ""}
                          className="w-10 h-10 object-cover rounded-md border border-[#2a2a2a]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md border border-[#2a2a2a] bg-[#111] flex items-center justify-center">
                          <Package className="w-4 h-4 text-slate-700" />
                        </div>
                      )}
                    </td>
                    {/* 상품명 */}
                    <td className="px-3 py-2 max-w-[200px]">
                      <p className="font-medium text-slate-200 truncate">{p.raw_name ?? "—"}</p>
                      {p.raw_brand && (
                        <p className="text-slate-600 text-[10px] mt-0.5">{p.raw_brand}</p>
                      )}
                      <a
                        href={p.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[9px] text-slate-700 hover:text-blue-400 font-mono transition-colors"
                      >
                        {p.source_name === "oliveyoung_global" && (
                          <Globe className="w-2.5 h-2.5 text-blue-500/60" />
                        )}
                        원본 링크 →
                      </a>
                    </td>
                    {/* 원가 */}
                    <td className="px-3 py-2 text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      {formatRawPrice(p.raw_price, p.source_name)}
                    </td>
                    {/* AI 제목 */}
                    <td className="px-3 py-2 max-w-[180px]">
                      {ai?.title
                        ? <p className="text-slate-300 truncate text-[11px]">{ai.title}</p>
                        : <span className="text-slate-700">—</span>
                      }
                    </td>
                    {/* 태그 */}
                    <td className="px-3 py-2 max-w-[140px]">
                      {ai?.tags && ai.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {ai.tags.slice(0, 3).map((t) => (
                            <span key={t} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] bg-slate-800 text-slate-400 border border-slate-700">
                              <Tag className="w-2 h-2" />{t}
                            </span>
                          ))}
                          {ai.tags.length > 3 && (
                            <span className="text-[9px] text-slate-600">+{ai.tags.length - 3}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-700">—</span>
                      )}
                    </td>
                    {/* 판매가 */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      {ai?.selling_price ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[10px]">
                          <DollarSign className="w-2.5 h-2.5" />
                          {ai.selling_price.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-slate-700">—</span>
                      )}
                    </td>
                    {/* 상태 */}
                    <td className="px-3 py-2">
                      <AiStatusBadge status={status} />
                    </td>
                    {/* 등록일 */}
                    <td className="px-3 py-2 text-slate-600 font-mono whitespace-nowrap">
                      {timeAgo(p.created_at)}
                    </td>
                    {/* 액션 */}
                    <td className="px-3 py-2">
                      {status !== "COMPLETED" && status !== "PROCESSING" && (
                        <OptimizeButton rawId={p.id} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
