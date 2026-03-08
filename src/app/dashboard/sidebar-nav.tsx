"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart2, Package, Zap } from "lucide-react";

const NAV_ITEMS = [
  { icon: BarChart2, label: "대시보드",  href: "/dashboard" },
  { icon: Package,   label: "상품 관리", href: "/dashboard/products" },
  { icon: Zap,       label: "AI 최적화", href: "/dashboard/ai" },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex-1 flex flex-col gap-px px-2 pt-4">
      {NAV_ITEMS.map(({ icon: Icon, label, href }) => {
        const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            className={`relative group w-full h-9 flex items-center gap-3 px-3 rounded-lg text-xs font-medium transition-all duration-150 ${
              active
                ? "bg-blue-500/10 text-blue-300 border border-blue-500/20"
                : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.03] border border-transparent"
            }`}
          >
            {active && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-5 bg-blue-500 rounded-r-full" />
            )}
            <Icon
              className={`w-3.5 h-3.5 shrink-0 ${active ? "text-blue-400" : "text-slate-600 group-hover:text-slate-400"}`}
              style={active ? { filter: "drop-shadow(0 0 6px rgba(59,130,246,0.8))" } : undefined}
            />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
