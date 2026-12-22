"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react";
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
  { value: "all", label: "All" },
  { value: "etf", label: "ETFs" },
  { value: "tech", label: "Tech" },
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

function getStanceSignal(asset: AssetItem): { dot: string; text: string } {
  const s = asset.stance.toLowerCase();
  if (asset.isBuy || s.includes("buy") || s.includes("accumulate")) {
    return { dot: "bg-emerald-400", text: "text-emerald-400" };
  }
  if (s.includes("avoid") || s.includes("trim") || s.includes("sell") || s.includes("reduce")) {
    return { dot: "bg-red-400", text: "text-red-400" };
  }
  if (s.includes("watch") || s.includes("hold") || s.includes("wait")) {
    return { dot: "bg-amber-400", text: "text-amber-400" };
  }
  return { dot: "bg-muted-foreground/50", text: "text-muted-foreground" };
}

function getScatterColor(point: ScatterPoint): string {
  const s = point.stance.toLowerCase();
  if (point.isBuy || s.includes("buy") || s.includes("accumulate")) return "#34d399";
  if (s.includes("avoid") || s.includes("trim") || s.includes("sell") || s.includes("reduce")) {
    return "#f87171";
  }
  return "#fbbf24";
}

function getRiskColor(risk: number): string {
  if (risk <= 3) return "text-emerald-400";
  if (risk <= 6) return "text-amber-400";
  return "text-red-400";
}

