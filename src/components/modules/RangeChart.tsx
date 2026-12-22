"use client";

import type { AssetItem } from "@/lib/types";
import { formatAssetPrice } from "@/lib/utils";

export interface RangeChartProps {
  asset: AssetItem;
}

interface RangeRow {
  label: string;
  low: number;
  high: number;
  fill: string;
  stroke: string;
  y: number;
}

export function RangeChart({ asset }: RangeChartProps) {
  const values = [
    asset.qLow,
    asset.qHigh,
    asset.mLow,
    asset.mHigh,
    asset.wLow,
    asset.wHigh,
    asset.avg,
    asset.ath,
    asset.cur,
  ].filter((v) => Number.isFinite(v));

  const rawMin = values.length > 0 ? Math.min(...values) : 0;
  const rawMax = values.length > 0 ? Math.max(...values) : 100;
  const span = rawMax - rawMin || Math.max(Math.abs(rawMax) * 0.1, 1);
  const pad = span * 0.06;
  const domainMin = rawMin - pad;
  const domainMax = rawMax + pad;
  const domainSpan = domainMax - domainMin || 1;

  const width = 520;
  const height = 148;
  const plotLeft = 48;
  const plotRight = 502;
  const plotWidth = plotRight - plotLeft;

  const toX = (val: number): number => {
    const ratio = (val - domainMin) / domainSpan;
    const clamped = Math.max(0, Math.min(1, ratio));
    return plotLeft + clamped * plotWidth;
  };

  const rows: RangeRow[] = [
    {
      label: "3M",
      low: asset.qLow,
      high: asset.qHigh,
      fill: "rgba(113, 113, 122, 0.35)",
      stroke: "rgba(161, 161, 170, 0.55)",
      y: 36,
    },
    {
      label: "1M",
      low: asset.mLow,
      high: asset.mHigh,
      fill: "rgba(56, 189, 248, 0.28)",
      stroke: "rgba(56, 189, 248, 0.7)",
      y: 70,
    },
    {
      label: "1W",
      low: asset.wLow,
      high: asset.wHigh,
      fill: "rgba(16, 185, 129, 0.32)",
      stroke: "rgba(52, 211, 153, 0.8)",
      y: 104,
    },
  ];

  const avgX = toX(asset.avg);
  const athX = toX(asset.ath);
  const curX = toX(asset.cur);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const value = domainMin + t * domainSpan;
    return {
      x: plotLeft + t * plotWidth,
      label: formatAssetPrice(asset.sym, value, asset.dec),
    };
  });

  const barHeight = 14;

  return (
    <div className="space-y-3">
      <div className="w-full overflow-hidden rounded-md border border-zinc-800/80 bg-zinc-950/90 p-2.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`${asset.ticker} 3M, 1M, and 1W price range structure`}
        >
          {/* Vertical gridlines */}
          {ticks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={tick.x}
                y1={20}
                x2={tick.x}
                y2={122}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={1}
              />
              <text
                x={tick.x}
                y={138}
                textAnchor={idx === 0 ? "start" : idx === ticks.length - 1 ? "end" : "middle"}
                fill="#71717a"
                fontSize={9.5}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Horizontal track baselines & range bars */}
          {rows.map((row) => {
            const x1 = toX(Math.min(row.low, row.high));
            const x2 = toX(Math.max(row.low, row.high));
            const barW = Math.max(x2 - x1, 4);
            const barY = row.y - barHeight / 2;

            return (
              <g key={row.label}>
                <text
                  x={10}
                  y={row.y + 3.5}
                  fill="#a1a1aa"
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                >
                  {row.label}
                </text>
                <line
                  x1={plotLeft}
                  y1={row.y}
                  x2={plotRight}
                  y2={row.y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth={1}
                />
                <rect
                  x={x1}
                  y={barY}
                  width={barW}
                  height={barHeight}
                  rx={3}
                  fill={row.fill}
                  stroke={row.stroke}
                  strokeWidth={1}
                />
              </g>
            );
          })}

          {/* Amber dashed Average Price vertical line */}
          <g>
            <line
              x1={avgX}
              y1={18}
              x2={avgX}
              y2={122}
              stroke="#f59e0b"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <text
              x={avgX}
              y={12}
              textAnchor="middle"
              fill="#fbbf24"
              fontSize={9}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              AVG
            </text>
          </g>

          {/* Red ATH marker */}
          <g>
            <line
              x1={athX}
              y1={20}
              x2={athX}
              y2={122}
              stroke="rgba(239, 68, 68, 0.55)"
              strokeWidth={1}
            />
            <polygon
              points={`${athX},17 ${athX + 4.5},22 ${athX},27 ${athX - 4.5},22`}
              fill="#ef4444"
              stroke="#09090b"
              strokeWidth={1}
            />
            <text
              x={Math.min(Math.max(athX, plotLeft + 14), plotRight - 14)}
              y={12}
              textAnchor="middle"
              fill="#f87171"
              fontSize={9}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              ATH
            </text>
          </g>

          {/* White Current Price guide + dots */}
          <g>
            <line
              x1={curX}
              y1={24}
              x2={curX}
              y2={118}
              stroke="rgba(255, 255, 255, 0.35)"
              strokeWidth={1}
            />
            {rows.map((row) => (
              <circle
                key={`cur-${row.label}`}
                cx={curX}
                cy={row.y}
                r={4.2}
                fill="#ffffff"
                stroke="#09090b"
                strokeWidth={1.5}
              />
            ))}
          </g>
        </svg>
      </div>

      {/* Tabular-nums legend */}
      <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-xs bg-zinc-500" />
            3M Range
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-zinc-200">
            {formatAssetPrice(asset.sym, asset.qLow, asset.dec)} –{" "}
            {formatAssetPrice(asset.sym, asset.qHigh, asset.dec)}
          </div>
        </div>

        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-xs bg-sky-400" />
            1M Range
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-zinc-200">
            {formatAssetPrice(asset.sym, asset.mLow, asset.dec)} –{" "}
            {formatAssetPrice(asset.sym, asset.mHigh, asset.dec)}
          </div>
        </div>

        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-xs bg-emerald-400" />
            1W Range
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-zinc-200">
            {formatAssetPrice(asset.sym, asset.wLow, asset.dec)} –{" "}
            {formatAssetPrice(asset.sym, asset.wHigh, asset.dec)}
          </div>
        </div>

        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-amber-400">
            <span className="h-0.5 w-2.5 border-t border-dashed border-amber-400" />
            Avg Price
          </div>
          <div className="mt-0.5 font-mono font-semibold tabular-nums text-amber-300">
            {formatAssetPrice(asset.sym, asset.avg, asset.dec)}
          </div>
        </div>

        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-200">
            <span className="h-2 w-2 rounded-full bg-white" />
            Current
          </div>
          <div className="mt-0.5 font-mono font-semibold tabular-nums text-white">
            {formatAssetPrice(asset.sym, asset.cur, asset.dec)}
          </div>
        </div>

        <div className="rounded border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-red-400">
            <span className="h-2 w-2 rotate-45 bg-red-500" />
            ATH ({asset.athDate})
          </div>
          <div className="mt-0.5 font-mono font-semibold tabular-nums text-red-300">
            {formatAssetPrice(asset.sym, asset.ath, asset.dec)}
          </div>
        </div>
      </div>
    </div>
  );
}
