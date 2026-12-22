"use client";

import * as React from "react";
import { Globe, Flame, CalendarClock } from "lucide-react";
import type { DailyReport, GeoItem, MoverItem, CalendarItem } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface GeopoliticsModuleProps {
  report: DailyReport;
}

type ImpactFilter = "ALL" | "HIGH" | "MEDIUM" | "LOW";

function impactBadgeVariant(impact: GeoItem["impact"] | CalendarItem["impact"]): "bear" | "warn" | "secondary" {
  if (impact === "HIGH") return "bear";
  if (impact === "MEDIUM") return "warn";
  return "secondary";
}

function impactBorderClass(impact: GeoItem["impact"]): string {
  if (impact === "HIGH") return "border-l-rose-500/80";
  if (impact === "MEDIUM") return "border-l-amber-500/80";
  return "border-l-border";
}

function moverBadgeVariant(tone: MoverItem["tone"]): "bull" | "bear" | "warn" {
  if (tone === "up") return "bull";
  if (tone === "down") return "bear";
  return "warn";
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
      {/* Section 1: Geopolitical Intelligence */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Geopolitical Intelligence Desk
            </h2>
          </div>
          <div className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 p-0.5">
            {(["ALL", "HIGH", "MEDIUM", "LOW"] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setImpactFilter(lvl)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  impactFilter === lvl
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {lvl} ({counts[lvl]})
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredGeo.map((item, idx) => (
            <Card
              key={`${item.region}-${idx}`}
              className={`border-l-2 ${impactBorderClass(item.impact)}`}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {item.region}
                </span>
                <Badge variant={impactBadgeVariant(item.impact)}>{item.impact} IMPACT</Badge>
              </CardHeader>
              <CardContent className="space-y-1.5 pt-0">
                <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Section 2: Corporate Movers & Catalysts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-amber-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Corporate Movers &amp; Single-Stock Catalysts
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {report.movers.map((mover, idx) => (
            <Card key={`${mover.ticker}-${idx}`} className="bg-card/90">
              <CardContent className="space-y-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-foreground">
                    {mover.ticker}
                  </span>
                  <Badge variant={moverBadgeVariant(mover.tone)} className="font-mono tabular-nums">
                    {mover.move}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{mover.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Section 3: 7-Day Catalyst & Volatility Radar */}
      <section className="space-y-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-rose-400" />
              <CardTitle>7-Day Catalyst &amp; Volatility Radar</CardTitle>
            </div>
            <Badge variant="outline" className="font-mono text-[10px]">
              {report.calendar.length} Events Tracked
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5 font-semibold">Date / Window</th>
                    <th className="px-4 py-2.5 font-semibold">Macro / Market Event</th>
                    <th className="px-4 py-2.5 font-semibold">Exposed Assets</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {report.calendar.map((row, idx) => (
                    <tr
                      key={`${row.when}-${idx}`}
                      className="transition-colors hover:bg-secondary/30"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-medium text-foreground">
                        {row.when}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{row.event}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                        {row.assets}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Badge variant={impactBadgeVariant(row.impact)}>{row.impact}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
