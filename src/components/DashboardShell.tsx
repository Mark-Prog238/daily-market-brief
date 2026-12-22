"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Calculator,
  CalendarClock,
  FileText,
  Globe2,
  LayoutDashboard,
  Menu,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import type { DailyReport, Manifest } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { CustomAudioPlayer } from "@/components/CustomAudioPlayer";
import { CommandPalette } from "@/components/CommandPalette";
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

const NAV_ITEMS: {
  key: ModuleKey;
  label: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "overview", label: "Overview", code: "01", icon: LayoutDashboard },
  { key: "terminal", label: "Terminal", code: "02", icon: BarChart3 },
  { key: "council", label: "IC Council", code: "03", icon: ShieldAlert },
  { key: "quant", label: "Quant Lab", code: "04", icon: Calculator },
  { key: "ai", label: "AI Analyst", code: "05", icon: Sparkles },
  { key: "geo", label: "Geopolitics", code: "06", icon: Globe2 },
  { key: "archive", label: "Archive", code: "07", icon: CalendarClock },
];

export function DashboardShell() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeModule, setActiveModule] = useState<ModuleKey>("overview");
  const [activeTicker, setActiveTicker] = useState<string>("GOOGL");
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function handleOpenTicker(ticker: string) {
    setActiveTicker(ticker);
    setActiveModule("terminal");
  }

  function handleSwitchModule(mod: string) {
    setActiveModule(mod as ModuleKey);
    setMobileOpen(false);
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activeModule);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Live TradingView Ticker Tape */}
      <div className="border-b border-border bg-card">
        <TradingViewTickerTape />
      </div>

      <div className="flex flex-1 min-w-0">
        {/* Institutional Left Rail */}
        <aside className="hidden lg:flex lg:w-56 lg:flex-col border-r border-border bg-card/40 shrink-0">
          <div className="h-12 px-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-mono font-semibold tracking-tight text-foreground">
                MARKS.TERMINAL
              </span>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground">v3.0</span>
          </div>

          <div className="p-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="w-full h-8 px-2.5 rounded-md border border-border bg-background hover:bg-accent/60 flex items-center justify-between text-[11px] text-muted-foreground transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Search className="h-3 w-3" />
                <span>Jump to...</span>
              </span>
              <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-secondary text-muted-foreground">
                ⌘K
              </kbd>
            </button>
          </div>

          <nav className="flex-1 px-2 space-y-0.5">
            <div className="px-2.5 py-1.5 section-label">Desks</div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveModule(item.key)}
                  className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors ${
                    active
                      ? "bg-accent text-foreground font-medium"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-foreground rounded-r" />
                  )}
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground/70">
                    {item.code}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Compact Briefing PDFs */}
          {report && (
            <div className="p-3 border-t border-border space-y-1.5">
              <div className="section-label flex items-center justify-between">
                <span>Reports</span>
                <span className="font-mono">{report.date}</span>
              </div>
              <div className="space-y-1">
                {[
                  { href: report.files.pdf1, label: "01 · Executive Brief" },
                  { href: report.files.pdf2, label: "02 · Asset Deep Dive" },
                  { href: report.files.pdf3, label: "03 · News & Geopolitics" },
                ].map((doc) => (
                  <a
                    key={doc.label}
                    href={doc.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between px-2 py-1.5 rounded text-[11px] text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileText className="h-3 w-3 shrink-0" />
                      <span className="truncate">{doc.label}</span>
                    </span>
                    <span className="font-mono text-[9px] uppercase">PDF</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-60 bg-card border-r border-border p-3 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <span className="text-xs font-mono font-semibold">MARKS.TERMINAL</span>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <nav className="mt-2 space-y-0.5 flex-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSwitchModule(item.key)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded text-xs ${
                        active
                          ? "bg-accent text-foreground font-medium"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-3.5 w-3.5" />
                        <span>{item.label}</span>
                      </span>
                      <span className="font-mono text-[10px]">{item.code}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Compact 48px Command Bar */}
          <header className="sticky top-0 z-30 min-h-12 border-b border-border bg-background/95 backdrop-blur px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="icon"
                className="lg:hidden h-7 w-7"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-3.5 w-3.5" />
              </Button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
                  {currentNav?.label}
                </h1>
                {report && (
                  <>
                    <span className="text-border">/</span>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {report.displayDate}
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-sm border border-amber-500/25 bg-amber-500/10 text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      {report.regime}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {report && <CustomAudioPlayer src={report.files.audio} />}

              {manifest && (
                <select
                  aria-label="Select Report Date"
                  value={selectedDate}
                  onChange={(e) => loadDate(e.target.value)}
                  className="h-8 rounded-md border border-border bg-card px-2.5 text-[11px] font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {manifest.reports.map((r) => (
                    <option key={r.date} value={r.date}>
                      {r.date}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </header>

          {/* Module Content */}
          <main className="flex-1 p-4 md:p-5 max-w-[1480px] w-full mx-auto">
            {error && (
              <div className="rounded-md border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400 mb-4 font-mono">
                {error}
              </div>
            )}

            {!report ? (
              <div className="py-24 text-center text-xs font-mono text-muted-foreground">
                Loading market data...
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

          <footer className="border-t border-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
            <span>news.marksalamon.me · 09:00 CET Automated Desk</span>
            <span>Informational &amp; quantitative analysis only — not investment advice.</span>
          </footer>
        </div>
      </div>

      {report && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          assets={report.assets}
          onSelectTicker={handleOpenTicker}
          onSelectModule={handleSwitchModule}
        />
      )}
    </div>
  );
}
