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
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Minus,
  ArrowUpRight,
  ShieldAlert,
  Target,
  BarChart3,
} from "lucide-react";
import type { DailyReport, KpiItem, GeoItem } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
  accent: string;
} {
  switch (tone) {
    case "up":
      return {
        sub: "text-emerald-400",
        accent: "border-t-emerald-500/60",
      };
    case "down":
      return {
        sub: "text-rose-400",
        accent: "border-t-rose-500/60",
      };
    case "warn":
      return {
        sub: "text-amber-400",
        accent: "border-t-amber-500/60",
      };
    default:
      return {
        sub: "text-muted-foreground",
        accent: "border-t-border",
      };
  }
}

function KpiToneIcon({ tone }: { tone: KpiItem["tone"] }) {
  switch (tone) {
    case "up":
      return <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />;
    case "down":
      return <TrendingDown className="h-3.5 w-3.5 text-rose-400" />;
    case "warn":
      return <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />;
    default:
      return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

function getImpactBadgeVariant(impact: GeoItem["impact"]): "bear" | "warn" | "secondary" {
  if (impact === "HIGH") return "bear";
  if (impact === "MEDIUM") return "warn";
  return "secondary";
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
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center justify-between gap-4 font-semibold text-foreground">
        <span className="font-mono">{item.ticker}</span>
        <span className={item.ytdNum >= 0 ? "text-emerald-400 tabular-nums" : "text-rose-400 tabular-nums"}>
          {item.ytdLabel} YTD
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{item.name}</div>
      <div className="mt-1 flex items-center justify-between gap-4 border-t border-border pt-1 text-[11px]">
        <span className="text-muted-foreground">1D Change</span>
        <span className="font-mono tabular-nums text-foreground">{item.chg1d}</span>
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
  const chartHeight = Math.max(360, ytdChartData.length * 26);

  return (
    <div className="space-y-5">
      {/* 8-Card Macro & FX Barometer Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Macro &amp; FX Barometer
          </h2>
          <Badge variant="outline" className="font-mono text-[10px]">
            {report.regime}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {report.kpis.slice(0, 8).map((kpi) => {
            const toneStyles = getKpiToneClasses(kpi.tone);
            return (
              <Card
                key={kpi.label}
                className={`border-t-2 ${toneStyles.accent} transition-colors hover:border-border/80`}
              >
                <CardContent className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {kpi.label}
                    </span>
                    <KpiToneIcon tone={kpi.tone} />
                  </div>
                  <div className="mt-1.5 truncate text-lg font-bold tracking-tight text-foreground tabular-nums">
                    {kpi.val}
                  </div>
                  <div className={`mt-1 truncate text-[11px] font-medium ${toneStyles.sub}`}>
                    {kpi.sub}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Main Split: YTD Performance Chart + Conviction Setups & Geopolitics */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Recharts Horizontal YTD BarChart */}
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              <CardTitle>Tracked Universe · YTD Performance (%)</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="bull" className="tabular-nums">
                {positiveCount} Up
              </Badge>
              <Badge variant="bear" className="tabular-nums">
                {negativeCount} Down
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div style={{ width: "100%", height: chartHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ytdChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(240 4% 16%)"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fill: "hsl(240 5% 58%)", fontSize: 11 }}
                    axisLine={{ stroke: "hsl(240 4% 20%)" }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="ticker"
                    width={58}
                    tick={{ fill: "hsl(0 0% 92%)", fontSize: 11, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="hsl(240 5% 36%)" strokeWidth={1} />
                  <Tooltip
                    content={<YtdTooltip />}
                    cursor={{ fill: "hsl(240 5% 14% / 0.65)" }}
                  />
                  <Bar
                    dataKey="ytdNum"
                    radius={[0, 3, 3, 0]}
                    barSize={16}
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
                        fill={entry.ytdNum >= 0 ? "#10b981" : "#f43f5e"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Click any bar to inspect live TradingView chart, valuation bands, and council thesis in the Asset Terminal.
            </p>
          </CardContent>
        </Card>

        {/* Right: Top Conviction Buy Setups + Top Geopolitical Risks */}
        <div className="space-y-5 xl:col-span-5">
          {/* Top Conviction Buy Setups */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-emerald-400" />
                <CardTitle>Top Conviction Buy Setups</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSwitchModule("terminal")}
                className="h-6 px-2 text-[11px] text-primary hover:text-primary"
              >
                Full Terminal
                <ArrowUpRight className="h-3 w-3" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 pt-1">
              {buySetups.map((asset) => (
                <button
                  key={asset.ticker}
                  type="button"
                  onClick={() => onOpenTicker(asset.ticker)}
                  className="group flex w-full items-center justify-between gap-3 rounded-md border border-border/70 bg-secondary/40 px-3 py-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-secondary/80"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-foreground group-hover:text-emerald-400">
                        {asset.ticker}
                      </span>
                      <span className="truncate text-[11px] text-muted-foreground">
                        {asset.name}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                      <span className="text-muted-foreground">
                        Buy Zone:{" "}
                        <span className="font-mono text-emerald-400">{asset.buyZone}</span>
                      </span>
                      <span className="text-muted-foreground">
                        Risk:{" "}
                        <span className="font-mono text-foreground tabular-nums">
                          {asset.risk}/10
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {asset.sym}
                      {asset.cur.toLocaleString(undefined, {
                        minimumFractionDigits: asset.dec,
                        maximumFractionDigits: asset.dec,
                      })}
                    </span>
                    <Badge variant="bull" className="text-[10px]">
                      {asset.conviction}
                    </Badge>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Top Geopolitical Risks Summary */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <CardTitle>Top Geopolitical Risks</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSwitchModule("geopolitics")}
                className="h-6 px-2 text-[11px] text-primary hover:text-primary"
              >
                Intel Desk
                <ArrowUpRight className="h-3 w-3" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-1">
              {topGeoRisks.map((geo, idx) => (
                <div
                  key={`${geo.region}-${idx}`}
                  className="rounded-md border border-border/70 bg-secondary/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {geo.region}
                    </span>
                    <Badge variant={getImpactBadgeVariant(geo.impact)} className="text-[10px]">
                      {geo.impact}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-foreground">
                    {geo.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {geo.detail}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
