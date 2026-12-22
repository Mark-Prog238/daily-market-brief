"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Ban,
  BarChart3,
  Scale,
  Search,
  ShieldAlert,
  Target,
  TrendingDown,
  TrendingUp,
  Truck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
      <Card className="border-zinc-800/80 bg-zinc-950">
        <CardContent className="py-12 text-center text-xs text-zinc-400">
          No market assets available in the current daily report.
        </CardContent>
      </Card>
    );
  }

  const chgPositive = isPositiveChange(activeAsset.chg1d);
  const chgNegative = isNegativeChange(activeAsset.chg1d);
  const ytdPositive = isPositiveChange(activeAsset.ytd);
  const ytdNegative = isNegativeChange(activeAsset.ytd);
  const clampedRisk = Math.max(1, Math.min(10, Math.round(activeAsset.risk)));

  return (
    <div className="space-y-4">
      {/* Control Bar: Category Filters + Search */}
      <div className="flex flex-col gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/90 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const isActive = category === cat.key;
            return (
              <Button
                key={cat.key}
                type="button"
                size="sm"
                variant={isActive ? "default" : "secondary"}
                onClick={() => setCategory(cat.key)}
                className={cn(
                  "h-7 gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider",
                  isActive
                    ? "bg-zinc-100 text-zinc-950 hover:bg-white"
                    : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                )}
              >
                <span>{cat.label}</span>
                <span
                  className={cn(
                    "font-mono text-[10px] tabular-nums",
                    isActive ? "text-zinc-700" : "text-zinc-500"
                  )}
                >
                  {categoryCounts[cat.key]}
                </span>
              </Button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter ticker or asset name..."
            aria-label="Search ticker"
            className="h-7 border-zinc-800 bg-zinc-900/90 pl-8 pr-7 text-xs text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-zinc-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Clickable Ticker Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {filteredAssets.length === 0 ? (
          <div className="w-full rounded-md border border-dashed border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-500">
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
                  "flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors",
                  selected
                    ? "border-zinc-400/70 bg-zinc-900 text-white shadow-sm"
                    : "border-zinc-800/80 bg-zinc-950/80 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900/60"
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      item.isBuy ? "bg-emerald-400" : "bg-zinc-600"
                    )}
                  />
                  <span className="font-mono text-xs font-bold tracking-tight">
                    {item.ticker}
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                  {formatAssetPrice(item.sym, item.cur, item.dec)}
                </span>
                <span
                  className={cn(
                    "font-mono text-[10px] font-semibold tabular-nums",
                    up
                      ? "text-emerald-400"
                      : down
                        ? "text-red-400"
                        : "text-zinc-400"
                  )}
                >
                  {item.chg1d}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Main 2-Column Institutional Terminal Layout */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Column: TradingView Chart + Technical Gauge */}
        <div className="space-y-4 xl:col-span-7">
          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-zinc-800/70 py-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-zinc-400" />
                <CardTitle className="text-zinc-200">
                  {activeAsset.ticker} · Live Price Action
                </CardTitle>
                <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                  ({activeAsset.tv})
                </span>
              </div>
              <Badge variant={activeAsset.isBuy ? "bull" : "secondary"}>
                {activeAsset.stance}
              </Badge>
            </CardHeader>
            <CardContent className="p-2">
              <TradingViewAdvancedChart symbol={activeAsset.tv} height={480} />
            </CardContent>
          </Card>

          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-zinc-800/70 py-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-zinc-400" />
                <CardTitle className="text-zinc-200">
                  Technical Consensus · Oscillators &amp; Moving Averages
                </CardTitle>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                1D Interval
              </span>
            </CardHeader>
            <CardContent className="p-2">
              <TradingViewTechnicalGauge symbol={activeAsset.tv} />
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Asset Dossier, RangeChart, Execution Zones, Thesis & Council */}
        <div className="space-y-4 xl:col-span-5">
          {/* Asset Header & Valuation / Risk Metrics */}
          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardContent className="space-y-4 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-xl font-bold tracking-tight text-white">
                      {activeAsset.ticker}
                    </h2>
                    <Badge variant="outline" className="uppercase text-[10px]">
                      {activeAsset.cat}
                    </Badge>
                    <Badge variant={activeAsset.isBuy ? "bull" : "warn"}>
                      {activeAsset.conviction}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">{activeAsset.name}</p>
                </div>

                <div className="text-right">
                  <div className="font-mono text-2xl font-bold tabular-nums tracking-tight text-white">
                    {formatAssetPrice(activeAsset.sym, activeAsset.cur, activeAsset.dec)}
                  </div>
                  <div className="mt-0.5 flex items-center justify-end gap-2 font-mono text-xs tabular-nums">
                    <span
                      className={cn(
                        "font-semibold",
                        chgPositive
                          ? "text-emerald-400"
                          : chgNegative
                            ? "text-red-400"
                            : "text-zinc-400"
                      )}
                    >
                      1D {activeAsset.chg1d}
                    </span>
                    <span className="text-zinc-600">|</span>
                    <span className="text-red-400/90">DD {activeAsset.dd}</span>
                  </div>
                </div>
              </div>

              {/* Valuation / Cap / YTD / Risk Bar */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-zinc-800/80 pt-3 sm:grid-cols-4">
                <div className="rounded-md border border-zinc-800/70 bg-zinc-900/50 px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Valuation
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-100">
                    {activeAsset.pe}
                  </div>
                </div>

                <div className="rounded-md border border-zinc-800/70 bg-zinc-900/50 px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Mkt Cap
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-100">
                    {activeAsset.cap}
                  </div>
                </div>

                <div className="rounded-md border border-zinc-800/70 bg-zinc-900/50 px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    YTD Perf
                  </div>
                  <div
                    className={cn(
                      "mt-0.5 font-mono text-xs font-semibold tabular-nums",
                      ytdPositive
                        ? "text-emerald-400"
                        : ytdNegative
                          ? "text-red-400"
                          : "text-zinc-200"
                    )}
                  >
                    {activeAsset.ytd}
                  </div>
                </div>

                <div className="rounded-md border border-zinc-800/70 bg-zinc-900/50 px-2.5 py-2">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    <span className="flex items-center gap-1">
                      <ShieldAlert className="h-3 w-3 text-zinc-400" />
                      Risk
                    </span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {clampedRisk}/10
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-0.5" aria-label={`Risk score ${clampedRisk} out of 10`}>
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const filled = idx < clampedRisk;
                      const barColor =
                        clampedRisk >= 8
                          ? "bg-red-500"
                          : clampedRisk >= 5
                            ? "bg-amber-400"
                            : "bg-emerald-400";
                      return (
                        <span
                          key={idx}
                          className={cn(
                            "h-1.5 flex-1 rounded-[1px]",
                            filled ? barColor : "bg-zinc-800"
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Range Structure Chart */}
          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardHeader className="border-b border-zinc-800/70 py-3">
              <CardTitle className="text-zinc-200">
                Multi-Horizon Price Structure (3M / 1M / 1W)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              <RangeChart asset={activeAsset} />
            </CardContent>
          </Card>

          {/* Execution Levels: Buy Zone / Truck Zone / Invalidation */}
          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardHeader className="border-b border-zinc-800/70 py-3">
              <CardTitle className="text-zinc-200">Tactical Execution Zones</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2.5 pt-3 sm:grid-cols-3">
              <div className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  <Target className="h-3.5 w-3.5" />
                  Buy Zone
                </div>
                <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-emerald-200">
                  {activeAsset.buyZone}
                </div>
              </div>

              <div className="rounded-md border border-amber-500/25 bg-amber-500/5 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  <Truck className="h-3.5 w-3.5" />
                  Truck Zone
                </div>
                <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-amber-200">
                  {activeAsset.truckZone}
                </div>
              </div>

              <div className="rounded-md border border-red-500/25 bg-red-500/5 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-red-400">
                  <Ban className="h-3.5 w-3.5" />
                  Invalidation
                </div>
                <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-red-200">
                  {activeAsset.invalid}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bull Case / Bear Case / Council Verdict */}
          <Card className="border-zinc-800/80 bg-zinc-950">
            <CardHeader className="border-b border-zinc-800/70 py-3">
              <CardTitle className="text-zinc-200">
                Investment Thesis &amp; Council Verdict
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-3 text-xs leading-relaxed">
              <div className="rounded-md border-l-2 border-emerald-500 bg-zinc-900/60 p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Bull Case
                </div>
                <p className="text-zinc-300">{activeAsset.bull}</p>
              </div>

              <div className="rounded-md border-l-2 border-red-500 bg-zinc-900/60 p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-red-400">
                  <TrendingDown className="h-3.5 w-3.5" />
                  Bear Case
                </div>
                <p className="text-zinc-300">{activeAsset.bear}</p>
              </div>

              <div className="rounded-md border border-zinc-700/70 bg-zinc-900/90 p-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                  <Scale className="h-3.5 w-3.5" />
                  Council Verdict
                </div>
                <p className="font-medium text-zinc-100">{activeAsset.council}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
