"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import type { AssetItem } from "@/lib/types";
import { formatAssetPrice } from "@/lib/utils";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  assets: AssetItem[];
  onSelectTicker: (ticker: string) => void;
  onSelectModule: (mod: string) => void;
}

const MODULES = [
  { key: "overview", label: "Overview & Macro Desk", hint: "Macro barometer & YTD" },
  { key: "terminal", label: "Market Terminal", hint: "Live TradingView & Ranges" },
  { key: "council", label: "Hedge Fund Council", hint: "IC Matrix & Asymmetry Map" },
  { key: "quant", label: "Quant & Risk Lab", hint: "Kelly, Tranches, DCA, FX" },
  { key: "ai", label: "AI Ticker Council", hint: "On-demand ticker analysis" },
  { key: "geo", label: "Geopolitics Desk", hint: "Policy, Movers & 7D Radar" },
  { key: "archive", label: "Report Archive", hint: "Historical briefings" },
];

export function CommandPalette({
  open,
  onClose,
  assets,
  onSelectTicker,
  onSelectModule,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === "Escape" && open) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedAssets = assets
    .filter(
      (a) =>
        !q ||
        a.ticker.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.cat.toLowerCase().includes(q)
    )
    .slice(0, 8);

  const matchedModules = MODULES.filter(
    (m) => !q || m.label.toLowerCase().includes(q) || m.hint.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/70 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-md border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to ticker (NVDA, VWCE, BTC) or module..."
            className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-border">
          {matchedAssets.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 section-label">Assets</div>
              {matchedAssets.map((a) => (
                <button
                  key={a.ticker}
                  type="button"
                  onClick={() => {
                    onSelectTicker(a.ticker);
                    setQuery("");
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-foreground w-12">
                      {a.ticker}
                    </span>
                    <span className="text-xs text-muted-foreground truncate max-w-[190px]">
                      {a.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                    <span className="text-foreground">{formatAssetPrice(a.sym, a.cur, a.dec)}</span>
                    <span className={a.chg1d.startsWith("-") ? "text-red-400" : "text-emerald-400"}>
                      {a.chg1d}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {matchedModules.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 section-label">Workspaces</div>
              {matchedModules.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    onSelectModule(m.key);
                    setQuery("");
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left hover:bg-accent transition-colors"
                >
                  <span className="text-xs font-medium text-foreground">{m.label}</span>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {m.hint}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
