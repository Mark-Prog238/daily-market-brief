"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, Trash2 } from "lucide-react";
import type { DailyReport, AssetItem } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { TradingViewAdvancedChart } from "./TradingViewWidgets";

interface AiAnalyzerModuleProps {
  report: DailyReport;
}

interface CustomAnalysisResult {
  ticker: string;
  name: string;
  stance: string;
  conviction: string;
  riskScore: number;
  valuationNote: string;
  buyZone: string;
  invalidation: string;
  bullCase: string;
  bearCase: string;
  catalysts: string;
  councilSynthesis: string;
}

interface CacheEntry {
  ticker: string;
  tvSymbol: string;
  timestamp: number;
  result: CustomAnalysisResult;
}

interface QuotaRecord {
  date: string;
  used: number;
}

const API_KEY_STORAGE = "gemini_api_key";
const QUOTA_LIMIT_STORAGE = "ai_analyzer_quota_limit";
const QUOTA_USAGE_STORAGE = "ai_analyzer_quota_usage";
const CACHE_STORAGE = "ai_analyzer_cache_v1";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_SECONDS = 30;
const QUOTA_OPTIONS = [3, 5, 10] as const;
const QUICK_TICKERS = ["NVDA", "BTC", "PLTR", "AMD", "SAP", "XRP"] as const;

const KNOWN_TV_SYMBOLS: Record<string, string> = {
  PLTR: "NASDAQ:PLTR",
  AMD: "NASDAQ:AMD",
  SAP: "NYSE:SAP",
  XRP: "BINANCE:XRPUSDT",
  BTC: "BINANCE:BTCUSDT",
  ETH: "BINANCE:ETHUSDT",
  SOL: "BINANCE:SOLUSDT",
  DOGE: "BINANCE:DOGEUSDT",
  ADA: "BINANCE:ADAUSDT",
  AVAX: "BINANCE:AVAXUSDT",
  LINK: "BINANCE:LINKUSDT",
  SUI: "BINANCE:SUIUSDT",
  BNB: "BINANCE:BNBUSDT",
  NVDA: "NASDAQ:NVDA",
  AAPL: "NASDAQ:AAPL",
  MSFT: "NASDAQ:MSFT",
  GOOGL: "NASDAQ:GOOGL",
  META: "NASDAQ:META",
  AMZN: "NASDAQ:AMZN",
  TSLA: "NASDAQ:TSLA",
  ASML: "NASDAQ:ASML",
  AVGO: "NASDAQ:AVGO",
  TSM: "NYSE:TSM",
  SPY: "AMEX:SPY",
  QQQ: "NASDAQ:QQQ",
};

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveTvSymbol(ticker: string, assets: AssetItem[]): string {
  const clean = ticker.trim().toUpperCase();
  const preloaded = assets.find((a) => a.ticker.toUpperCase() === clean);
  if (preloaded) return preloaded.tv;
  if (KNOWN_TV_SYMBOLS[clean]) return KNOWN_TV_SYMBOLS[clean];
  return clean;
}

function readCacheMap(): Record<string, CacheEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    const fresh: Record<string, CacheEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.timestamp === "number" && now - v.timestamp < CACHE_TTL_MS) {
        fresh[k] = v;
      }
    }
    return fresh;
  } catch {
    return {};
  }
}