function getSeatSignal(tone: CouncilSeat["tone"]): {
  dot: string;
  text: string;
} {
  switch (tone) {
    case "up":
      return { dot: "bg-emerald-400", text: "text-emerald-400" };
    case "down":
      return { dot: "bg-red-400", text: "text-red-400" };
    case "warn":
      return { dot: "bg-amber-400", text: "text-amber-400" };
    case "blue":
    default:
      return { dot: "bg-foreground", text: "text-foreground" };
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
    <div className="rounded-md border border-border bg-background px-3 py-2 text-xs shadow-md">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-1.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-xs font-semibold text-foreground">
            {item.ticker}
          </span>
          <span className="text-[11px] text-muted-foreground">{item.name}</span>
        </div>
        <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
          {item.priceFormatted}
        </span>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-x-5 gap-y-1 text-[11px]">
        <span className="text-muted-foreground">Drawdown (ATH)</span>
        <span className="text-right font-mono font-medium text-red-400 tabular-nums">
          {item.ddLabel}
        </span>
        <span className="text-muted-foreground">Risk Score</span>
        <span className="text-right font-mono font-medium text-foreground tabular-nums">
          {item.risk}/10
        </span>
        <span className="text-muted-foreground">IC Stance</span>
        <span
          className={cn(
            "text-right font-mono font-medium",
            item.isBuy ? "text-emerald-400" : "text-amber-400"
          )}
        >
          {item.stance}
        </span>
        <span className="text-muted-foreground">Conviction</span>
        <span className="text-right font-mono text-foreground">{item.conviction}</span>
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

  const totalBuyCount = React.useMemo(
    () => report.assets.filter((a) => a.isBuy).length,
    [report.assets]
  );

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3 w-3 text-foreground" />
    ) : (
      <ArrowDown className="h-3 w-3 text-foreground" />
    );
  };

  return (
    <div className="space-y-4">
      {/* Hairline-Divided 3-Seat IC Memo Strip */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Investment Committee Deliberation · 3-Seat Council
          </h2>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
            <span className="text-muted-foreground">Regime</span>
            <span className="text-foreground">{report.regime}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-3">
          {report.councilSeats.map((seat) => {
            const signal = getSeatSignal(seat.tone);
            return (
              <div key={seat.seat} className="flex flex-col gap-2 bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-tight text-foreground">
                    {seat.seat}
                  </h3>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                      signal.text
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", signal.dot)} />
                    {seat.bias}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {seat.summary}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monochrome Recharts Asymmetry Map ScatterChart */}
      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
              Asymmetry Map · Drawdown from ATH vs. Risk Score
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Deeper drawdown at lower structural risk signals asymmetric entry opportunity. Click any node to open the Asset Terminal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Buy / Accumulate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Watch / Hold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              Avoid / Trim
            </span>
          </div>
        </div>

        <div className="px-3 py-3">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 14, right: 20, bottom: 24, left: 4 }}>
                <CartesianGrid
                  stroke="hsl(220 11% 14%)"
                  strokeDasharray="2 3"
                  vertical
                  horizontal
                />
                <XAxis
                  type="number"
                  dataKey="ddDepth"
                  name="Drawdown from ATH"
                  domain={[0, "dataMax + 8"]}
                  tickFormatter={(v: number) => `-${Math.round(v)}%`}
                  tick={{
                    fill: "hsl(220 9% 52%)",
                    fontSize: 10,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                  stroke="hsl(220 11% 18%)"
                  tickLine={false}
                  label={{
                    value: "DRAWDOWN FROM ATH (%)",
                    position: "insideBottom",
                    offset: -14,
                    fill: "hsl(220 9% 46%)",
                    fontSize: 9,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="risk"
                  name="Risk Score"
                  domain={[0, 10]}
                  ticks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
                  tick={{
                    fill: "hsl(220 9% 52%)",
                    fontSize: 10,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                  stroke="hsl(220 11% 18%)"
                  tickLine={false}
                  label={{
                    value: "RISK SCORE (1–10)",
                    angle: -90,
                    position: "insideLeft",
                    offset: 12,
                    fill: "hsl(220 9% 46%)",
                    fontSize: 9,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                />
                <ZAxis range={[76, 76]} />
                <ReferenceLine
                  x={25}
                  stroke="hsl(220 9% 28%)"
                  strokeDasharray="3 3"
                  label={{
                    value: "-25% VALUE ZONE",
                    position: "insideTopRight",
                    fill: "hsl(220 9% 48%)",
                    fontSize: 9,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                />
                <ReferenceLine
                  y={5}
                  stroke="hsl(220 9% 28%)"
                  strokeDasharray="3 3"
                  label={{
                    value: "MID RISK (5)",
                    position: "insideBottomLeft",
                    fill: "hsl(220 9% 48%)",
                    fontSize: 9,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "2 2", stroke: "hsl(220 9% 36%)" }}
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
                      fillOpacity={0.9}
                      stroke="#0A0B0D"
                      strokeWidth={1.5}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Dense, Sortable Institutional IC Action Matrix */}
      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-col gap-2.5 border-b border-border px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
              Investment Committee Action Matrix
            </h3>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              {summaryStats.total}/{report.assets.length} TRACKED ·{" "}
              <span className="text-emerald-400">{summaryStats.buys} BUYS</span> · AVG DD{" "}
              <span className="text-red-400">{summaryStats.avgDd.toFixed(1)}%</span> · AVG RISK{" "}
              <span className="text-foreground">{summaryStats.avgRisk.toFixed(1)}/10</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center divide-x divide-border overflow-hidden rounded-md border border-border bg-background">
              {CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    className={cn(
                      "h-7 px-2.5 text-[10px] font-semibold uppercase tracking-wider transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setBuyOnly((prev) => !prev)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider tabular-nums transition-colors",
                buyOnly
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  buyOnly ? "bg-emerald-600" : "bg-emerald-400"
                )}
              />
              Buy-Only ({totalBuyCount})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-background/60 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2">
                  <button
                    type="button"
                    onClick={() => handleSort("ticker")}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    Asset {renderSortIcon("ticker")}
                  </button>
                </th>
                <th className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("cur")}
                    className="inline-flex items-center justify-end gap-1 hover:text-foreground"
                  >
                    Price / 1D {renderSortIcon("cur")}
                  </button>
                </th>
                <th className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("dd")}
                    className="inline-flex items-center justify-end gap-1 hover:text-foreground"
                  >
                    Drawdown {renderSortIcon("dd")}
                  </button>
                </th>
                <th className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("risk")}
                    className="inline-flex items-center justify-end gap-1 hover:text-foreground"
                  >
                    Risk {renderSortIcon("risk")}
                  </button>
                </th>
                <th className="px-3 py-2">IC Stance &amp; Conviction</th>
                <th className="hidden px-3 py-2 md:table-cell">Buy Zone</th>
                <th className="hidden px-3 py-2 lg:table-cell">Truck Zone</th>
                <th className="w-8 px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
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
                  const stanceSignal = getStanceSignal(asset);
                  return (
                    <tr
                      key={asset.ticker}
                      onClick={() => onOpenTicker(asset.ticker)}
                      className="group cursor-pointer transition-colors hover:bg-accent/50"
                    >
                      <td className="px-4 py-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-xs font-semibold text-foreground">
                            {asset.ticker}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground/80">
                            {CATEGORY_LABELS[asset.cat]}
                          </span>
                        </div>
                        <div className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted-foreground">
                          {asset.name}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        <div className="text-xs font-medium text-foreground">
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
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        <span
                          className={cn(
                            "text-xs font-medium",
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
                      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
                        <span className={cn("font-semibold", getRiskColor(asset.risk))}>
                          {asset.risk}
                        </span>
                        <span className="text-muted-foreground">/10</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide",
                              stanceSignal.text
                            )}
                          >
                            <span
                              className={cn("h-1.5 w-1.5 rounded-full", stanceSignal.dot)}
                            />
                            {asset.stance}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {asset.conviction}
                          </span>
                        </div>
                      </td>
                      <td className="hidden px-3 py-2 font-mono text-[11px] tabular-nums text-emerald-400 md:table-cell">
                        {asset.buyZone}
                      </td>
                      <td className="hidden px-3 py-2 font-mono text-[11px] tabular-nums text-amber-400 lg:table-cell">
                        {asset.truckZone}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground group-hover:text-foreground">
                        <ChevronRight className="ml-auto h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
