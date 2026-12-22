"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  { key: "balanced", label: "30 / 40 / 30", weights: [0.3, 0.4, 0.3] },
  { key: "defensive", label: "20 / 30 / 50", weights: [0.2, 0.3, 0.5] },
  { key: "front", label: "50 / 30 / 20", weights: [0.5, 0.3, 0.2] },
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
    <div className="rounded-sm border border-border bg-card px-3 py-2 text-xs shadow-lg">
      <div className="border-b border-border pb-1 font-mono text-[11px] font-semibold text-foreground tabular-nums">
        YEAR {pt.year}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
        <span className="text-muted-foreground">Invested</span>
        <span className="text-right font-mono tabular-nums text-foreground">
          {formatEur(pt.invested)}
        </span>
        <span className="text-muted-foreground">Projected</span>
        <span className="text-right font-mono font-semibold tabular-nums text-emerald-400">
          {formatEur(pt.projected)}
        </span>
        <span className="text-muted-foreground">Net Gain</span>
        <span
          className={cn(
            "text-right font-mono tabular-nums",
            gain >= 0 ? "text-emerald-400" : "text-red-400"
          )}
        >
          {gain >= 0 ? "+" : ""}
          {formatEur(gain)}
        </span>
      </div>
    </div>
  );
}

const TABS: { id: QuantTab; label: string }[] = [
  { id: "kelly", label: "Kelly & Risk Sizing" },
  { id: "tranche", label: "3-Tranche Simulator" },
  { id: "dca", label: "Drawdown & DCA" },
  { id: "fx", label: "EUR/USD FX Matrix" },
];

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

  return (
    <div className="space-y-4">
      {/* Segmented Underline Sub-Tab Bar */}
      <div className="flex flex-col gap-2 border-b border-border sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3 pb-2.5">
          <h2 className="section-label text-foreground">Quant &amp; Risk Lab</h2>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            04 MODELS
          </span>
        </div>

        <nav className="-mb-px flex items-center gap-5 overflow-x-auto" aria-label="Quant models">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "whitespace-nowrap border-b-2 pb-2.5 text-xs font-medium transition-colors",
                  active
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* TAB 1: Kelly Criterion & Risk Sizing */}
      {activeTab === "kelly" && (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-12">
          {/* Inputs Panel */}
          <div className="bg-card p-5 lg:col-span-5">
            <div className="section-label mb-4">Position Sizing Parameters</div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Portfolio Size (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    value={portfolioEur}
                    onChange={(e) => setPortfolioEur(e.target.value)}
                    className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Stop-Loss (%)
                  </label>
                  <Input
                    type="number"
                    min={0.5}
                    max={100}
                    step={0.5}
                    value={stopLossPct}
                    onChange={(e) => setStopLossPct(e.target.value)}
                    className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Win Probability (%)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={99}
                    step={1}
                    value={winProbPct}
                    onChange={(e) => setWinProbPct(e.target.value)}
                    className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Reward-to-Risk (R)
                  </label>
                  <Input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={rewardRisk}
                    onChange={(e) => setRewardRisk(e.target.value)}
                    className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] text-muted-foreground">
                  Fractional Kelly Multiplier
                </label>
                <div className="grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-border bg-border">
                  {([0.25, 0.5, 1] as KellyFraction[]).map((frac) => {
                    const active = kellyFraction === frac;
                    return (
                      <button
                        key={frac}
                        type="button"
                        onClick={() => setKellyFraction(frac)}
                        className={cn(
                          "px-2.5 py-1.5 font-mono text-[11px] tabular-nums transition-colors",
                          active
                            ? "bg-foreground font-semibold text-background"
                            : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {frac.toFixed(frac === 1 ? 1 : 2)}x{" "}
                        {frac === 0.25 ? "Qtr" : frac === 0.5 ? "Half" : "Full"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Output & Guardrails Panel */}
          <div className="flex flex-col bg-card lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <span className="section-label">Kelly Sizing Output</span>
              <span
                className={cn(
                  "font-mono text-xs font-semibold tabular-nums",
                  kellyMetrics.evPerR > 0 ? "text-emerald-400" : "text-red-400"
                )}
              >
                EV {kellyMetrics.evPerR >= 0 ? "+" : ""}
                {kellyMetrics.evPerR.toFixed(2)}R
              </span>
            </div>

            {/* Structural Hairline Readout Strip */}
            <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Optimal Kelly</div>
                <div
                  className={cn(
                    "mt-1 font-mono text-lg font-semibold tabular-nums",
                    kellyMetrics.optimalKellyPct > 0 ? "text-foreground" : "text-red-400"
                  )}
                >
                  {kellyMetrics.optimalKellyPct.toFixed(1)}%
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Fractional Alloc</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                  {kellyMetrics.fractionalAllocPct.toFixed(1)}%
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Position Size</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                  {formatEur(kellyMetrics.positionEur)}
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Max Loss @ Stop</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-red-400">
                  -{formatEur(kellyMetrics.maxLossEur)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {kellyMetrics.portfolioRiskPct.toFixed(2)}% NAV
                </div>
              </div>
            </div>

            {/* Guardrails Wire */}
            <div className="flex-1">
              <div className="border-b border-border px-5 py-2">
                <span className="section-label">Risk-of-Ruin Guardrails</span>
              </div>
              <div className="divide-y divide-border">
                {kellyMetrics.guardrails.map((g, idx) => (
                  <div key={idx} className="flex items-baseline gap-3 px-5 py-2.5 text-xs">
                    <span
                      className={cn(
                        "w-10 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider",
                        g.level === "danger" && "text-red-400",
                        g.level === "warn" && "text-amber-400",
                        g.level === "ok" && "text-emerald-400"
                      )}
                    >
                      {g.level === "danger" ? "HALT" : g.level === "warn" ? "WARN" : "PASS"}
                    </span>
                    <span className="leading-relaxed text-muted-foreground">{g.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 3-Tranche Scaling & Blended Entry Simulator */}
      {activeTab === "tranche" && (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-12">
          {/* Config Panel */}
          <div className="bg-card p-5 lg:col-span-5">
            <div className="section-label mb-4">Tranche Ladder Configuration</div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Tracked Asset
                  </label>
                  <select
                    value={selectedAsset?.ticker ?? ""}
                    onChange={(e) => handleSelectAsset(e.target.value)}
                    className="flex h-8 w-full rounded-sm border border-border bg-background px-2.5 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {assets.map((a) => (
                      <option key={a.ticker} value={a.ticker}>
                        {a.ticker} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] text-muted-foreground">
                    Total Budget (EUR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={500}
                    value={trancheBudgetEur}
                    onChange={(e) => setTrancheBudgetEur(e.target.value)}
                    className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] text-muted-foreground">
                  Allocation Split Preset
                </label>
                <div className="grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-border bg-border">
                  {SPLIT_PRESETS.map((preset) => {
                    const active = splitPreset === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => setSplitPreset(preset.key)}
                        className={cn(
                          "px-2 py-1.5 font-mono text-[11px] tabular-nums transition-colors",
                          active
                            ? "bg-foreground font-semibold text-background"
                            : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Entry Prices ({selectedAsset?.sym ?? "$"})</span>
                  {selectedAsset && (
                    <span className="font-mono tabular-nums text-foreground">
                      SPOT {formatAssetPrice(selectedAsset.sym, selectedAsset.cur, selectedAsset.dec)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="block font-mono text-[10px] uppercase tabular-nums text-muted-foreground">
                        T{idx + 1} · {trancheMetrics.legs[idx]?.weightPct}%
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
                        className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Output Panel */}
          <div className="flex flex-col bg-card lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <span className="section-label">
                Blended Execution Summary {selectedAsset ? `· ${selectedAsset.ticker}` : ""}
              </span>
              {selectedAsset && (
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  ATH {formatAssetPrice(selectedAsset.sym, selectedAsset.ath, selectedAsset.dec)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Blended Entry</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                  {selectedAsset
                    ? formatAssetPrice(
                        selectedAsset.sym,
                        trancheMetrics.blendedAvg,
                        selectedAsset.dec
                      )
                    : trancheMetrics.blendedAvg.toFixed(2)}
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Total Units</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                  {trancheMetrics.totalUnits.toLocaleString("en-US", {
                    maximumFractionDigits: 4,
                  })}
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">vs Spot</div>
                <div
                  className={cn(
                    "mt-1 font-mono text-base font-semibold tabular-nums",
                    trancheMetrics.discountVsCurPct >= 0 ? "text-emerald-400" : "text-red-400"
                  )}
                >
                  {trancheMetrics.discountVsCurPct >= 0 ? "-" : "+"}
                  {Math.abs(trancheMetrics.discountVsCurPct).toFixed(2)}%
                </div>
              </div>
              <div className="bg-card px-4 py-3.5">
                <div className="section-label">Upside to ATH</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-400">
                  +{trancheMetrics.upsideToAthPct.toFixed(1)}%
                </div>
                <div className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatEur(trancheMetrics.valueAtAth)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2 font-medium">Tranche</th>
                    <th className="px-3 py-2 text-right font-medium">Weight</th>
                    <th className="px-3 py-2 text-right font-medium">Budget</th>
                    <th className="px-3 py-2 text-right font-medium">Entry Price</th>
                    <th className="px-5 py-2 text-right font-medium">Units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono tabular-nums">
                  {trancheMetrics.legs.map((leg) => (
                    <tr key={leg.label} className="hover:bg-accent/40">
                      <td className="px-5 py-2.5 font-sans text-xs font-medium text-foreground">
                        {leg.label}
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground">
                        {leg.weightPct}%
                      </td>
                      <td className="px-3 py-2.5 text-right text-foreground">
                        {formatEur(leg.allocEur)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-foreground">
                        {selectedAsset
                          ? formatAssetPrice(selectedAsset.sym, leg.price, selectedAsset.dec)
                          : leg.price.toFixed(2)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-foreground">
                        {leg.units.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Drawdown Recovery & DCA Compounding */}
      {activeTab === "dca" && (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-12">
          {/* DCA Panel */}
          <div className="flex flex-col bg-card lg:col-span-7">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <span className="section-label">DCA Compounding Trajectory</span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                MONTHLY COMPOUNDING
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-border px-5 py-4 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Initial (EUR)
                </label>
                <Input
                  type="number"
                  min={0}
                  step={1000}
                  value={initialCapitalEur}
                  onChange={(e) => setInitialCapitalEur(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Monthly (EUR)
                </label>
                <Input
                  type="number"
                  min={0}
                  step={100}
                  value={monthlyDcaEur}
                  onChange={(e) => setMonthlyDcaEur(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  CAGR (%)
                </label>
                <Input
                  type="number"
                  min={-50}
                  max={100}
                  step={0.5}
                  value={annualReturnPct}
                  onChange={(e) => setAnnualReturnPct(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Horizon (Yrs)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  value={horizonYears}
                  onChange={(e) => setHorizonYears(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-px border-b border-border bg-border">
              <div className="bg-card px-4 py-3">
                <div className="section-label">Total Invested</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                  {formatEur(dcaData.finalInvested)}
                </div>
              </div>
              <div className="bg-card px-4 py-3">
                <div className="section-label">Projected Value</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-400">
                  {formatEur(dcaData.finalValue)}
                </div>
              </div>
              <div className="bg-card px-4 py-3">
                <div className="section-label">Multiple / Gain</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                  {dcaData.multiple.toFixed(2)}x{" "}
                  <span
                    className={cn(
                      "text-[11px] font-normal",
                      dcaData.totalGain >= 0 ? "text-emerald-400" : "text-red-400"
                    )}
                  >
                    ({dcaData.totalGain >= 0 ? "+" : ""}
                    {formatEur(dcaData.totalGain)})
                  </span>
                </div>
              </div>
            </div>

            <div className="h-[250px] w-full p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dcaData.points}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dcaProjectedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="#34d399" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="hsl(220 11% 14%)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#71717a", fontSize: 10 }}
                    axisLine={{ stroke: "hsl(220 11% 14%)" }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      v >= 1000000
                        ? `€${(v / 1000000).toFixed(1)}M`
                        : `€${Math.round(v / 1000)}k`
                    }
                    tick={{ fill: "#71717a", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip content={<DcaTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="projected"
                    name="Projected Value"
                    stroke="#34d399"
                    strokeWidth={1.5}
                    fill="url(#dcaProjectedGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="invested"
                    name="Total Invested"
                    stroke="#71717a"
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Drawdown Table Panel */}
          <div className="flex flex-col bg-card lg:col-span-5">
            <div className="border-b border-border px-5 py-3">
              <div className="section-label">Drawdown Recovery Matrix</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Asymmetric loss math: required gain to recover prior high-water mark.
              </p>
            </div>
            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-2 font-medium">Drawdown</th>
                    <th className="px-3 py-2 text-right font-medium">Breakeven</th>
                    <th className="px-5 py-2 font-medium">Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {DRAWDOWN_BENCHMARKS.map((row) => (
                    <tr key={row.drawdown} className="hover:bg-accent/40">
                      <td className="px-5 py-2.5 font-mono font-semibold tabular-nums text-red-400">
                        -{row.drawdown}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-400">
                        +{row.recovery.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-[11px] text-muted-foreground">
                        {row.reference}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EUR/USD Currency Impact Matrix */}
      {activeTab === "fx" && (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="section-label">EUR/USD Currency Impact Matrix</div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Real EUR return on USD-denominated assets across EUR/USD exit exchange rates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-36 space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  USD Return (%)
                </label>
                <Input
                  type="number"
                  step={1}
                  value={usdReturnPct}
                  onChange={(e) => setUsdReturnPct(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
              <div className="w-36 space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Entry EUR/USD
                </label>
                <Input
                  type="number"
                  min={0.5}
                  max={2.0}
                  step={0.01}
                  value={entryEurUsd}
                  onChange={(e) => setEntryEurUsd(e.target.value)}
                  className="h-8 rounded-sm border-border bg-background font-mono text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-2 font-medium">Exit EUR/USD</th>
                  <th className="px-3 py-2 text-right font-medium">FX Shift</th>
                  <th className="px-3 py-2 text-right font-medium">FX Tailwind / Drag</th>
                  <th className="px-3 py-2 text-right font-medium">Real EUR Return</th>
                  <th className="px-5 py-2 text-right font-medium">USD Breakeven</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono tabular-nums">
                {fxMatrix.map((row) => (
                  <tr
                    key={row.exitFx}
                    className={cn(
                      "transition-colors hover:bg-accent/40",
                      row.isEntryRow && "bg-accent/60"
                    )}
                  >
                    <td className="px-5 py-2.5 font-semibold text-foreground">
                      <span>{row.exitFx.toFixed(2)}</span>
                      {row.isEntryRow && (
                        <span className="ml-2 font-mono text-[10px] font-medium uppercase text-muted-foreground">
                          [ENTRY]
                        </span>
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
                        "px-3 py-2.5 text-right font-semibold",
                        row.realEurReturnPct >= 0 ? "text-emerald-400" : "text-red-400"
                      )}
                    >
                      {row.realEurReturnPct >= 0 ? "+" : ""}
                      {row.realEurReturnPct.toFixed(2)}%
                    </td>
                    <td className="px-5 py-2.5 text-right text-muted-foreground">
                      {row.breakevenUsdPct >= 0 ? "+" : ""}
                      {row.breakevenUsdPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
