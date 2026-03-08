import { getUserSettings } from "@/app/actions/settings";
import { SettingsForm } from "./settings-form";
import { Zap, SlidersHorizontal } from "lucide-react";

export default async function AiPage() {
  const { data: settings } = await getUserSettings();

  return (
    <>
      {/* Top bar */}
      <div className="h-12 flex items-center gap-2 px-6 border-b border-[#1f2937] shrink-0">
        <Zap className="w-4 h-4 text-slate-600" />
        <h1 className="text-sm font-semibold text-slate-200">AI 최적화 설정</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex flex-col gap-6 max-w-2xl">

          {/* Section header */}
          <div className="flex items-center gap-2 pb-3 border-b border-[#1f2937]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
            <p className="text-[9px] font-mono uppercase tracking-widest text-slate-600">
              구독자 맞춤 설정
            </p>
          </div>

          {settings ? (
            <SettingsForm initial={settings} />
          ) : (
            <p className="text-xs text-slate-600">설정을 불러오는 중...</p>
          )}

          {/* DB migration note */}
          <div className="mt-4 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
            <p className="text-[10px] font-mono text-amber-400 mb-2">⚠ Supabase SQL 마이그레이션 필요</p>
            <p className="text-[10px] text-slate-600 mb-2">
              Supabase 대시보드 → SQL Editor에서 아래 쿼리를 실행하세요:
            </p>
            <pre className="text-[9px] font-mono text-slate-400 bg-[#0a0a0a] p-3 rounded-lg overflow-x-auto whitespace-pre">{`-- 신규 생성 (테이블이 없을 때)
create table if not exists public.user_settings (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  price_multiplier numeric(5,2)  not null default 1.40,
  margin_pct       integer       not null default 40,
  currency_out     text          not null default 'USD',
  store_concept    text          not null default '',
  brand_tags       text[]        not null default '{}',
  target_market    text          not null default 'global',
  store_style      text          not null default 'dropshipping',
  blacklist_words  text[]        not null default '{}',
  replace_rules    jsonb         not null default '[]',
  updated_at       timestamptz   not null default now()
);

-- 기존 테이블에 컬럼 추가 (이미 있으면 skip됨)
alter table public.user_settings
  add column if not exists store_concept   text    not null default '',
  add column if not exists brand_tags      text[]  not null default '{}',
  add column if not exists target_market   text    not null default 'global',
  add column if not exists store_style     text    not null default 'dropshipping',
  add column if not exists blacklist_words text[]  not null default '{}',
  add column if not exists replace_rules   jsonb   not null default '[]';

-- RLS (없으면 생성)
alter table public.user_settings enable row level security;

create policy if not exists "users can manage own settings"
  on public.user_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`}</pre>
          </div>
        </div>
      </div>
    </>
  );
}
