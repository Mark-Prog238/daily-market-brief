"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import { ArrowUpRight } from "lucide-react";
import type { DailyReport, KpiItem, GeoItem } from "@/lib/types";
import { cn, formatAssetPrice } from "@/lib/utils";

interface OverviewModuleProps {
  report: DailyReport;
  onOpenTicker: (t: string) => void;
  onSwitchModule: (m: string) => void;
}

interface YtdChartDatum {
  ticker: string;
  name: string;
  ytdNum: number;
  ytdLabel: string;
  chg1d: string;
  cat: string;
}

function parsePercent(val: string): number {
  const cleaned = val.replace(/[^0-9.-]/g, "");
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function getKpiToneClasses(tone: KpiItem["tone"]): {
  sub: string;
  dot: string;
} {
  switch (tone) {
    case "up":
      return {
        sub: "text-emerald-400",
        dot: "bg-emerald-400",
      };
    case "down":
      return {
        sub: "text-red-400",
        dot: "bg-red-400",
      };
    case "warn":
      return {
        sub: "text-amber-400",
        dot: "bg-amber-400",
      };
    default:
      return {
        sub: "text-muted-foreground",
        dot: "bg-muted-foreground/40",
      };
  }
}

function getGeoImpactTone(impact: GeoItem["impact"]): {
  dot: string;
  text: string;
} {
  if (impact === "HIGH") {
    return { dot: "bg-red-400", text: "text-red-400" };
  }
  if (impact === "MEDIUM") {
    return { dot: "bg-amber-400", text: "text-amber-400" };
  }
  return { dot: "bg-muted-foreground/50", text: "text-muted-foreground" };
}

function getRiskColor(risk: number): string {
  if (risk <= 3) return "text-emerald-400";
  if (risk <= 6) return "text-amber-400";
  return "text-red-400";
}

function YtdTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: YtdChartDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const chgNeg = item.chg1d.trim().startsWith("-");
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2 text-xs shadow-md">
      <div className="flex items-center justify-between gap-5 font-mono">
        <span className="font-semibold text-foreground">{item.ticker}</span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            item.ytdNum >= 0 ? "text-emerald-400" : "text-red-400"
          )}
        >
          {item.ytdLabel} YTD
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{item.name}</div>
      <div className="mt-1.5 flex items-center justify-between gap-5 border-t border-border pt-1 text-[11px]">
        <span className="uppercase tracking-wider text-muted-foreground">1D</span>
        <span
          className={cn(
            "font-mono tabular-nums",
            chgNeg ? "text-red-400" : "text-emerald-400"
          )}
        >
          {item.chg1d}
        </span>
      </div>
    </div>
  );
}

