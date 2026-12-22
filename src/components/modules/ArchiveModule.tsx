"use client";

import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import type { Manifest } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ArchiveModuleProps {
  manifest: Manifest;
  currentDate: string;
  onSelectDate: (d: string) => void;
}

function buildReportLinks(date: string) {
  return {
    pdf1: `/files/${date}/01_Quick_Summary_${date}.pdf`,
    pdf2: `/files/${date}/02_Asset_Deep_Dive_${date}.pdf`,
    pdf3: `/files/${date}/03_News_and_Geopolitics_${date}.pdf`,
    audio: `/files/${date}/04_Audio_Summary_${date}.mp3`,
  };
}

export function ArchiveModule({
  manifest,
  currentDate,
  onSelectDate,
}: ArchiveModuleProps) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="section-label text-foreground">Historical Briefings Ledger</h2>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {manifest.reports.length} SNAPSHOT{manifest.reports.length === 1 ? "" : "S"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-background/50 text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Briefing &amp; Macro Regime</th>
              <th className="px-4 py-2 font-medium">Dossiers &amp; Audio</th>
              <th className="px-4 py-2 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {manifest.reports.map((entry) => {
              const isActive = entry.date === currentDate;
              const isLatest = entry.date === manifest.latest;
              const links = buildReportLinks(entry.date);

              return (
                <tr
                  key={entry.date}
                  className={cn(
                    "transition-colors",
                    isActive ? "bg-accent/50" : "hover:bg-accent/30"
                  )}
                >
                  {/* Date & Status */}
                  <td className="whitespace-nowrap px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isActive ? "bg-emerald-400" : "bg-muted-foreground/40"
                        )}
                      />
                      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                        {entry.date}
                      </span>
                    </div>
                    <div className="mt-0.5 pl-3.5 text-[11px] text-muted-foreground">
                      {entry.label}
                    </div>
                    {(isActive || isLatest) && (
                      <div className="mt-1 flex items-center gap-2 pl-3.5 font-mono text-[10px] uppercase tracking-wider">
                        {isActive && <span className="text-emerald-400">LOADED</span>}
                        {isLatest && <span className="text-muted-foreground">LATEST</span>}
                      </div>
                    )}
                  </td>

                  {/* Headline & Regime Tags */}
                  <td className="max-w-md px-4 py-3 align-top">
                    <div className="font-medium leading-snug text-foreground">
                      {entry.headline}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      <span className="text-foreground/80">{entry.regime}</span>
                      <span className="text-border">|</span>
                      <span>EQ: {entry.equitiesMood}</span>
                      <span className="text-border">|</span>
                      <span>CRYPTO: {entry.cryptoMood}</span>
                    </div>
                  </td>

                  {/* Compact PDF & MP3 Links */}
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={links.pdf1}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                      >
                        PDF·01 Summary
                        <ArrowUpRight className="h-2.5 w-2.5 opacity-60" />
                      </a>
                      <a
                        href={links.pdf2}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                      >
                        PDF·02 Deep Dive
                        <ArrowUpRight className="h-2.5 w-2.5 opacity-60" />
                      </a>
                      <a
                        href={links.pdf3}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                      >
                        PDF·03 News/Geo
                        <ArrowUpRight className="h-2.5 w-2.5 opacity-60" />
                      </a>
                      <a
                        href={links.audio}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-emerald-400 transition-colors hover:border-emerald-400/50 hover:bg-accent"
                      >
                        MP3 Audio
                        <ArrowUpRight className="h-2.5 w-2.5 opacity-70" />
                      </a>
                    </div>
                  </td>

                  {/* Load Action */}
                  <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                    <button
                      type="button"
                      disabled={isActive}
                      onClick={() => onSelectDate(entry.date)}
                      className={cn(
                        "h-7 rounded-sm px-3 font-mono text-[11px] font-medium uppercase tracking-wider transition-colors",
                        isActive
                          ? "cursor-default border border-border bg-transparent text-muted-foreground"
                          : "bg-foreground text-background hover:opacity-90"
                      )}
                    >
                      {isActive ? "Active" : "Load"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
