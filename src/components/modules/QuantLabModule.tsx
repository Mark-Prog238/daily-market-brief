"use client";

import * as React from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Coins,
  Layers,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AssetItem } from "@/lib/types";
import { cn, formatAssetPrice } from "@/lib/utils";

type QuantTab = "kelly" | "tranche" | "dca" | "fx";
type KellyFraction = 0.25 | 0.5 | 1;
type SplitPresetKey = "balanced" | "defensive" | "front";

interface SplitPreset {
  key: SplitPresetKey;
  label: string;
  weights: [number, number, number];
}

const SPLIT_PRESETS: SplitPreset[] = [
  { key: "balanced", label: "Balanced 30/40/30", weights: [0.3, 0.4, 0.3] },
  { key: "defensive", label: "Defensive 20/30/50", weights: [0.2, 0.3, 0.5] },
  { key: "front", label: "Front-Loaded 50/30/20", weights: [0.5, 0.3, 0.2] },
];

const DRAWDOWN_BENCHMARKS: { drawdown: number; recovery: number; reference: string }[] = [
  { drawdown: 10, recovery: 11.1, reference: "Routine Pullback" },
  { drawdown: 20, recovery: 25.0, reference: "Bear Market Threshold" },
  { drawdown: 30, recovery: 42.9, reference: "Deep Cyclical Drawdown" },
  { drawdown: 42, recovery: 72.4, reference: "NVDA Drawdown Case" },
  { drawdown: 50, recovery: 100.0, reference: "50% Capital Halving" },
  { drawdown: 64.4, recovery: 180.9, reference: "BTC Cycle Drawdown" },
  { drawdown: 80, recovery: 400.0, reference: "SOL Extreme Drawdown" },
];

const FX_SCENARIOS = [0.95, 0.98, 1.0, 1.03, 1.05, 1.07, 1.1, 1.12, 1.15, 1.18, 1.2];

function formatEur(value: number, maxFractionDigits = 0): string {
  return (
    "€" +
    value.toLocaleString("en-US", {
      minimumFractionDigits: maxFractionDigits,
      maximumFractionDigits: maxFractionDigits,
    })
  );
}

function safeNum(raw: string, fallback = 0): number {
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

interface DcaPoint {
  year: number;
  label: string;
  invested: number;
  projected: number;
}

interface DcaTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DcaPoint }>;
}

function DcaTooltip({ active, payload }: DcaTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;
  const gain = pt.projected - pt.invested;

  return (
    <div className="rounded-lg border border-border bg-zinc-950/95 px-3 py-2 text-xs shadow-xl">
      <div className="border-b border-border/70 pb-1 font-semibold text-foreground">
        Year {pt.year}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
        <span className="text-muted-foreground">Total Invested</span>
        <span className="text-right font-mono text-foreground">{formatEur(pt.invested)}</span>
        <span className="text-muted-foreground">Projected Value</span>
        <span className="text-right font-mono font-semibold text-emerald-400">
          {formatEur(pt.projected)}
        </span>
        <span className="text-muted-foreground">Compounding Gain</span>
        <span className="text-right font-mono text-primary">
          {gain >= 0 ? "+" : ""}
          {formatEur(gain)}
        </span>
      </div>
    </div>
  );
}