export function OverviewModule({
  report,
  onOpenTicker,
  onSwitchModule,
}: OverviewModuleProps) {
  const ytdChartData = React.useMemo<YtdChartDatum[]>(() => {
    return [...report.assets]
      .map((asset) => ({
        ticker: asset.ticker,
        name: asset.name,
        ytdNum: parsePercent(asset.ytd),
        ytdLabel: asset.ytd,
        chg1d: asset.chg1d,
        cat: asset.cat,
      }))
      .sort((a, b) => b.ytdNum - a.ytdNum);
  }, [report.assets]);

  const buySetups = React.useMemo(() => {
    const buys = report.assets.filter((a) => a.isBuy);
    const list = buys.length > 0 ? buys : report.assets.slice(0, 5);
    return [...list].sort((a, b) => a.risk - b.risk);
  }, [report.assets]);

  const topGeoRisks = React.useMemo(() => {
    const rank: Record<GeoItem["impact"], number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return [...report.geopolitics]
      .sort((a, b) => rank[a.impact] - rank[b.impact])
      .slice(0, 4);
  }, [report.geopolitics]);

  const positiveCount = ytdChartData.filter((d) => d.ytdNum >= 0).length;
  const negativeCount = ytdChartData.length - positiveCount;
  const chartHeight = Math.max(360, ytdChartData.length * 25);

  return (
    <div className="space-y-4">
      {/* 8-Cell Edge-to-Edge Hairline-Divided Macro & FX Strip */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Macro &amp; FX Barometer
          </h2>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
            <span className="text-muted-foreground">Regime</span>
            <span className="text-foreground">{report.regime}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4 xl:grid-cols-8">
          {report.kpis.slice(0, 8).map((kpi) => {
            const toneStyles = getKpiToneClasses(kpi.tone);
            return (
              <div
                key={kpi.label}
                className="flex flex-col justify-between bg-card px-3 py-2.5 transition-colors hover:bg-accent/40"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {kpi.label}
                  </span>
                  <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", toneStyles.dot)} />
                </div>
                <div className="mt-1.5 truncate font-mono text-[15px] font-semibold tracking-tight text-foreground tabular-nums">
                  {kpi.val}
                </div>
                <div
                  className={cn(
                    "mt-0.5 truncate font-mono text-[11px] tabular-nums",
                    toneStyles.sub
                  )}
                >
                  {kpi.sub}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Split: YTD Performance Chart + Conviction Table & Geopolitics */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Recharts Horizontal YTD BarChart */}
        <section className="flex flex-col overflow-hidden rounded-md border border-border bg-card xl:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
              Tracked Universe · YTD Performance (%)
            </h3>
            <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {positiveCount} UP
              </span>
              <span className="text-border">/</span>
              <span className="inline-flex items-center gap-1.5 text-red-400">
                <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                {negativeCount} DN
              </span>
            </div>
          </div>

          <div className="flex-1 px-3 py-3">
            <div style={{ width: "100%", height: chartHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ytdChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="2 3"
                    stroke="hsl(220 11% 14%)"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{
                      fill: "hsl(220 9% 52%)",
                      fontSize: 10,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                    axisLine={{ stroke: "hsl(220 11% 18%)" }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="ticker"
                    width={54}
                    tick={{
                      fill: "hsl(220 15% 88%)",
                      fontSize: 11,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="hsl(220 9% 32%)" strokeWidth={1} />
                  <Tooltip
                    content={<YtdTooltip />}
                    cursor={{ fill: "hsl(220 12% 13% / 0.65)" }}
                  />
                  <Bar
                    dataKey="ytdNum"
                    radius={[0, 2, 2, 0]}
                    barSize={14}
                    onClick={(_data, index) => {
                      const target = ytdChartData[index];
                      if (target) {
                        onOpenTicker(target.ticker);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    {ytdChartData.map((entry) => (
                      <Cell
                        key={entry.ticker}
                        fill={entry.ytdNum >= 0 ? "#34d399" : "#f87171"}
                        fillOpacity={0.85}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-border bg-background/40 px-4 py-2 text-[11px] text-muted-foreground">
            Select any bar to open the live TradingView chart, range structure, and council thesis in the Asset Terminal.
          </div>
        </section>

        {/* Right: Top Conviction Buy Setups + Top Geopolitical Risks */}
        <div className="space-y-4 xl:col-span-5">
          {/* Top Conviction Buy Setups Table */}
          <section className="overflow-hidden rounded-md border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Top Conviction Setups
              </h3>
              <button
                type="button"
                onClick={() => onSwitchModule("terminal")}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
              >
                Terminal
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/60 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2">Asset</th>
                    <th className="px-2.5 py-2 text-right">Last</th>
                    <th className="px-2.5 py-2">Buy Zone</th>
                    <th className="px-2.5 py-2 text-right">Risk</th>
                    <th className="px-4 py-2 text-right">Conviction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {buySetups.map((asset) => (
                    <tr
                      key={asset.ticker}
                      onClick={() => onOpenTicker(asset.ticker)}
                      className="group cursor-pointer transition-colors hover:bg-accent/50"
                    >
                      <td className="px-4 py-2">
                        <div className="font-mono text-xs font-semibold text-foreground">
                          {asset.ticker}
                        </div>
                        <div className="max-w-[120px] truncate text-[10px] text-muted-foreground">
                          {asset.name}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono text-xs tabular-nums text-foreground">
                        {formatAssetPrice(asset.sym, asset.cur, asset.dec)}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[11px] tabular-nums text-emerald-400">
                        {asset.buyZone}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono text-[11px] tabular-nums">
                        <span className={getRiskColor(asset.risk)}>{asset.risk}</span>
                        <span className="text-muted-foreground">/10</span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <span className="inline-flex items-center justify-end gap-1.5 font-mono text-[11px] text-foreground">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          {asset.conviction}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Top Geopolitical Risks Summary */}
          <section className="overflow-hidden rounded-md border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                Geopolitical Risk Desk
              </h3>
              <button
                type="button"
                onClick={() => onSwitchModule("geopolitics")}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
              >
                Intel Desk
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>

            <div className="divide-y divide-border">
              {topGeoRisks.map((geo, idx) => {
                const tone = getGeoImpactTone(geo.impact);
                return (
                  <div
                    key={`${geo.region}-${idx}`}
                    className="px-4 py-2.5 transition-colors hover:bg-accent/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        {geo.region}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                          tone.text
                        )}
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
                        {geo.impact}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-foreground">
                      {geo.title}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      {geo.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