function writeCacheEntry(entry: CacheEntry): void {
  if (typeof window === "undefined") return;
  try {
    const current = readCacheMap();
    current[entry.ticker] = entry;
    window.localStorage.setItem(CACHE_STORAGE, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function readTodayUsage(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(QUOTA_USAGE_STORAGE);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as QuotaRecord;
    if (parsed.date !== getLocalDateKey()) {
      return 0;
    }
    return Number.isFinite(parsed.used) ? Math.max(0, parsed.used) : 0;
  } catch {
    return 0;
  }
}

function writeTodayUsage(used: number): void {
  if (typeof window === "undefined") return;
  try {
    const record: QuotaRecord = { date: getLocalDateKey(), used };
    window.localStorage.setItem(QUOTA_USAGE_STORAGE, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
}

function stanceColorClass(stance: string, isBuy?: boolean): string {
  if (isBuy === true) return "text-emerald-400";
  const upper = stance.toUpperCase();
  if (upper.includes("BUY") || upper.includes("ACCUM")) return "text-emerald-400";
  if (upper.includes("AVOID") || upper.includes("REDUCE") || upper.includes("SELL")) {
    return "text-red-400";
  }
  return "text-amber-400";
}

export function AiAnalyzerModule({ report }: AiAnalyzerModuleProps) {
  const defaultAsset = report.assets[0] ?? null;

  const [query, setQuery] = React.useState<string>(defaultAsset?.ticker ?? "NVDA");
  const [activeTicker, setActiveTicker] = React.useState<string>(defaultAsset?.ticker ?? "NVDA");
  const [activeTvSymbol, setActiveTvSymbol] = React.useState<string>(
    defaultAsset?.tv ?? "NASDAQ:NVDA"
  );

  // Result state
  const [preloadedAsset, setPreloadedAsset] = React.useState<AssetItem | null>(defaultAsset);
  const [customResult, setCustomResult] = React.useState<CustomAnalysisResult | null>(null);
  const [sourceMode, setSourceMode] = React.useState<"preloaded" | "cache" | "live">("preloaded");
  const [cachedAt, setCachedAt] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // Key, quota, and cooldown state
  const [apiKey, setApiKey] = React.useState<string>("");
  const [apiKeyDraft, setApiKeyDraft] = React.useState<string>("");
  const [showKey, setShowKey] = React.useState<boolean>(false);
  const [keyPanelOpen, setKeyPanelOpen] = React.useState<boolean>(false);
  const [keySavedFlash, setKeySavedFlash] = React.useState<boolean>(false);
  const [quotaLimit, setQuotaLimit] = React.useState<number>(5);
  const [quotaUsed, setQuotaUsed] = React.useState<number>(0);
  const [cooldownLeft, setCooldownLeft] = React.useState<number>(0);

  // Hydrate browser-only localStorage settings
  React.useEffect(() => {
    const storedKey = window.localStorage.getItem(API_KEY_STORAGE) ?? "";
    setApiKey(storedKey);
    setApiKeyDraft(storedKey);

    const storedLimitRaw = window.localStorage.getItem(QUOTA_LIMIT_STORAGE);
    const storedLimit = storedLimitRaw ? parseInt(storedLimitRaw, 10) : 5;
    if (storedLimit === 3 || storedLimit === 5 || storedLimit === 10) {
      setQuotaLimit(storedLimit);
    }

    setQuotaUsed(readTodayUsage());
  }, []);

  // Cooldown countdown ticker
  React.useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  // Auto-reset daily quota if calendar date rolls over at midnight
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setQuotaUsed(readTodayUsage());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSaveApiKey = () => {
    const trimmed = apiKeyDraft.trim();
    window.localStorage.setItem(API_KEY_STORAGE, trimmed);
    setApiKey(trimmed);
    setKeySavedFlash(true);
    window.setTimeout(() => setKeySavedFlash(false), 2000);
  };

  const handleClearApiKey = () => {
    window.localStorage.removeItem(API_KEY_STORAGE);
    setApiKey("");
    setApiKeyDraft("");
  };

  const handleChangeQuotaLimit = (limit: number) => {
    setQuotaLimit(limit);
    window.localStorage.setItem(QUOTA_LIMIT_STORAGE, String(limit));
  };

  const runAnalysis = React.useCallback(
    async (rawTicker: string) => {
      const clean = rawTicker.trim().toUpperCase();
      if (!clean) return;

      setError(null);
      setQuery(clean);
      setActiveTicker(clean);
      const tvSym = resolveTvSymbol(clean, report.assets);
      setActiveTvSymbol(tvSym);

      // 1. Instant 0-token lookup for pre-loaded universe
      const found = report.assets.find((a) => a.ticker.toUpperCase() === clean);
      if (found) {
        setPreloadedAsset(found);
        setCustomResult(null);
        setSourceMode("preloaded");
        setCachedAt(null);
        return;
      }

      // 2. Check 24-hour localStorage result cache (0 tokens)
      const cacheMap = readCacheMap();
      const cached = cacheMap[clean];
      if (cached) {
        setPreloadedAsset(null);
        setCustomResult(cached.result);
        setActiveTvSymbol(cached.tvSymbol || tvSym);
        setSourceMode("cache");
        setCachedAt(cached.timestamp);
        return;
      }

      // 3. Custom live Gemini 3.5 Flash-Lite call with guards
      const todayUsed = readTodayUsage();
      setQuotaUsed(todayUsed);

      if (!apiKey) {
        setPreloadedAsset(null);
        setCustomResult(null);
        setKeyPanelOpen(true);
        setError(
          `Ticker "${clean}" is outside the ${report.assets.length} pre-loaded assets. Configure your browser-only Gemini API key above to run a live IC query.`
        );
        return;
      }

      if (todayUsed >= quotaLimit) {
        setError(
          `Daily quota reached (${todayUsed}/${quotaLimit} live calls today). Quota resets automatically at midnight, or raise your daily cap.`
        );
        return;
      }

      if (cooldownLeft > 0) {
        setError(`Cooldown active: wait ${cooldownLeft}s before the next live Gemini call.`);
        return;
      }

      setLoading(true);
      setPreloadedAsset(null);

      const prompt = [
        `You are an institutional hedge fund investment committee analyst.`,
        `Current macro regime (${report.displayDate}): ${report.regime}.`,
        `Analyze ticker "${clean}" concisely and return ONLY valid JSON with these exact string/number keys:`,
        `{`,
        `  "ticker": "${clean}",`,
        `  "name": "Full Company or Asset Name",`,
        `  "stance": "BUY | ACCUMULATE | HOLD | REDUCE | AVOID",`,
        `  "conviction": "HIGH | MEDIUM | LOW",`,
        `  "riskScore": 1 to 10 integer,`,
        `  "valuationNote": "Key valuation multiple, market cap, or positioning metric",`,
        `  "buyZone": "Tactical entry range or level",`,
        `  "invalidation": "Thesis invalidation level or condition",`,
        `  "bullCase": "2 concise sentences on upside drivers",`,
        `  "bearCase": "2 concise sentences on downside risks",`,
        `  "catalysts": "Key upcoming catalysts",`,
        `  "councilSynthesis": "2-sentence committee verdict in the current macro regime"`,
        `}`,
      ].join("\n");

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                maxOutputTokens: 650,
                temperature: 0.3,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`Gemini API HTTP ${res.status}: ${errBody.slice(0, 180)}`);
        }

        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };

        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (!rawText) {
          throw new Error("Empty response from Gemini 3.5 Flash-Lite.");
        }

        const cleanedJson = rawText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/, "")
          .trim();

        let parsed: CustomAnalysisResult;
        try {
          const obj = JSON.parse(cleanedJson) as Partial<CustomAnalysisResult>;
          parsed = {
            ticker: obj.ticker || clean,
            name: obj.name || clean,
            stance: obj.stance || "HOLD",
            conviction: obj.conviction || "MEDIUM",
            riskScore:
              typeof obj.riskScore === "number" && Number.isFinite(obj.riskScore)
                ? Math.min(10, Math.max(1, Math.round(obj.riskScore)))
                : 6,
            valuationNote: obj.valuationNote || "See live chart & filings",
            buyZone: obj.buyZone || "Staggered bids below spot",
            invalidation: obj.invalidation || "Break of major weekly support",
            bullCase: obj.bullCase || "Constructive secular drivers.",
            bearCase: obj.bearCase || "Macro rate & valuation sensitivity.",
            catalysts: obj.catalysts || "Upcoming earnings & macro prints.",
            councilSynthesis: obj.councilSynthesis || rawText.slice(0, 320),
          };
        } catch {
          parsed = {
            ticker: clean,
            name: clean,
            stance: "REVIEW",
            conviction: "MEDIUM",
            riskScore: 6,
            valuationNote: "Unstructured model output",
            buyZone: "N/A",
            invalidation: "N/A",
            bullCase: "See synthesis below.",
            bearCase: "Verify key levels on live chart.",
            catalysts: "Check upcoming earnings calendar.",
            councilSynthesis: rawText.slice(0, 500),
          };
        }

        const nextUsed = todayUsed + 1;
        writeTodayUsage(nextUsed);
        setQuotaUsed(nextUsed);
        setCooldownLeft(COOLDOWN_SECONDS);

        const nowTs = Date.now();
        writeCacheEntry({
          ticker: clean,
          tvSymbol: tvSym,
          timestamp: nowTs,
          result: parsed,
        });

        setCustomResult(parsed);
        setSourceMode("live");
        setCachedAt(nowTs);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to analyze ticker.";
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [apiKey, cooldownLeft, quotaLimit, report.assets, report.displayDate, report.regime]
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runAnalysis(query);
  };

  const remainingQuota = Math.max(0, quotaLimit - quotaUsed);
  const quotaPct = Math.min(100, Math.round((remainingQuota / quotaLimit) * 100));

  return (
    <div className="space-y-4">
      {/* Institutional Research-Query Terminal Bar */}
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Sharp Query Input */}
          <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                &gt;
              </span>
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value.toUpperCase())}
                placeholder="TICKER LOOKUP (NVDA, BTC, PLTR, AMD, SAP, XRP...)"
                className="h-8 rounded-sm border-border bg-background pl-7 font-mono text-xs uppercase tracking-wide"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-8 shrink-0 rounded-sm bg-foreground px-4 font-mono text-xs font-semibold uppercase tracking-wider text-background transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading ? "Running..." : "Analyze"}
            </button>
          </form>

          {/* Compact Mono Quota Meter + BYOK Drawer Toggle */}
          <div className="flex flex-wrap items-center gap-4 lg:border-l lg:border-border lg:pl-4">
            <div className="flex items-center gap-2.5">
              <span className="section-label">Quota</span>
              <div className="w-16 overflow-hidden rounded-none bg-secondary">
                <div
                  className={cn(
                    "h-1 transition-all",
                    remainingQuota === 0
                      ? "bg-red-400"
                      : remainingQuota <= 1
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                  )}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                {remainingQuota}/{quotaLimit}
              </span>
              {cooldownLeft > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-amber-400">
                  {cooldownLeft}s
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setKeyPanelOpen((open) => !open)}
              className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <span>BYOK</span>
              <span
                className={cn(
                  "text-[10px]",
                  apiKey ? "text-emerald-400" : "text-muted-foreground"
                )}
              >
                {apiKey ? "SET" : "NONE"}
              </span>
              {keyPanelOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
        </div>

        {/* Quick-Lookup Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/40 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="section-label mr-1.5">Quick</span>
            {QUICK_TICKERS.map((sym) => {
              const isPreloaded = report.assets.some((a) => a.ticker === sym);
              const isActive = activeTicker === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => void runAnalysis(sym)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] transition-colors",
                    isActive
                      ? "border-foreground bg-foreground font-semibold text-background"
                      : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {sym}
                  {isPreloaded && (
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        isActive ? "bg-emerald-600" : "bg-emerald-400"
                      )}
                      title="0-token pre-loaded"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {report.assets.length} PRELOADED (0 TOK) · GEMINI 3.5 FLASH-LITE
          </span>
        </div>

        {/* Collapsible BYOK Key & Daily Cap Drawer */}
        {keyPanelOpen && (
          <div className="flex flex-col gap-3 border-t border-border bg-background/60 px-4 py-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
              <span className="section-label shrink-0">Gemini Key</span>
              <div className="relative max-w-md flex-1">
                <Input
                  type={showKey ? "text" : "password"}
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  placeholder="Browser-only localStorage key (max 650 tok/call)"
                  className="h-7 rounded-sm border-border bg-background pr-8 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="h-7 rounded-sm border border-border bg-accent px-3 font-mono text-[11px] text-foreground transition-colors hover:bg-foreground hover:text-background"
              >
                {keySavedFlash ? "SAVED" : "SAVE"}
              </button>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  title="Clear stored API key"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-red-500/40 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="section-label">Daily Cap</span>
              <div className="inline-flex gap-px overflow-hidden rounded-sm border border-border bg-border">
                {QUOTA_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleChangeQuotaLimit(opt)}
                    className={cn(
                      "px-2 py-1 font-mono text-[10px] tabular-nums transition-colors",
                      quotaLimit === opt
                        ? "bg-foreground font-semibold text-background"
                        : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {opt}/d
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-baseline gap-3 rounded-md border border-red-500/30 bg-card px-4 py-2.5 text-xs">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
            ERR
          </span>
          <span className="text-red-300">{error}</span>
        </div>
      )}

      {/* Main Split: IC Report Dossier (Left) + TradingView Tape (Right) */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border xl:grid-cols-12">
        {/* Left: Structured IC Report Output */}
        <div className="flex flex-col bg-card xl:col-span-6">
          {/* Dossier Header */}
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-base font-bold tracking-tight text-foreground">
                  {activeTicker}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {preloadedAsset?.name ?? customResult?.name ?? "Custom Ticker Lookup"}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
                {sourceMode === "preloaded" && preloadedAsset && "PRELOADED DOSSIER · 0 TOK"}
                {sourceMode === "cache" &&
                  customResult &&
                  `24H CACHE · 0 TOK${
                    cachedAt
                      ? ` · ${new Date(cachedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`
                      : ""
                  }`}
                {sourceMode === "live" && customResult && "LIVE · GEMINI 3.5 FLASH-LITE"}
              </div>
            </div>

            {(preloadedAsset || customResult) && (
              <div className="shrink-0 text-right">
                <div className="section-label">Stance</div>
                <div
                  className={cn(
                    "font-mono text-xs font-bold uppercase tracking-wider",
                    preloadedAsset
                      ? stanceColorClass(preloadedAsset.stance, preloadedAsset.isBuy)
                      : stanceColorClass(customResult?.stance ?? "")
                  )}
                >
                  {preloadedAsset ? preloadedAsset.stance : customResult?.stance}
                </div>
              </div>
            )}
          </div>

          {/* Dossier Body */}
          {loading ? (
            <div className="flex flex-1 items-center justify-center py-16 font-mono text-xs text-muted-foreground">
              QUERYING GEMINI 3.5 FLASH-LITE · {activeTicker} (MAX 650 TOK)...
            </div>
          ) : preloadedAsset ? (
            <div className="flex flex-1 flex-col">
              {/* Primary Metrics Strip */}
              <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
                <div className="bg-card px-4 py-3">
                  <div className="section-label">Spot</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {preloadedAsset.sym}
                    {preloadedAsset.cur.toLocaleString(undefined, {
                      minimumFractionDigits: preloadedAsset.dec,
                      maximumFractionDigits: preloadedAsset.dec,
                    })}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="section-label">1D / YTD</div>
                  <div className="mt-1 font-mono text-xs font-medium tabular-nums text-foreground">
                    {preloadedAsset.chg1d} / {preloadedAsset.ytd}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="section-label">P/E · Cap</div>
                  <div className="mt-1 truncate font-mono text-xs font-medium tabular-nums text-foreground">
                    {preloadedAsset.pe} · {preloadedAsset.cap}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="section-label">Risk · Conv</div>
                  <div className="mt-1 font-mono text-xs font-medium tabular-nums text-foreground">
                    {preloadedAsset.risk}/10 · {preloadedAsset.conviction}
                  </div>
                </div>
              </div>

              {/* Tactical Levels Strip */}
              <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-3">
                <div className="bg-card px-4 py-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Buy Zone
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-foreground">
                    {preloadedAsset.buyZone}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                    Truck Zone
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-foreground">
                    {preloadedAsset.truckZone}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
                    Invalidation
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-foreground">
                    {preloadedAsset.invalid}
                  </div>
                </div>
              </div>

              {/* Bull / Bear Thesis Split */}
              <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-2">
                <div className="bg-card px-5 py-3.5">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Bull Thesis
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {preloadedAsset.bull}
                  </p>
                </div>
                <div className="bg-card px-5 py-3.5">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
                    Bear Thesis
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {preloadedAsset.bear}
                  </p>
                </div>
              </div>

              {/* Council Verdict */}
              <div className="flex-1 bg-card px-5 py-4">
                <div className="border-l-2 border-foreground pl-3">
                  <div className="section-label text-foreground">Investment Council Verdict</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {preloadedAsset.council}
                  </p>
                </div>
              </div>
            </div>
          ) : customResult ? (
            <div className="flex flex-1 flex-col">
              {/* Custom Metrics Strip */}
              <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-3">
                <div className="bg-card px-4 py-3">
                  <div className="section-label">Conviction</div>
                  <div className="mt-1 font-mono text-xs font-semibold text-foreground">
                    {customResult.conviction}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="section-label">Risk Score</div>
                  <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-foreground">
                    {customResult.riskScore}/10
                  </div>
                </div>
                <div className="col-span-2 bg-card px-4 py-3 sm:col-span-1">
                  <div className="section-label">Valuation</div>
                  <div className="mt-1 truncate font-mono text-xs text-foreground">
                    {customResult.valuationNote}
                  </div>
                </div>
              </div>

              {/* Custom Tactical Levels */}
              <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-2">
                <div className="bg-card px-4 py-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Tactical Buy Zone
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-foreground">
                    {customResult.buyZone}
                  </div>
                </div>
                <div className="bg-card px-4 py-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
                    Invalidation
                  </div>
                  <div className="mt-1 font-mono text-xs tabular-nums text-foreground">
                    {customResult.invalidation}
                  </div>
                </div>
              </div>

              {/* Bull / Bear */}
              <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-2">
                <div className="bg-card px-5 py-3.5">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Bull Case
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {customResult.bullCase}
                  </p>
                </div>
                <div className="bg-card px-5 py-3.5">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-400">
                    Bear Case
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {customResult.bearCase}
                  </p>
                </div>
              </div>

              {/* Catalysts */}
              <div className="border-b border-border bg-card px-5 py-3.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  Key Catalysts
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {customResult.catalysts}
                </p>
              </div>

              {/* Council Synthesis */}
              <div className="flex-1 bg-card px-5 py-4">
                <div className="border-l-2 border-foreground pl-3">
                  <div className="section-label text-foreground">Council Synthesis</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {customResult.councilSynthesis}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center px-6 py-16 text-center font-mono text-xs text-muted-foreground">
              ENTER ANY TICKER ABOVE FOR PRE-LOADED IC BRIEF (0 TOK) OR LIVE GEMINI 3.5 FLASH-LITE QUERY.
            </div>
          )}
        </div>

        {/* Right: Side-by-Side Live TradingView Advanced Chart */}
        <div className="flex flex-col bg-card xl:col-span-6">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <span className="section-label">Live Market Tape</span>
            <span className="font-mono text-xs tabular-nums text-foreground">
              {activeTvSymbol}
            </span>
          </div>
          <div className="flex-1 p-3">
            <TradingViewAdvancedChart symbol={activeTvSymbol} height={480} />
          </div>
        </div>
      </div>
    </div>
  );
}