export function QuantLabModule({ assets }: { assets: AssetItem[] }) {
  const [activeTab, setActiveTab] = React.useState<QuantTab>("kelly");

  // --- Calculator 1: Kelly Criterion & Risk Sizing ---
  const [portfolioEur, setPortfolioEur] = React.useState<string>("100000");
  const [winProbPct, setWinProbPct] = React.useState<string>("55");
  const [rewardRisk, setRewardRisk] = React.useState<string>("2.2");
  const [kellyFraction, setKellyFraction] = React.useState<KellyFraction>(0.5);
  const [stopLossPct, setStopLossPct] = React.useState<string>("12");

  // --- Calculator 2: 3-Tranche Scaling Simulator ---
  const [selectedTicker, setSelectedTicker] = React.useState<string>(assets[0]?.ticker ?? "");
  const [trancheBudgetEur, setTrancheBudgetEur] = React.useState<string>("10000");
  const [splitPreset, setSplitPreset] = React.useState<SplitPresetKey>("balanced");
  const [tranchePrices, setTranchePrices] = React.useState<[string, string, string]>(() => {
    const first = assets[0];
    if (!first) return ["100", "90", "80"];
    return [
      first.cur.toFixed(first.dec),
      (first.cur * 0.92).toFixed(first.dec),
      (first.cur * 0.82).toFixed(first.dec),
    ];
  });

  const selectedAsset = React.useMemo(
    () => assets.find((a) => a.ticker === selectedTicker) ?? assets[0],
    [assets, selectedTicker]
  );

  const handleSelectAsset = (ticker: string) => {
    setSelectedTicker(ticker);
    const found = assets.find((a) => a.ticker === ticker);
    if (found) {
      setTranchePrices([
        found.cur.toFixed(found.dec),
        (found.cur * 0.92).toFixed(found.dec),
        (found.cur * 0.82).toFixed(found.dec),
      ]);
    }
  };

  // --- Calculator 3: Drawdown Recovery & DCA Compounding ---
  const [initialCapitalEur, setInitialCapitalEur] = React.useState<string>("25000");
  const [monthlyDcaEur, setMonthlyDcaEur] = React.useState<string>("1000");
  const [annualReturnPct, setAnnualReturnPct] = React.useState<string>("12");
  const [horizonYears, setHorizonYears] = React.useState<string>("10");

  // --- Calculator 4: EUR/USD Currency Impact Matrix ---
  const [usdReturnPct, setUsdReturnPct] = React.useState<string>("15");
  const [entryEurUsd, setEntryEurUsd] = React.useState<string>("1.07");

  // Kelly computations
  const kellyMetrics = React.useMemo(() => {
    const port = Math.max(0, safeNum(portfolioEur, 0));
    const p = Math.min(1, Math.max(0, safeNum(winProbPct, 0) / 100));
    const q = 1 - p;
    const b = Math.max(0.01, safeNum(rewardRisk, 1));
    const stop = Math.min(100, Math.max(0.1, safeNum(stopLossPct, 10)));

    const rawKelly = p - q / b;
    const optimalKellyPct = rawKelly * 100;
    const fractionalAllocPct = Math.max(0, rawKelly) * kellyFraction * 100;
    const positionEur = port * (fractionalAllocPct / 100);
    const maxLossEur = positionEur * (stop / 100);
    const portfolioRiskPct = port > 0 ? (maxLossEur / port) * 100 : 0;
    const evPerR = p * b - q;

    const guardrails: { level: "ok" | "warn" | "danger"; text: string }[] = [];
    if (rawKelly <= 0) {
      guardrails.push({
        level: "danger",
        text: "Negative expectancy edge (Kelly <= 0%). Do not allocate capital until R:R or win rate improves.",
      });
    } else {
      if (fractionalAllocPct > 25) {
        guardrails.push({
          level: "warn",
          text: `Position exceeds 25% single-asset concentration cap (${fractionalAllocPct.toFixed(1)}%). Consider Quarter-Kelly (0.25x).`,
        });
      }
      if (portfolioRiskPct > 2.0) {
        guardrails.push({
          level: "warn",
          text: `Stop-loss portfolio risk is ${portfolioRiskPct.toFixed(2)}% (institutional limit: <= 2.0% per trade). Tighten stop or reduce size.`,
        });
      } else {
        guardrails.push({
          level: "ok",
          text: `Portfolio risk at stop (${portfolioRiskPct.toFixed(2)}%) sits within the <= 2.0% institutional risk-of-ruin guardrail.`,
        });
      }
      if (kellyFraction === 1) {
        guardrails.push({
          level: "warn",
          text: "Full Kelly (1.0x) maximizes long-term geometric growth but carries severe drawdown volatility. Most funds cap at 0.25x–0.5x.",
        });
      } else {
        guardrails.push({
          level: "ok",
          text: `${kellyFraction}x Fractional Kelly reduces variance by ${Math.round((1 - kellyFraction * kellyFraction) * 100)}% while preserving ${Math.round((2 * kellyFraction - kellyFraction * kellyFraction) * 100)}% of optimal growth rate.`,
        });
      }
    }

    return {
      optimalKellyPct,
      fractionalAllocPct,
      positionEur,
      maxLossEur,
      portfolioRiskPct,
      evPerR,
      guardrails,
    };
  }, [portfolioEur, winProbPct, rewardRisk, kellyFraction, stopLossPct]);

  // Tranche computations
  const trancheMetrics = React.useMemo(() => {
    const preset = SPLIT_PRESETS.find((s) => s.key === splitPreset) ?? SPLIT_PRESETS[0];
    const budget = Math.max(0, safeNum(trancheBudgetEur, 0));
    const prices = tranchePrices.map((p) => Math.max(0.000001, safeNum(p, 0)));

    const legs = preset.weights.map((weight, idx) => {
      const allocEur = budget * weight;
      const price = prices[idx];
      const units = price > 0 ? allocEur / price : 0;
      return {
        label: `Tranche ${idx + 1}`,
        weightPct: Math.round(weight * 100),
        allocEur,
        price,
        units,
      };
    });

    const totalUnits = legs.reduce((acc, l) => acc + l.units, 0);
    const blendedAvg = totalUnits > 0 ? budget / totalUnits : 0;
    const cur = selectedAsset?.cur ?? 0;
    const ath = selectedAsset?.ath ?? 0;

    const discountVsCurPct = cur > 0 && blendedAvg > 0 ? ((cur - blendedAvg) / cur) * 100 : 0;
    const upsideToAthPct = ath > 0 && blendedAvg > 0 ? ((ath - blendedAvg) / blendedAvg) * 100 : 0;
    const valueAtAth = totalUnits * ath;

    return {
      legs,
      totalUnits,
      blendedAvg,
      discountVsCurPct,
      upsideToAthPct,
      valueAtAth,
    };
  }, [splitPreset, trancheBudgetEur, tranchePrices, selectedAsset]);

  // DCA Compounding computations
  const dcaData = React.useMemo(() => {
    const initial = Math.max(0, safeNum(initialCapitalEur, 0));
    const monthly = Math.max(0, safeNum(monthlyDcaEur, 0));
    const annualRate = Math.max(-50, Math.min(100, safeNum(annualReturnPct, 0))) / 100;
    const years = Math.min(20, Math.max(1, Math.round(safeNum(horizonYears, 10))));
    const monthlyRate = annualRate / 12;

    const points: DcaPoint[] = [];
    let balance = initial;
    let invested = initial;

    points.push({
      year: 0,
      label: "Y0",
      invested: Math.round(invested),
      projected: Math.round(balance),
    });

    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        balance = balance * (1 + monthlyRate) + monthly;
        invested += monthly;
      }
      points.push({
        year: y,
        label: `Y${y}`,
        invested: Math.round(invested),
        projected: Math.round(balance),
      });
    }

    const last = points[points.length - 1];
    const totalGain = last.projected - last.invested;
    const multiple = last.invested > 0 ? last.projected / last.invested : 0;

    return { points, finalInvested: last.invested, finalValue: last.projected, totalGain, multiple };
  }, [initialCapitalEur, monthlyDcaEur, annualReturnPct, horizonYears]);

  // EUR/USD FX Impact Matrix computations
  const fxMatrix = React.useMemo(() => {
    const rUsd = safeNum(usdReturnPct, 0);
    const entry = Math.max(0.5, safeNum(entryEurUsd, 1.07));

    return FX_SCENARIOS.map((exitFx) => {
      const fxMovePct = ((exitFx - entry) / entry) * 100;
      const fxImpactPct = (entry / exitFx - 1) * 100;
      const realEurReturnPct = ((1 + rUsd / 100) * (entry / exitFx) - 1) * 100;
      const breakevenUsdPct = (exitFx / entry - 1) * 100;
      const isEntryRow = Math.abs(exitFx - entry) < 0.005;

      return {
        exitFx,
        fxMovePct,
        fxImpactPct,
        realEurReturnPct,
        breakevenUsdPct,
        isEntryRow,
      };
    });
  }, [usdReturnPct, entryEurUsd]);

  const tabs: { id: QuantTab; label: string; icon: React.ReactNode }[] = [
    { id: "kelly", label: "Kelly & Risk Sizing", icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { id: "tranche", label: "3-Tranche Simulator", icon: <Layers className="h-3.5 w-3.5" /> },
    { id: "dca", label: "Drawdown & DCA", icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: "fx", label: "EUR/USD FX Matrix", icon: <Coins className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tab Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Quant &amp; Risk Lab
          </h2>
          <Badge variant="outline" className="font-mono text-[10px]">
            4 INSTITUTIONAL MODELS
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={activeTab === tab.id ? "default" : "secondary"}
              onClick={() => setActiveTab(tab.id)}
              className="h-8 px-3 text-xs"
            >
              {tab.icon}
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* TAB 1: Kelly Criterion & Risk Sizing */}
      {activeTab === "kelly" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-foreground">Position Sizing Parameters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Portfolio Size (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    value={portfolioEur}
                    onChange={(e) => setPortfolioEur(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Stop-Loss (%)
                  </label>
                  <Input
                    type="number"
                    min={0.5}
                    max={100}
                    step={0.5}
                    value={stopLossPct}
                    onChange={(e) => setStopLossPct(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Win Probability (%)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={99}
                    step={1}
                    value={winProbPct}
                    onChange={(e) => setWinProbPct(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Reward-to-Risk Ratio (R)
                  </label>
                  <Input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={rewardRisk}
                    onChange={(e) => setRewardRisk(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Fractional Kelly Multiplier
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([0.25, 0.5, 1] as KellyFraction[]).map((frac) => (
                    <Button
                      key={frac}
                      type="button"
                      size="sm"
                      variant={kellyFraction === frac ? "default" : "secondary"}
                      onClick={() => setKellyFraction(frac)}
                      className="font-mono text-xs"
                    >
                      {frac.toFixed(frac === 1 ? 1 : 2)}x{" "}
                      {frac === 0.25 ? "Quarter" : frac === 0.5 ? "Half" : "Full"}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-foreground">Kelly Sizing Output &amp; Guardrails</CardTitle>
              <Badge variant={kellyMetrics.evPerR > 0 ? "bull" : "bear"} className="font-mono">
                EV: {kellyMetrics.evPerR >= 0 ? "+" : ""}
                {kellyMetrics.evPerR.toFixed(2)}R
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Optimal Kelly
                  </div>
                  <div
                    className={cn(
                      "mt-1 font-mono text-lg font-bold tabular-nums",
                      kellyMetrics.optimalKellyPct > 0 ? "text-foreground" : "text-red-400"
                    )}
                  >
                    {kellyMetrics.optimalKellyPct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Fractional Alloc
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-primary">
                    {kellyMetrics.fractionalAllocPct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    EUR Position Size
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-400">
                    {formatEur(kellyMetrics.positionEur)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Max Loss at Stop
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-red-400">
                    -{formatEur(kellyMetrics.maxLossEur)}
                  </div>
                  <div className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {kellyMetrics.portfolioRiskPct.toFixed(2)}% of NAV
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Risk-of-Ruin Guardrails
                </div>
                {kellyMetrics.guardrails.map((g, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-start gap-2 rounded-md border px-3 py-2 text-xs",
                      g.level === "danger" &&
                        "border-red-500/30 bg-red-500/10 text-red-300",
                      g.level === "warn" &&
                        "border-amber-500/30 bg-amber-500/10 text-amber-300",
                      g.level === "ok" &&
                        "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    )}
                  >
                    {g.level === "ok" ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{g.text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: 3-Tranche Scaling & Blended Entry Simulator */}
      {activeTab === "tranche" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-foreground">Tranche Ladder Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Select Tracked Asset
                  </label>
                  <select
                    value={selectedAsset?.ticker ?? ""}
                    onChange={(e) => handleSelectAsset(e.target.value)}
                    className="flex h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {assets.map((a) => (
                      <option key={a.ticker} value={a.ticker}>
                        {a.ticker} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Total Budget (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={500}
                    value={trancheBudgetEur}
                    onChange={(e) => setTrancheBudgetEur(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Allocation Split Preset
                </label>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {SPLIT_PRESETS.map((preset) => (
                    <Button
                      key={preset.key}
                      type="button"
                      size="sm"
                      variant={splitPreset === preset.key ? "default" : "secondary"}
                      onClick={() => setSplitPreset(preset.key)}
                      className="text-[11px]"
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Editable Entry Prices ({selectedAsset?.sym ?? "$"})</span>
                  {selectedAsset && (
                    <span className="font-mono tabular-nums">
                      Spot: {formatAssetPrice(selectedAsset.sym, selectedAsset.cur, selectedAsset.dec)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        T{idx + 1} ({trancheMetrics.legs[idx]?.weightPct}%)
                      </label>
                      <Input
                        type="number"
                        step="any"
                        min={0}
                        value={tranchePrices[idx]}
                        onChange={(e) => {
                          const next: [string, string, string] = [...tranchePrices] as [
                            string,
                            string,
                            string,
                          ];
                          next[idx] = e.target.value;
                          setTranchePrices(next);
                        }}
                        className="font-mono tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-foreground">
                Blended Execution Summary {selectedAsset ? `· ${selectedAsset.ticker}` : ""}
              </CardTitle>
              {selectedAsset && (
                <Badge variant="outline" className="font-mono tabular-nums">
                  ATH: {formatAssetPrice(selectedAsset.sym, selectedAsset.ath, selectedAsset.dec)}
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Blended Avg Entry
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-foreground">
                    {selectedAsset
                      ? formatAssetPrice(
                          selectedAsset.sym,
                          trancheMetrics.blendedAvg,
                          selectedAsset.dec
                        )
                      : trancheMetrics.blendedAvg.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Total Units
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-primary">
                    {trancheMetrics.totalUnits.toLocaleString("en-US", {
                      maximumFractionDigits: 4,
                    })}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Discount vs Spot
                  </div>
                  <div
                    className={cn(
                      "mt-1 font-mono text-base font-bold tabular-nums",
                      trancheMetrics.discountVsCurPct >= 0
                        ? "text-emerald-400"
                        : "text-red-400"
                    )}
                  >
                    {trancheMetrics.discountVsCurPct >= 0 ? "-" : "+"}
                    {Math.abs(trancheMetrics.discountVsCurPct).toFixed(2)}%
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Upside to ATH
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-400">
                    +{trancheMetrics.upsideToAthPct.toFixed(1)}%
                  </div>
                  <div className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    ATH Val: {formatEur(trancheMetrics.valueAtAth)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2">Tranche</th>
                      <th className="px-3 py-2 text-right">Weight</th>
                      <th className="px-3 py-2 text-right">Budget</th>
                      <th className="px-3 py-2 text-right">Entry Price</th>
                      <th className="px-3 py-2 text-right">Units Acquired</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                    {trancheMetrics.legs.map((leg) => (
                      <tr key={leg.label}>
                        <td className="px-3 py-2 font-sans font-medium text-foreground">
                          {leg.label}
                        </td>
                        <td className="px-3 py-2 text-right text-muted-foreground">
                          {leg.weightPct}%
                        </td>
                        <td className="px-3 py-2 text-right text-foreground">
                          {formatEur(leg.allocEur)}
                        </td>
                        <td className="px-3 py-2 text-right text-foreground">
                          {selectedAsset
                            ? formatAssetPrice(selectedAsset.sym, leg.price, selectedAsset.dec)
                            : leg.price.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right text-primary">
                          {leg.units.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Drawdown Recovery & DCA Compounding */}
      {activeTab === "dca" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-foreground">DCA Compounding Trajectory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Initial (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    value={initialCapitalEur}
                    onChange={(e) => setInitialCapitalEur(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Monthly DCA (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={100}
                    value={monthlyDcaEur}
                    onChange={(e) => setMonthlyDcaEur(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Annual Return (%)
                  </label>
                  <Input
                    type="number"
                    min={-50}
                    max={100}
                    step={0.5}
                    value={annualReturnPct}
                    onChange={(e) => setAnnualReturnPct(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Horizon (1–20 Yrs)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    value={horizonYears}
                    onChange={(e) => setHorizonYears(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-md border border-border bg-secondary/30 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Total Invested
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                    {formatEur(dcaData.finalInvested)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Projected Value
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-400">
                    {formatEur(dcaData.finalValue)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/30 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Net Gain / Multiple
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-primary">
                    {dcaData.multiple.toFixed(2)}x
                  </div>
                </div>
              </div>

              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dcaData.points}
                    margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="dcaProjectedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="dcaInvestedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="hsl(240 4% 16%)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      stroke="#3f3f46"
                    />
                    <YAxis
                      tickFormatter={(v: number) =>
                        v >= 1000000
                          ? `€${(v / 1000000).toFixed(1)}M`
                          : `€${Math.round(v / 1000)}k`
                      }
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      stroke="#3f3f46"
                      width={56}
                    />
                    <Tooltip content={<DcaTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="projected"
                      name="Projected Value"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#dcaProjectedGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="invested"
                      name="Total Invested"
                      stroke="#3b82f6"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fill="url(#dcaInvestedGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-foreground">Drawdown Recovery Reference Table</CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Asymmetric math of losses: deeper drawdowns require exponentially larger gains to
                break even.
              </p>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-y border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2">Drawdown</th>
                    <th className="px-3 py-2 text-right">Gain to Breakeven</th>
                    <th className="px-4 py-2">Market Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {DRAWDOWN_BENCHMARKS.map((row) => (
                    <tr key={row.drawdown} className="hover:bg-accent/40">
                      <td className="px-4 py-2.5 font-mono font-semibold tabular-nums text-red-400">
                        -{row.drawdown}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-400">
                        +{row.recovery.toFixed(1)}%
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                        {row.reference}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: EUR/USD Currency Impact Matrix */}
      {activeTab === "fx" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <CardTitle className="text-foreground">
                  EUR/USD Currency Impact Matrix (European Investor Lens)
                </CardTitle>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Measures real EUR return for USD-denominated US tech &amp; global ETFs (VWCE)
                  across EUR/USD exchange-rate shifts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-36 space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    USD Asset Return (%)
                  </label>
                  <Input
                    type="number"
                    step={1}
                    value={usdReturnPct}
                    onChange={(e) => setUsdReturnPct(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
                <div className="w-36 space-y-1">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Entry EUR/USD
                  </label>
                  <Input
                    type="number"
                    min={0.5}
                    max={2.0}
                    step={0.01}
                    value={entryEurUsd}
                    onChange={(e) => setEntryEurUsd(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-y border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5">Exit EUR/USD</th>
                      <th className="px-3 py-2.5 text-right">EUR/USD Shift</th>
                      <th className="px-3 py-2.5 text-right">FX Tailwind / Drag</th>
                      <th className="px-3 py-2.5 text-right">Real EUR Return</th>
                      <th className="px-4 py-2.5 text-right">USD Return Needed to Breakeven</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                    {fxMatrix.map((row) => (
                      <tr
                        key={row.exitFx}
                        className={cn(
                          "transition-colors hover:bg-accent/40",
                          row.isEntryRow && "bg-primary/10"
                        )}
                      >
                        <td className="px-4 py-2.5 font-semibold text-foreground">
                          {row.exitFx.toFixed(2)}
                          {row.isEntryRow && (
                            <Badge variant="default" className="ml-2 font-sans text-[9px]">
                              ENTRY
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground">
                          {row.fxMovePct >= 0 ? "+" : ""}
                          {row.fxMovePct.toFixed(1)}%
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2.5 text-right",
                            row.fxImpactPct > 0.05
                              ? "text-emerald-400"
                              : row.fxImpactPct < -0.05
                                ? "text-red-400"
                                : "text-muted-foreground"
                          )}
                        >
                          {row.fxImpactPct >= 0 ? "+" : ""}
                          {row.fxImpactPct.toFixed(1)}%
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2.5 text-right font-bold",
                            row.realEurReturnPct >= 0 ? "text-emerald-400" : "text-red-400"
                          )}
                        >
                          {row.realEurReturnPct >= 0 ? "+" : ""}
                          {row.realEurReturnPct.toFixed(2)}%
                        </td>
                        <td className="px-4 py-2.5 text-right text-muted-foreground">
                          {row.breakevenUsdPct >= 0 ? "+" : ""}
                          {row.breakevenUsdPct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
