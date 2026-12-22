"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Calculator,
  CalendarClock,
  FileText,
  Globe2,
  Headphones,
  LayoutDashboard,
  Menu,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import type { DailyReport, Manifest } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TradingViewTickerTape } from "@/components/modules/TradingViewWidgets";
import { OverviewModule } from "@/components/modules/OverviewModule";
import { TerminalModule } from "@/components/modules/TerminalModule";
import { CouncilModule } from "@/components/modules/CouncilModule";
import { QuantLabModule } from "@/components/modules/QuantLabModule";
import { AiAnalyzerModule } from "@/components/modules/AiAnalyzerModule";
import { GeopoliticsModule } from "@/components/modules/GeopoliticsModule";
import { ArchiveModule } from "@/components/modules/ArchiveModule";

type ModuleKey =
  | "overview"
  | "terminal"
  | "council"
  | "quant"
  | "ai"
  | "geo"
  | "archive";

const NAV_ITEMS: { key: ModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "overview", label: "Overview & Macro", icon: LayoutDashboard },
  { key: "terminal", label: "Market Terminal", icon: BarChart3 },
  { key: "council", label: "Hedge Fund Council", icon: ShieldAlert },
  { key: "quant", label: "Quant & Risk Lab", icon: Calculator },
  { key: "ai", label: "AI Ticker Council", icon: Sparkles },
  { key: "geo", label: "Geopolitics Desk", icon: Globe2 },
  { key: "archive", label: "Report Archive", icon: CalendarClock },
];

export function DashboardShell() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeModule, setActiveModule] = useState<ModuleKey>("overview");
  const [activeTicker, setActiveTicker] = useState<string>("GOOGL");
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDate(dateStr: string) {
    try {
      setError(null);
      const res = await fetch(`/data/${dateStr}.json?v=${Date.now()}`);
      if (!res.ok) throw new Error(`Failed to load report for ${dateStr}`);
      const data: DailyReport = await res.json();
      setReport(data);
      setSelectedDate(dateStr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load briefing data");
    }
  }

  useEffect(() => {
    async function boot() {
      try {
        const res = await fetch(`/data/manifest.json?v=${Date.now()}`);
        if (!res.ok) throw new Error("Failed to load archive manifest");
        const mf: Manifest = await res.json();
        setManifest(mf);
        await loadDate(mf.latest);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to initialize terminal");
      }
    }
    boot();
  }, []);

  function handleOpenTicker(ticker: string) {
    setActiveTicker(ticker);
    setActiveModule("terminal");
  }

  function handleSwitchModule(mod: string) {
    setActiveModule(mod as ModuleKey);
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Live TradingView Ticker Tape */}
      <div className="border-b border-border bg-card">
        <TradingViewTickerTape />
      </div>

      <div className="flex flex-1 min-w-0">
        {/* Desktop Institutional Left Sidebar */}
        <aside className="hidden lg:flex lg:w-60 lg:flex-col border-r border-border bg-card/60 shrink-0">
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded bg-primary/15 border border-primary/30 flex items-center justify-center">
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight text-foreground">
                  marksalamon.me
                </div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                  Quant &amp; Macro Desk
                </div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-2.5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveModule(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary/15 text-primary border border-primary/25"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Report Downloads in Sidebar */}
          {report && (
            <div className="p-3 border-t border-border space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Daily Briefings ({report.date})
              </div>
              <div className="grid gap-1.5">
                <a
                  href={report.files.pdf1}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-secondary hover:bg-accent text-[11px] font-medium text-foreground transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  01 Quick Summary PDF
                </a>
                <a
                  href={report.files.pdf2}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-secondary hover:bg-accent text-[11px] font-medium text-foreground transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  02 Asset Deep Dive PDF
                </a>
                <a
                  href={report.files.pdf3}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-secondary hover:bg-accent text-[11px] font-medium text-foreground transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  03 News &amp; Geopolitics PDF
                </a>
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-64 bg-card border-r border-border p-4 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <span className="text-sm font-bold">marksalamon.me</span>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <nav className="mt-3 space-y-1 flex-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => handleSwitchModule(item.key)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium ${
                        active
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)} />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Command Bar */}
          <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="icon"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </Button>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm font-bold tracking-tight">
                    {NAV_ITEMS.find((n) => n.key === activeModule)?.label}
                  </h1>
                  {report && <Badge variant="warn">{report.regime}</Badge>}
                </div>
                {report && (
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {report.displayDate}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {report && (
                <div className="flex items-center gap-2 bg-card border border-border rounded-md px-2.5 py-1">
                  <Headphones className="h-3.5 w-3.5 text-primary shrink-0" />
                  <audio
                    controls
                    preload="metadata"
                    src={report.files.audio}
                    className="h-7 w-44 sm:w-56"
                  />
                </div>
              )}

              {manifest && (
                <select
                  aria-label="Select Report Date"
                  value={selectedDate}
                  onChange={(e) => loadDate(e.target.value)}
                  className="h-8 rounded-md border border-border bg-card px-2.5 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {manifest.reports.map((r) => (
                    <option key={r.date} value={r.date}>
                      {r.date} — {r.regime}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </header>

          {/* Module Content */}
          <main className="flex-1 p-4 md:p-5 max-w-[1440px] w-full mx-auto">
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300 mb-4">
                {error}
              </div>
            )}

            {!report ? (
              <div className="py-20 text-center text-xs font-mono text-muted-foreground">
                Initializing institutional market terminal...
              </div>
            ) : (
              <>
                {activeModule === "overview" && (
                  <OverviewModule
                    report={report}
                    onOpenTicker={handleOpenTicker}
                    onSwitchModule={handleSwitchModule}
                  />
                )}
                {activeModule === "terminal" && (
                  <TerminalModule
                    assets={report.assets}
                    activeTicker={activeTicker}
                    onSelectTicker={setActiveTicker}
                  />
                )}
                {activeModule === "council" && (
                  <CouncilModule report={report} onOpenTicker={handleOpenTicker} />
                )}
                {activeModule === "quant" && <QuantLabModule assets={report.assets} />}
                {activeModule === "ai" && <AiAnalyzerModule report={report} />}
                {activeModule === "geo" && <GeopoliticsModule report={report} />}
                {activeModule === "archive" && manifest && (
                  <ArchiveModule
                    manifest={manifest}
                    currentDate={selectedDate}
                    onSelectDate={(d) => {
                      loadDate(d);
                      setActiveModule("overview");
                    }}
                  />
                )}
              </>
            )}
          </main>

          <footer className="border-t border-border px-4 py-3 text-center text-[11px] text-muted-foreground">
            <span className="font-mono">news.marksalamon.me</span> · Automated 09:00 CET Market, Geopolitics &amp; Quant Terminal · Informational &amp; analytical framework only — not licensed investment advice.
          </footer>
        </div>
      </div>
    </div>
  );
}
