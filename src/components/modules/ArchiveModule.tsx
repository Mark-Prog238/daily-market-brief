"use client";

import * as React from "react";
import {
  Archive,
  FileText,
  Headphones,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import type { Manifest } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 text-primary" />
            <CardTitle>Daily Institutional Briefings Archive</CardTitle>
          </div>
          <Badge variant="outline" className="font-mono text-[10px] tabular-nums">
            {manifest.reports.length} Snapshot{manifest.reports.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">Date &amp; Status</th>
                  <th className="px-4 py-2.5 font-semibold">Briefing &amp; Macro Regime</th>
                  <th className="px-4 py-2.5 font-semibold">PDF Dossiers &amp; Audio</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {manifest.reports.map((entry) => {
                  const isActive = entry.date === currentDate;
                  const isLatest = entry.date === manifest.latest;
                  const links = buildReportLinks(entry.date);

                  return (
                    <tr
                      key={entry.date}
                      className={`transition-colors ${
                        isActive ? "bg-primary/5" : "hover:bg-secondary/30"
                      }`}
                    >
                      {/* Date & Active Indicator */}
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isActive ? "bg-emerald-400" : "bg-muted-foreground/40"
                            }`}
                          />
                          <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                            {entry.date}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {entry.label}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1">
                          {isActive && (
                            <Badge variant="bull" className="gap-1 text-[10px]">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Loaded
                            </Badge>
                          )}
                          {isLatest && (
                            <Badge variant="default" className="text-[10px]">
                              Latest
                            </Badge>
                          )}
                        </div>
                      </td>

                      {/* Headline, Regime & Moods */}
                      <td className="max-w-md px-4 py-3.5 align-top">
                        <div className="font-semibold text-foreground">{entry.headline}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {entry.regime}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            Equities: {entry.equitiesMood}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            Crypto: {entry.cryptoMood}
                          </Badge>
                        </div>
                      </td>

                      {/* Direct PDFs & MP3 Links */}
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={links.pdf1}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-border bg-secondary/60 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                          >
                            <FileText className="h-3 w-3 text-rose-400" />
                            Quick Summary
                            <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                          </a>
                          <a
                            href={links.pdf2}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-border bg-secondary/60 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                          >
                            <FileText className="h-3 w-3 text-amber-400" />
                            Asset Deep Dive
                            <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                          </a>
                          <a
                            href={links.pdf3}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-border bg-secondary/60 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                          >
                            <FileText className="h-3 w-3 text-sky-400" />
                            News &amp; Geo
                            <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                          </a>
                          <a
                            href={links.audio}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-400 transition-colors hover:bg-emerald-500/20"
                          >
                            <Headphones className="h-3 w-3" />
                            Audio MP3
                            <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                          </a>
                        </div>
                      </td>

                      {/* Load Snapshot Button */}
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                        <Button
                          size="sm"
                          variant={isActive ? "secondary" : "default"}
                          disabled={isActive}
                          onClick={() => onSelectDate(entry.date)}
                        >
                          {isActive ? (
                            "Active"
                          ) : (
                            <>
                              Load Snapshot
                              <ArrowRight className="h-3 w-3" />
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
