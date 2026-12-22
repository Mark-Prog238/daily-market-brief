"use client";

import * as React from "react";
import type { DailyReport, GeoItem, MoverItem, CalendarItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface GeopoliticsModuleProps {
  report: DailyReport;
}

type ImpactFilter = "ALL" | "HIGH" | "MEDIUM" | "LOW";

function impactMarker(impact: GeoItem["impact"] | CalendarItem["impact"]): {
  label: string;
  className: string;
} {
  if (impact === "HIGH") return { label: "HIGH", className: "text-red-400" };
  if (impact === "MEDIUM") return { label: "MED", className: "text-amber-400" };
  return { label: "LOW", className: "text-muted-foreground" };
}

function moverToneClass(tone: MoverItem["tone"]): string {
  if (tone === "up") return "text-emerald-400";
  if (tone === "down") return "text-red-400";
  return "text-amber-400";
}

export function GeopoliticsModule({ report }: GeopoliticsModuleProps) {
  const [impactFilter, setImpactFilter] = React.useState<ImpactFilter>("ALL");

  const filteredGeo = React.useMemo(() => {
    if (impactFilter === "ALL") return report.geopolitics;
    return report.geopolitics.filter((g) => g.impact === impactFilter);
  }, [impactFilter, report.geopolitics]);

  const counts = React.useMemo(() => {
    return {
      ALL: report.geopolitics.length,
      HIGH: report.geopolitics.filter((g) => g.impact === "HIGH").length,
      MEDIUM: report.geopolitics.filter((g) => g.impact === "MEDIUM").length,
      LOW: report.geopolitics.filter((g) => g.impact === "LOW").length,
    };
  }, [report.geopolitics]);

  return (
    <div className="space-y-6">
      {/* Section 1: Geopolitical Wire */}
      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex items-center gap-3">
            <h2 className="section-label text-foreground">Geopolitical Intelligence Wire</h2>
            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
              {filteredGeo.length}/{report.geopolitics.length} ITEMS
            </span>
          </div>

          <div className="inline-flex gap-px overflow-hidden rounded-sm border border-border bg-border">
            {(["ALL", "HIGH", "MEDIUM", "LOW"] as const).map((lvl) => {
              const active = impactFilter === lvl;
              const label = lvl === "MEDIUM" ? "MED" : lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setImpactFilter(lvl)}
                  className={cn(
                    "px-2.5 py-1 font-mono text-[10px] tabular-nums transition-colors",
                    active
                      ? "bg-foreground font-semibold text-background"
                      : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {label} {counts[lvl]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-border">
          {filteredGeo.map((item, idx) => {
            const marker = impactMarker(item.impact);
            return (
              <article
                key={`${item.region}-${idx}`}
                className="flex flex-col gap-1.5 px-4 py-3.5 transition-colors hover:bg-accent/30 sm:flex-row sm:items-baseline sm:gap-5"
              >
                <div className="flex shrink-0 items-baseline gap-3 sm:w-44">
                  <span
                    className={cn(
                      "w-10 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider",
                      marker.className
                    )}
                  >
                    {marker.label}
                  </span>
                  <span className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {item.region}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="text-[13px] font-semibold leading-snug text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                </div>
              </article>
            );
          })}
          {filteredGeo.length === 0 && (
            <div className="px-4 py-8 text-center font-mono text-xs text-muted-foreground">
              NO DISPATCHES MATCHING {impactFilter} IMPACT.
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Corporate Movers & Single-Stock Catalysts */}
      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="section-label text-foreground">
            Corporate Movers &amp; Single-Stock Catalysts
          </h2>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {report.movers.length} MOVERS
          </span>
        </div>

        <div className="divide-y divide-border">
          {report.movers.map((mover, idx) => (
            <div
              key={`${mover.ticker}-${idx}`}
              className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-accent/30 sm:flex-row sm:items-baseline sm:gap-5"
            >
              <div className="flex shrink-0 items-baseline gap-3 sm:w-44">
                <span className="w-16 shrink-0 font-mono text-xs font-bold text-foreground">
                  {mover.ticker}
                </span>
                <span
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums",
                    moverToneClass(mover.tone)
                  )}
                >
                  {mover.move}
                </span>
              </div>
              <p className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
                {mover.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: 7-Day Catalyst & Volatility Radar */}
      <section className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="section-label text-foreground">7-Day Catalyst &amp; Volatility Radar</h2>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {report.calendar.length} EVENTS
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-background/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2 font-medium">Date / Window</th>
                <th className="px-4 py-2 font-medium">Macro / Market Event</th>
                <th className="px-4 py-2 font-medium">Exposed Assets</th>
                <th className="px-4 py-2 text-right font-medium">Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.calendar.map((row, idx) => {
                const marker = impactMarker(row.impact);
                return (
                  <tr
                    key={`${row.when}-${idx}`}
                    className="transition-colors hover:bg-accent/30"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] tabular-nums text-foreground">
                      {row.when}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-foreground">{row.event}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {row.assets}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <span
                        className={cn(
                          "font-mono text-[10px] font-semibold uppercase tracking-wider",
                          marker.className
                        )}
                      >
                        {marker.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
