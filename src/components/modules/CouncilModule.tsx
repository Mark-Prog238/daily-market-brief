"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Filter,
  Scale,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AssetItem, CouncilSeat, DailyReport } from "@/lib/types";
import { cn, formatAssetPrice } from "@/lib/utils";

type CategoryFilter = "all" | AssetItem["cat"];
type SortKey = "ticker" | "cur" | "dd" | "risk";
type SortDir = "asc" | "desc";

interface ScatterPoint {
  ticker: string;
  name: string;
  cat: AssetItem["cat"];
  ddLabel: string;
  ddDepth: number;
  risk: number;
  stance: string;
  conviction: string;
  isBuy: boolean;
  priceFormatted: string;
}

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All Assets" },
  { value: "etf", label: "Core ETFs" },
  { value: "tech", label: "Mega-Cap Tech" },
  { value: "catalyst", label: "Catalyst" },
  { value: "crypto", label: "Crypto" },
];

const CATEGORY_LABELS: Record<AssetItem["cat"], string> = {
  etf: "ETF",
  tech: "TECH",
  catalyst: "CATALYST",
  crypto: "CRYPTO",
};

function parseDrawdownPct(asset: AssetItem): number {
  const cleaned = asset.dd.replace(/[^0-9.-]/g, "");
  const parsed = Number.parseFloat(cleaned);
  if (Number.isFinite(parsed)) {
    return parsed;
  }
  if (asset.ath > 0) {
    return ((asset.cur - asset.ath) / asset.ath) * 100;
  }
  return 0;
}

function getStanceBadgeVariant(asset: AssetItem): "bull" | "bear" | "warn" | "secondary" {
  const s = asset.stance.toLowerCase();
  if (asset.isBuy || s.includes("buy") || s.includes("accumulate")) return "bull";
  if (s.includes("avoid") || s.includes("trim") || s.includes("sell") || s.includes("reduce")) {
    return "bear";
  }
  if (s.includes("watch") || s.includes("hold") || s.includes("wait")) return "warn";
  return "secondary";
}

function getScatterColor(point: ScatterPoint): string {
  const s = point.stance.toLowerCase();
  if (point.isBuy || s.includes("buy") || s.includes("accumulate")) return "#10b981";
  if (s.includes("avoid") || s.includes("trim") || s.includes("sell") || s.includes("reduce")) {
    return "#ef4444";
  }
  return "#f59e0b";
}

function getRiskTone(risk: number): string {
  if (risk <= 3) return "text-emerald-400 bg-emerald-500/10 border-emerald-500/25";
  if (risk <= 6) return "text-amber-400 bg-amber-500/10 border-amber-500/25";
  return "text-red-400 bg-red-500/10 border-red-500/25";
}

function getSeatAccent(tone: CouncilSeat["tone"]): {
  border: string;
  badge: "bull" | "bear" | "warn" | "default";
  bar: string;
} {
  switch (tone) {
    case "up":
      return {
        border: "border-emerald-500/25 hover:border-emerald-500/40",
        badge: "bull",
        bar: "bg-emerald-500",
      };
    case "down":
      return {
        border: "border-red-500/25 hover:border-red-500/40",
        badge: "bear",
        bar: "bg-red-500",
      };
    case "warn":
      return {
        border: "border-amber-500/25 hover:border-amber-500/40",
        badge: "warn",
        bar: "bg-amber-500",
      };
    case "blue":
    default:
      return {
        border: "border-primary/25 hover:border-primary/40",
        badge: "default",
        bar: "bg-primary",
      };
  }
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ScatterPoint }>;
}

function AsymmetryTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-lg border border-border bg-zinc-950/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur">
      <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-1.5">
        <div>
          <span className="font-mono text-sm font-bold text-foreground">{item.ticker}</span>
          <span className="ml-2 text-[11px] text-muted-foreground">{item.name}</span>
        </div>
        <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
          {item.priceFormatted}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
        <span className="text-muted-foreground">Drawdown (ATH)</span>
        <span className="text-right font-mono font-semibold tabular-nums text-red-400">
          {item.ddLabel}
        </span>
        <span className="text-muted-foreground">Risk Score</span>
        <span className="text-right font-mono font-semibold tabular-nums text-foreground">
          {item.risk} / 10
        </span>
        <span className="text-muted-foreground">IC Stance</span>
        <span
          className={cn(
            "text-right font-semibold",
            item.isBuy ? "text-emerald-400" : "text-amber-400"
          )}
        >
          {item.stance}
        </span>
        <span className="text-muted-foreground">Conviction</span>
        <span className="text-right font-medium text-foreground">{item.conviction}</span>
      </div>
    </div>
  );
}

