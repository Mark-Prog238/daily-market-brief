"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import {
  TradingViewAdvancedChart,
  TradingViewTechnicalGauge,
} from "@/components/modules/TradingViewWidgets";
import { RangeChart } from "@/components/modules/RangeChart";
import type { AssetItem } from "@/lib/types";
import { cn, formatAssetPrice } from "@/lib/utils";

type CategoryFilter = "all" | AssetItem["cat"];

const CATEGORIES: { key: CategoryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "etf", label: "ETF" },
  { key: "tech", label: "Tech" },
  { key: "catalyst", label: "Catalyst" },
  { key: "crypto", label: "Crypto" },
];

export interface TerminalModuleProps {
  assets: AssetItem[];
  activeTicker: string;
  onSelectTicker: (t: string) => void;
}

function isPositiveChange(val: string): boolean {
  const trimmed = val.trim();
  return trimmed.startsWith("+") || (!trimmed.startsWith("-") && parseFloat(trimmed) > 0);
}

function isNegativeChange(val: string): boolean {
  return val.trim().startsWith("-");
}

export function TerminalModule({
  assets,
  activeTicker,
  onSelectTicker,
}: TerminalModuleProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: assets.length,
      etf: 0,
      tech: 0,
      catalyst: 0,
      crypto: 0,
    };
    for (const a of assets) {
      counts[a.cat] += 1;
    }
    return counts;
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      if (category !== "all" && asset.cat !== category) return false;
      if (!q) return true;
      return (
        asset.ticker.toLowerCase().includes(q) ||
        asset.name.toLowerCase().includes(q) ||
        asset.tv.toLowerCase().includes(q)
      );
    });
  }, [assets, category, search]);

  const activeAsset = useMemo(() => {
    return (
      assets.find((a) => a.ticker === activeTicker) ??
      filteredAssets[0] ??
      assets[0] ??
      null
    );
  }, [assets, activeTicker, filteredAssets]);

  if (!activeAsset) {
    return (
      <div className="rounded-md border border-border bg-card py-12 text-center text-xs text-muted-foreground">
        No market assets available in the current daily report.
      </div>
    );
  }

  const chgPositive = isPositiveChange(activeAsset.chg1d);
  const chgNegative = isNegativeChange(activeAsset.chg1d);
  const ytdPositive = isPositiveChange(activeAsset.ytd);
  const ytdNegative = isNegativeChange(activeAsset.ytd);
  const clampedRisk = Math.max(1, Math.min(10, Math.round(activeAsset.risk)));

  return (
    <div className="space-y-4">
      {/* Unified Hairline Control Bar + Ticker Strip */}
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-col gap-2.5 border-b border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap items-center divide-x divide-border overflow-hidden rounded-md border border-border bg-background">
            {CATEGORIES.map((cat) => {
              const isActive = category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider transition-colors",
                    isActive
                      ? "bg-foreground text-background"
                      : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <span>{cat.label}</span>
                  <span
                    className={cn(
                      "font-mono text-[10px] tabular-nums",
                      isActive ? "text-background/70" : "text-muted-foreground/70"
                    )}
                  >
                    {categoryCounts[cat.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter ticker or asset..."
              aria-label="Search ticker"
              className="h-7 w-full rounded-md border border-border bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Hairline Ticker Strip */}
        <div className="flex items-stretch divide-x divide-border overflow-x-auto bg-background">
          {filteredAssets.length === 0 ? (
            <div className="w-full px-3 py-2.5 text-xs text-muted-foreground">
              No tickers match &ldquo;{search}&rdquo; in {category.toUpperCase()}.
            </div>
          ) : (
            filteredAssets.map((item) => {
              const selected = item.ticker === activeAsset.ticker;
              const up = isPositiveChange(item.chg1d);
              const down = isNegativeChange(item.chg1d);
              return (
                <button
                  key={item.ticker}
                  type="button"
                  onClick={() => onSelectTicker(item.ticker)}
                  className={cn(
                    "flex shrink-0 items-center gap-2.5 px-3 py-2 text-left transition-colors",
                    selected
                      ? "bg-accent text-foreground shadow-[inset_0_-2px_0_0_hsl(var(--foreground))]"
                      : "bg-card text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        item.isBuy ? "bg-emerald-400" : "bg-muted-foreground/35"
                      )}
                    />
                    <span
                      className={cn(
                        "font-mono text-xs font-semibold tracking-tight",
                        selected ? "text-foreground" : "text-foreground/90"
                      )}
                    >
                      {item.ticker}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatAssetPrice(item.sym, item.cur, item.dec)}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] font-medium tabular-nums",
                      up
                        ? "text-emerald-400"
                        : down
                          ? "text-red-400"
                          : "text-muted-foreground"
                    )}
                  >
                    {item.chg1d}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main 2-Column Institutional Terminal Layout */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Column: TradingView Chart + Technical Gauge */}
        <div className="space-y-4 xl:col-span-7">
          <section className="overflow-hidden rounded-md border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-foreground">
                  {activeAsset.ticker}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Live Price Action
                </span>
                <span className="hidden font-mono text-[10px] text-muted-foreground/70 sm:inline">
                  {activeAsset.tv}
                </span>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
                  activeAsset.isBuy ? "text-emerald-400" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    activeAsset.isBuy ? "bg-emerald-400" : "bg-muted-foreground/50"
                  )}
                />
                {activeAsset.stance}
              </span>
            </div>
            <div className="bg-background p-1.5">
              <TradingViewAdvancedChart symbol={activeAsset.tv} height={480} />
            </div>
          </section>

          <section className="overflow-hidden rounded-md border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Technical Consensus · Oscillators &amp; Moving Averages
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                1D Interval
              </span>
            </div>
            <div className="bg-background p-1.5">
              <TradingViewTechnicalGauge symbol={activeAsset.tv} />
            </div>
          </section>
        </div>

        {/* Right Column: Unified Institutional Dossier (Hairline-Divided, Zero Nested Cards) */}
        <aside className="overflow-hidden rounded-md border border-border bg-card divide-y divide-border xl:col-span-5">
          {/* Quote & Stance Header */}
          <div className="flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-lg font-bold tracking-tight text-foreground">
                  {activeAsset.ticker}
                </h2>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {activeAsset.cat}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {activeAsset.name}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px]">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    activeAsset.isBuy ? "bg-emerald-400" : "bg-amber-400"
                  )}
                />
                <span className={activeAsset.isBuy ? "text-emerald-400" : "text-amber-400"}>
                  {activeAsset.conviction}
                </span>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="font-mono text-xl font-bold tracking-tight text-foreground tabular-nums">
                {formatAssetPrice(activeAsset.sym, activeAsset.cur, activeAsset.dec)}
              </div>
              <div className="mt-1 flex items-center justify-end gap-2 font-mono text-[11px] tabular-nums">
                <span
                  className={cn(
                    "font-medium",
                    chgPositive
                      ? "text-emerald-400"
                      : chgNegative
                        ? "text-red-400"
                        : "text-muted-foreground"
                  )}
                >
                  1D {activeAsset.chg1d}
                </span>
                <span className="text-border">|</span>
                <span className="text-red-400">DD {activeAsset.dd}</span>
              </div>
            </div>
          </div>

          {/* Hairline Key-Value Fundamentals Grid */}
          <div className="grid grid-cols-2 gap-px bg-border">
            <div className="flex items-center justify-between bg-card px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Valuation
              </span>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                {activeAsset.pe}
              </span>
            </div>

            <div className="flex items-center justify-between bg-card px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Mkt Cap
              </span>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                {activeAsset.cap}
              </span>
            </div>

            <div className="flex items-center justify-between bg-card px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                YTD Perf
              </span>
              <span
                className={cn(
                  "font-mono text-xs font-medium tabular-nums",
                  ytdPositive
                    ? "text-emerald-400"
                    : ytdNegative
                      ? "text-red-400"
                      : "text-foreground"
                )}
              >
                {activeAsset.ytd}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 bg-card px-4 py-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Risk
              </span>
              <div className="flex items-center gap-2">
                <div
                  className="flex w-14 gap-px"
                  aria-label={`Risk score ${clampedRisk} out of 10`}
                >
                  {Array.from({ length: 10 }).map((_, idx) => {
                    const filled = idx < clampedRisk;
                    const barColor =
                      clampedRisk >= 8
                        ? "bg-red-400"
                        : clampedRisk >= 5
                          ? "bg-amber-400"
                          : "bg-emerald-400";
                    return (
                      <span
                        key={idx}
                        className={cn(
                          "h-1.5 flex-1",
                          filled ? barColor : "bg-border"
                        )}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                  {clampedRisk}/10
                </span>
              </div>
            </div>
          </div>

          {/* Execution Levels: Key-Value Hairline Rows (No Colored Background Boxes) */}
          <div>
            <div className="border-b border-border bg-background/60 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Tactical Execution Levels
            </div>
            <div className="divide-y divide-border">
              <div className="flex items-center justify-between px-4 py-2 text-xs">
                <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Buy Zone
                </span>
                <span className="font-mono text-xs font-medium text-emerald-400 tabular-nums">
                  {activeAsset.buyZone}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2 text-xs">
                <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Truck Zone
                </span>
                <span className="font-mono text-xs font-medium text-amber-400 tabular-nums">
                  {activeAsset.truckZone}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2 text-xs">
                <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  Invalidation
                </span>
                <span className="font-mono text-xs font-medium text-red-400 tabular-nums">
                  {activeAsset.invalid}
                </span>
              </div>
            </div>
          </div>

          {/* Multi-Horizon Price Structure */}
          <div>
            <div className="border-b border-border bg-background/60 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Multi-Horizon Price Structure (3M / 1M / 1W)
            </div>
            <div className="p-3">
              <RangeChart asset={activeAsset} />
            </div>
          </div>

          {/* Restrained Bull / Bear / Council Notes */}
          <div>
            <div className="border-b border-border bg-background/60 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Investment Thesis &amp; Council Verdict
            </div>
            <div className="divide-y divide-border text-xs leading-relaxed">
              <div className="px-4 py-3">
                <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Bull Case
                </div>
                <p className="text-muted-foreground">{activeAsset.bull}</p>
              </div>

              <div className="px-4 py-3">
                <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  Bear Case
                </div>
                <p className="text-muted-foreground">{activeAsset.bear}</p>
              </div>

              <div className="bg-accent/20 px-4 py-3">
                <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                  Council Verdict
                </div>
                <p className="font-medium text-foreground">{activeAsset.council}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
