import { createServerSupabaseClient } from "@/lib/supabase-server";
import { OptimizeButton, BatchOptimizeButton } from "./optimize-button";
import {
  Package, CheckCircle2, AlertCircle, Clock, Loader2,
  BarChart2, Tag, DollarSign, Store,
} from "lucide-react";

type AiStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

interface ProductRaw {
  id: string;
  external_id: string | null;
  raw_name: string | null;
  raw_brand: string | null;
  raw_price: number | null;
  currency: string | null;
  source_name: string | null;
  created_at: string;
  products_ai: {
    title: string | null;
    description: string | null;
    tags: string[] | null;
    selling_price: number | null;
    status: AiStatus;
    updated_at: string | null;
  } | null;
}

function formatPrice(price: number | null, currency: string | null) {
  if (price == null) return "—";
  const cur = currency ?? "KRW";
  if (cur === "KRW") {
    return new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" }).format(price);
  }
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(price);
  } catch {
    return `${price.toLocaleString()} ${cur}`;
  }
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

function SourceBadge({ source }: { source: string | null }) {
  const s = source ?? "oliveyoung";
  const isShopify = s === "shopify";
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono border ${
      isShopify
        ? "text-green-400 bg-green-500/10 border-green-500/20"
        : "text-purple-400 bg-purple-500/10 border-purple-500/20"
    }`}>
      {isShopify ? <Store className="w-2.5 h-2.5" /> : <Package className="w-2.5 h-2.5" />}
      {isShopify ? "Shopify" : "OliveYoung"}
    </span>
  );
}

export default async function DashboardPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = await createServerSupabaseClient();
  const { data: { user } } = await db.auth.getUser();

  let products: ProductRaw[] = [];

  if (user) {
    const { data } = await db
      .from("products_raw")
      .select(`
        id,
        external_id,
        raw_name,
        raw_brand,
        raw_price,
        currency,
        source_name,
        created_at,
        products_ai (
          title,
          description,
          tags,
          selling_price,
          status,
          updated_at
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    products = (data ?? []) as ProductRaw[];
  }

  const total     = products.length;
  const completed = products.filter((p) => p.products_ai?.status === "COMPLETED").length;
  const pending   = products.filter((p) => !p.products_ai).length;
  const failed    = products.filter((p) => p.products_ai?.status === "FAILED").length;

  const unprocessedIds = products
    .filter((p) => !p.products_ai || p.products_ai.status === "FAILED")
    .map((p) => p.id);

  const stats = [
    { label: "전체 상품", value: total,     icon: Package,      color: "text-blue-400",    bg: "bg-blue-500/10",    border: "border-blue-500/20" },
    { label: "AI 완료",   value: completed, icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
    { label: "미처리",    value: pending,   icon: Clock,        color: "text-slate-400",   bg: "bg-slate-500/10",   border: "border-slate-500/20" },
    { label: "실패",      value: failed,    icon: AlertCircle,  color: "text-red-400",     bg: "bg-red-500/10",     border: "border-red-500/20" },
  ];

  return (
    <>
      {/* Top bar */}
      <div className="h-12 flex items-center justify-between px-6 border-b border-[#1f2937] shrink-0">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-slate-600" />
          <h1 className="text-sm font-semibold text-slate-200">상품 대시보드</h1>
        </div>
        {unprocessedIds.length > 0 && <BatchOptimizeButton ids={unprocessedIds} />}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 border-b border-[#1f2937] shrink-0">
        {stats.map(({ label, value, icon: Icon, color, bg, border }) => (
          <div key={label} className="flex flex-col gap-1.5 px-6 py-4 border-r border-[#1f2937] last:border-r-0">
            <span className="text-[9px] font-mono uppercase tracking-widest text-slate-600">{label}</span>
            <div className="flex items-center gap-3">
              <p className="text-2xl font-semibold tabular-nums text-slate-100">{value}</p>
              <div className={`p-1.5 rounded-lg ${bg} border ${border}`}>
                <Icon className={`w-3.5 h-3.5 ${color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Product table */}
      <div className="flex-1 overflow-y-auto">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-600">
            <Package className="w-10 h-10 opacity-30" />
            <p className="text-sm font-mono">아직 등록된 상품이 없습니다</p>
            <p className="text-xs">Shopify 스토어를 연동하거나 상품 관리에서 OliveYoung 상품을 추가하세요</p>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#0d0d0d] border-b border-[#1f2937]">
              <tr>
                {["소스", "상품명", "원가", "AI 제목", "AI 설명", "태그", "판매가", "상태", "등록일", "액션"].map((h) => (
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
                    <td className="px-3 py-3">
                      <SourceBadge source={p.source_name} />
                    </td>
                    <td className="px-3 py-3 max-w-[160px]">
                      <p className="font-medium text-slate-200 truncate">{p.raw_name ?? "—"}</p>
                      {p.raw_brand && (
                        <p className="text-slate-600 text-[10px] mt-0.5">{p.raw_brand}</p>
                      )}
                      {p.external_id && (
                        <p className="text-slate-700 text-[9px] font-mono">#{p.external_id}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      {formatPrice(p.raw_price, p.currency)}
                    </td>
                    <td className="px-3 py-3 max-w-[180px]">
                      {ai?.title
                        ? <p className="text-slate-300 truncate text-[11px]">{ai.title}</p>
                        : <span className="text-slate-700">—</span>
                      }
                    </td>
                    <td className="px-3 py-3 max-w-[200px]">
                      {ai?.description
                        ? <p className="text-slate-500 truncate text-[10px] leading-relaxed">{ai.description}</p>
                        : <span className="text-slate-700">—</span>
                      }
                    </td>
                    <td className="px-3 py-3 max-w-[140px]">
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
                    <td className="px-3 py-3 whitespace-nowrap">
                      {ai?.selling_price ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[10px]">
                          <DollarSign className="w-2.5 h-2.5" />
                          {ai.selling_price.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-slate-700">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <AiStatusBadge status={status} />
                    </td>
                    <td className="px-3 py-3 text-slate-600 font-mono whitespace-nowrap">
                      {timeAgo(p.created_at)}
                    </td>
                    <td className="px-3 py-3">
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