export function CouncilModule({
  report,
  onOpenTicker,
}: {
  report: DailyReport;
  onOpenTicker: (t: string) => void;
}) {
  const [category, setCategory] = React.useState<CategoryFilter>("all");
  const [buyOnly, setBuyOnly] = React.useState<boolean>(false);
  const [sortKey, setSortKey] = React.useState<SortKey>("dd");
  const [sortDir, setSortDir] = React.useState<SortDir>("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "ticker" ? "asc" : "desc");
    }
  };

  const filteredAssets = React.useMemo(() => {
    const base = report.assets.filter((asset) => {
      if (category !== "all" && asset.cat !== category) return false;
      if (buyOnly && !asset.isBuy) return false;
      return true;
    });

    return [...base].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "ticker":
          cmp = a.ticker.localeCompare(b.ticker);
          break;
        case "cur":
          cmp = a.cur - b.cur;
          break;
        case "dd":
          cmp = parseDrawdownPct(a) - parseDrawdownPct(b);
          break;
        case "risk":
          cmp = a.risk - b.risk;
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [report.assets, category, buyOnly, sortKey, sortDir]);

  const scatterData: ScatterPoint[] = React.useMemo(
    () =>
      filteredAssets.map((a) => ({
        ticker: a.ticker,
        name: a.name,
        cat: a.cat,
        ddLabel: a.dd,
        ddDepth: Math.abs(parseDrawdownPct(a)),
        risk: a.risk,
        stance: a.stance,
        conviction: a.conviction,
        isBuy: a.isBuy,
        priceFormatted: formatAssetPrice(a.sym, a.cur, a.dec),
      })),
    [filteredAssets]
  );

  const summaryStats = React.useMemo(() => {
    const total = filteredAssets.length;
    const buys = filteredAssets.filter((a) => a.isBuy).length;
    const avgRisk =
      total > 0 ? filteredAssets.reduce((sum, a) => sum + a.risk, 0) / total : 0;
    const avgDd =
      total > 0
        ? filteredAssets.reduce((sum, a) => sum + parseDrawdownPct(a), 0) / total
        : 0;
    return { total, buys, avgRisk, avgDd };
  }, [filteredAssets]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3 w-3 text-primary" />
    ) : (
      <ArrowDown className="h-3 w-3 text-primary" />
    );
  };

  return (
    <div className="space-y-5">
      {/* 3-Seat Investment Committee Deliberation */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Investment Committee Deliberation
            </h2>
            <Badge variant="outline" className="font-mono text-[10px]">
              3-SEAT COUNCIL
            </Badge>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Regime: <span className="font-medium text-foreground">{report.regime}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {report.councilSeats.map((seat) => {
            const accent = getSeatAccent(seat.tone);
            return (
              <Card
                key={seat.seat}
                className={cn(
                  "relative overflow-hidden transition-colors",
                  accent.border
                )}
              >
                <div className={cn("h-0.5 w-full", accent.bar)} />
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-foreground">{seat.seat}</CardTitle>
                    <Badge variant={accent.badge}>{seat.bias}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {seat.summary}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Asymmetry Map ScatterChart */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              Asymmetry Map: Drawdown from ATH vs. Risk Score
            </CardTitle>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Deeper drawdown at lower structural risk signals asymmetric entry opportunity. Click
              any node to inspect the asset brief.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Buy / Accumulate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Watch / Hold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              Avoid / Trim
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 4 }}>
                <CartesianGrid
                  stroke="hsl(240 4% 16%)"
                  strokeDasharray="3 3"
                  vertical
                  horizontal
                />
                <XAxis
                  type="number"
                  dataKey="ddDepth"
                  name="Drawdown from ATH"
                  domain={[0, "dataMax + 8"]}
                  tickFormatter={(v: number) => `-${Math.round(v)}%`}
                  tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  stroke="#3f3f46"
                  label={{
                    value: "Drawdown from ATH (%)",
                    position: "insideBottom",
                    offset: -14,
                    fill: "#71717a",
                    fontSize: 11,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="risk"
                  name="Risk Score"
                  domain={[0, 10]}
                  ticks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
                  tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  stroke="#3f3f46"
                  label={{
                    value: "Risk Score (1-10)",
                    angle: -90,
                    position: "insideLeft",
                    offset: 12,
                    fill: "#71717a",
                    fontSize: 11,
                  }}
                />
                <ZAxis range={[90, 90]} />
                <ReferenceLine
                  x={25}
                  stroke="#52525b"
                  strokeDasharray="4 4"
                  label={{
                    value: "-25% Value Zone",
                    position: "insideTopRight",
                    fill: "#71717a",
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={5}
                  stroke="#52525b"
                  strokeDasharray="4 4"
                  label={{
                    value: "Mid Risk (5)",
                    position: "insideBottomLeft",
                    fill: "#71717a",
                    fontSize: 10,
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3", stroke: "#52525b" }}
                  content={<AsymmetryTooltip />}
                />
                <Scatter
                  name="Assets"
                  data={scatterData}
                  onClick={(entry: unknown) => {
                    const raw = entry as { ticker?: string; payload?: ScatterPoint } | undefined;
                    const ticker = raw?.payload?.ticker ?? raw?.ticker;
                    if (ticker) {
                      onOpenTicker(ticker);
                    }
                  }}
                  className="cursor-pointer"
                >
                  {scatterData.map((point) => (
                    <Cell
                      key={point.ticker}
                      fill={getScatterColor(point)}
                      fillOpacity={0.85}
                      stroke="#09090b"
                      strokeWidth={1.5}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Investment Committee Action Matrix */}
      <Card>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <ShieldAlert className="h-3.5 w-3.5 text-primary" />
                Investment Committee Action Matrix
              </CardTitle>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Showing {summaryStats.total} of {report.assets.length} tracked assets ·{" "}
                <span className="text-emerald-400">{summaryStats.buys} actionable buys</span> · Avg
                DD{" "}
                <span className="font-mono tabular-nums text-red-400">
                  {summaryStats.avgDd.toFixed(1)}%
                </span>{" "}
                · Avg Risk{" "}
                <span className="font-mono tabular-nums text-foreground">
                  {summaryStats.avgRisk.toFixed(1)}/10
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="mr-1 h-3.5 w-3.5 text-muted-foreground" />
              {CATEGORY_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  size="sm"
                  variant={category === opt.value ? "default" : "secondary"}
                  onClick={() => setCategory(opt.value)}
                  className="h-7 px-2.5 text-[11px]"
                >
                  {opt.label}
                </Button>
              ))}
              <Button
                size="sm"
                variant={buyOnly ? "default" : "outline"}
                onClick={() => setBuyOnly((prev) => !prev)}
                className={cn(
                  "h-7 px-2.5 text-[11px]",
                  buyOnly && "bg-emerald-600 text-white hover:bg-emerald-500"
                )}
              >
                Buy-Only ({report.assets.filter((a) => a.isBuy).length})
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-border bg-secondary/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("ticker")}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Asset {renderSortIcon("ticker")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("cur")}
                      className="inline-flex items-center justify-end gap-1 hover:text-foreground"
                    >
                      Price / 1D {renderSortIcon("cur")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("dd")}
                      className="inline-flex items-center justify-end gap-1 hover:text-foreground"
                    >
                      Drawdown {renderSortIcon("dd")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("risk")}
                      className="inline-flex items-center justify-center gap-1 hover:text-foreground"
                    >
                      Risk {renderSortIcon("risk")}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-semibold">IC Stance &amp; Conviction</th>
                  <th className="hidden px-3 py-2.5 font-semibold md:table-cell">Buy Zone</th>
                  <th className="hidden px-3 py-2.5 font-semibold lg:table-cell">Truck Zone</th>
                  <th className="w-8 px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-xs text-muted-foreground"
                    >
                      No assets match the current filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => {
                    const isPositive1d = !asset.chg1d.trim().startsWith("-");
                    const ddVal = parseDrawdownPct(asset);
                    return (
                      <tr
                        key={asset.ticker}
                        onClick={() => onOpenTicker(asset.ticker)}
                        className="group cursor-pointer transition-colors hover:bg-accent/50"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-foreground group-hover:text-primary">
                              {asset.ticker}
                            </span>
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                              {CATEGORY_LABELS[asset.cat]}
                            </span>
                          </div>
                          <div className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted-foreground">
                            {asset.name}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-foreground">
                            {formatAssetPrice(asset.sym, asset.cur, asset.dec)}
                          </div>
                          <div
                            className={cn(
                              "text-[11px]",
                              isPositive1d ? "text-emerald-400" : "text-red-400"
                            )}
                          >
                            {asset.chg1d}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <span
                            className={cn(
                              "font-semibold",
                              ddVal <= -30
                                ? "text-red-400"
                                : ddVal <= -15
                                  ? "text-amber-400"
                                  : "text-muted-foreground"
                            )}
                          >
                            {asset.dd}
                          </span>
                          <div className="text-[10px] text-muted-foreground">
                            ATH {formatAssetPrice(asset.sym, asset.ath, asset.dec)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={cn(
                              "inline-flex min-w-[44px] items-center justify-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                              getRiskTone(asset.risk)
                            )}
                          >
                            {asset.risk}/10
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={getStanceBadgeVariant(asset)}>{asset.stance}</Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {asset.conviction}
                            </span>
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 font-mono text-[11px] tabular-nums text-emerald-400/90 md:table-cell">
                          {asset.buyZone}
                        </td>
                        <td className="hidden px-3 py-2.5 font-mono text-[11px] tabular-nums text-amber-400/90 lg:table-cell">
                          {asset.truckZone}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground group-hover:text-foreground">
                          <ChevronRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
