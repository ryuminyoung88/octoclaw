import { createServerSupabaseClient } from "@/lib/supabase-server";
import { ShopifyConnectButton, SyncButton } from "./shopify-connect";
import { SidebarNav } from "./sidebar-nav";
import { Cpu, Store } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db: any = await createServerSupabaseClient();
  const { data: { user } } = await db.auth.getUser();

  let shopifyStores: {
    shop_domain: string;
    store_name: string | null;
    synced_at: string | null;
    product_count: number | null;
  }[] = [];

  if (user) {
    const { data } = await db
      .from("shopify_stores")
      .select("shop_domain, store_name, synced_at, product_count")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    shopifyStores = data ?? [];
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0a0a0a] text-slate-200">
      {/* Sidebar */}
      <aside className="w-[15%] shrink-0 flex flex-col h-full border-r border-[#1f2937] bg-[#0a0a0a]">
        {/* Logo */}
        <div className="h-12 flex items-center gap-2.5 px-4 border-b border-[#1f2937]">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-500/10 border border-blue-500/20"
            style={{ filter: "drop-shadow(0 0 6px rgba(59,130,246,0.4))" }}
          >
            <Cpu className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-200 leading-none">ntropics</p>
            <p className="text-[9px] font-mono text-slate-600 mt-0.5">octo-claw</p>
          </div>
        </div>

        {/* Navigation */}
        <SidebarNav />

        {/* Shopify stores */}
        <div className="border-t border-[#1f2937] p-3">
          <p className="text-[9px] font-mono uppercase tracking-widest text-slate-600 mb-2">Shopify 연동</p>
          {shopifyStores.length === 0 ? (
            <p className="text-[10px] text-slate-600 mb-2">연동된 스토어 없음</p>
          ) : (
            <div className="flex flex-col gap-1 mb-2">
              {shopifyStores.map((s) => (
                <div
                  key={s.shop_domain}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-green-500/5 border border-green-500/10"
                >
                  <Store className="w-3 h-3 text-green-400 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] text-green-300 font-mono truncate">
                      {s.store_name ?? s.shop_domain}
                    </p>
                    {s.product_count != null && (
                      <p className="text-[9px] text-slate-600">{s.product_count}개</p>
                    )}
                  </div>
                  <SyncButton domain={s.shop_domain} />
                </div>
              ))}
            </div>
          )}
          <ShopifyConnectButton />
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {children}
      </main>
    </div>
  );
}
