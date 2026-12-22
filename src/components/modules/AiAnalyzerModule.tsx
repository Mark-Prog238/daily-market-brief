"use client";

import * as React from "react";
import {
  Sparkles,
  Search,
  KeyRound,
  ShieldCheck,
  Clock,
  Database,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  Zap,
} from "lucide-react";
import type { DailyReport, AssetItem } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

      // 3. Custom live Gemini 2.5 Flash call with guards
      const todayUsed = readTodayUsage();
      setQuotaUsed(todayUsed);

      if (!apiKey) {
        setPreloadedAsset(null);
        setCustomResult(null);
        setError(
          `Ticker "${clean}" is outside the 16 pre-loaded assets. Save your browser-only Gemini API key below to run a live analysis.`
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
        setError(`Cooldown active: please wait ${cooldownLeft}s before the next live Gemini call.`);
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
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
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
          throw new Error("Empty response from Gemini 2.5 Flash.");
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
    <div className="space-y-5">
      {/* Top Bar: Search + Budget & Guardrails */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Search & Quick Picks */}
        <Card className="xl:col-span-7">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <CardTitle>AI Ticker Analyzer · Any Global Equity or Crypto</CardTitle>
              </div>
              <Badge variant="bull" className="text-[10px]">
                {report.assets.length} Pre-Loaded (0 Tokens)
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value.toUpperCase())}
                  placeholder="Enter any ticker (e.g. PLTR, AMD, SAP, XRP, NVDA, BTC)..."
                  className="pl-8 font-mono uppercase"
                />
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? "Analyzing..." : "Analyze"}
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-muted-foreground">Quick lookup:</span>
              {QUICK_TICKERS.map((sym) => {
                const isPreloaded = report.assets.some((a) => a.ticker === sym);
                const isActive = activeTicker === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => void runAnalysis(sym)}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                      isActive
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-secondary/50 text-foreground hover:bg-secondary"
                    }`}
                  >
                    {sym}
                    {isPreloaded && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="0-token pre-loaded" />
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Browser-only API Key & Daily Quota Guard */}
        <Card className="xl:col-span-5">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-400" />
                <CardTitle>Gemini 2.5 Flash · Cost &amp; Quota Guard</CardTitle>
              </div>
              <span className="text-[10px] text-muted-foreground">
                Browser-only · max 650 tok
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Input
                  type={showKey ? "text" : "password"}
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  placeholder="Paste Gemini API key (stored in localStorage only)"
                  className="pr-8 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                >
                  {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <Button type="button" size="sm" variant="secondary" onClick={handleSaveApiKey}>
                {keySavedFlash ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : "Save"}
              </Button>
              {apiKey && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={handleClearApiKey}
                  title="Clear stored API key"
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                </Button>
              )}
            </div>

            {/* Daily Quota Bar + Limit Selector + Cooldown */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Daily Cap:</span>
                  <div className="inline-flex rounded border border-border bg-secondary/40 p-0.5">
                    {QUOTA_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleChangeQuotaLimit(opt)}
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                          quotaLimit === opt
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt}/d
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  {cooldownLeft > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Clock className="h-3 w-3" />
                      {cooldownLeft}s
                    </span>
                  )}
                  <span className="font-mono text-foreground">
                    {remainingQuota}/{quotaLimit} left
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={`h-full transition-all ${
                    remainingQuota === 0
                      ? "bg-rose-500"
                      : remainingQuota <= 1
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Split: Analysis Dossier (Left) + Live TradingView Chart (Right) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Institutional Brief */}
        <Card className="xl:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-foreground">
                  {activeTicker}
                </span>
                <span className="text-xs text-muted-foreground">
                  {preloadedAsset?.name ?? customResult?.name ?? "Custom Ticker Lookup"}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {sourceMode === "preloaded" && preloadedAsset && (
                  <Badge variant="bull" className="gap-1 text-[10px]">
                    <ShieldCheck className="h-3 w-3" />
                    0 Tokens · Pre-Loaded Dossier
                  </Badge>
                )}
                {sourceMode === "cache" && customResult && (
                  <Badge variant="default" className="gap-1 text-[10px]">
                    <Database className="h-3 w-3" />
                    0 Tokens · 24h Cache
                    {cachedAt
                      ? ` (${new Date(cachedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })})`
                      : ""}
                  </Badge>
                )}
                {sourceMode === "live" && customResult && (
                  <Badge variant="warn" className="gap-1 text-[10px]">
                    <Zap className="h-3 w-3" />
                    Live · Gemini 2.5 Flash
                  </Badge>
                )}
              </div>
            </div>
            {(preloadedAsset || customResult) && (
              <Badge
                variant={
                  preloadedAsset
                    ? preloadedAsset.isBuy
                      ? "bull"
                      : "warn"
                    : customResult?.stance.toUpperCase().includes("BUY") ||
                      customResult?.stance.toUpperCase().includes("ACCUM")
                    ? "bull"
                    : "warn"
                }
              >
                {preloadedAsset ? preloadedAsset.stance : customResult?.stance}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
                <Sparkles className="h-5 w-5 animate-pulse text-primary" />
                <span>Querying Gemini 2.5 Flash for {activeTicker} (max 650 tokens)...</span>
              </div>
            ) : preloadedAsset ? (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Spot</div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                      {preloadedAsset.sym}
                      {preloadedAsset.cur.toLocaleString(undefined, {
                        minimumFractionDigits: preloadedAsset.dec,
                        maximumFractionDigits: preloadedAsset.dec,
                      })}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">1D / YTD</div>
                    <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                      {preloadedAsset.chg1d} / {preloadedAsset.ytd}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">P/E · Cap</div>
                    <div className="mt-0.5 truncate font-mono text-xs font-semibold">
                      {preloadedAsset.pe} · {preloadedAsset.cap}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Risk · Conv</div>
                    <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                      {preloadedAsset.risk}/10 · {preloadedAsset.conviction}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-emerald-400">
                      Buy Zone
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-foreground">
                      {preloadedAsset.buyZone}
                    </div>
                  </div>
                  <div className="rounded-md border border-primary/25 bg-primary/5 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-primary">
                      Truck Zone
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-foreground">
                      {preloadedAsset.truckZone}
                    </div>
                  </div>
                  <div className="rounded-md border border-rose-500/25 bg-rose-500/5 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-rose-400">
                      Invalidation
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-foreground">
                      {preloadedAsset.invalid}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border/70 bg-secondary/25 p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Bull Thesis
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {preloadedAsset.bull}
                    </p>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/25 p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                      Bear Thesis
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {preloadedAsset.bear}
                    </p>
                  </div>
                </div>

                <div className="rounded-md border border-primary/25 bg-primary/5 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Investment Council Verdict
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-foreground">
                    {preloadedAsset.council}
                  </p>
                </div>
              </>
            ) : customResult ? (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Conviction</div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-foreground">
                      {customResult.conviction}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Risk Score</div>
                    <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-foreground">
                      {customResult.riskScore}/10
                    </div>
                  </div>
                  <div className="col-span-2 rounded-md border border-border/70 bg-secondary/40 p-2.5 sm:col-span-1">
                    <div className="text-[10px] uppercase text-muted-foreground">Valuation</div>
                    <div className="mt-0.5 truncate text-xs font-medium text-foreground">
                      {customResult.valuationNote}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-emerald-400">
                      Tactical Buy Zone
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-foreground">
                      {customResult.buyZone}
                    </div>
                  </div>
                  <div className="rounded-md border border-rose-500/25 bg-rose-500/5 p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-rose-400">
                      Invalidation
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-foreground">
                      {customResult.invalidation}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border/70 bg-secondary/25 p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Bull Case
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {customResult.bullCase}
                    </p>
                  </div>
                  <div className="rounded-md border border-border/70 bg-secondary/25 p-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                      Bear Case
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {customResult.bearCase}
                    </p>
                  </div>
                </div>

                <div className="rounded-md border border-border/70 bg-secondary/25 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                    Key Catalysts
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {customResult.catalysts}
                  </p>
                </div>

                <div className="rounded-md border border-primary/25 bg-primary/5 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Council Synthesis
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-foreground">
                    {customResult.councilSynthesis}
                  </p>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Enter any ticker above to inspect its pre-loaded institutional brief (0 tokens) or run a live Gemini 2.5 Flash analysis.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Side-by-Side Live TradingView Advanced Chart */}
        <Card className="xl:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
            <CardTitle>Live Market Tape · {activeTvSymbol}</CardTitle>
            <Badge variant="outline" className="font-mono text-[10px]">
              TradingView Live
            </Badge>
          </CardHeader>
          <CardContent className="p-3">
            <TradingViewAdvancedChart symbol={activeTvSymbol} height={480} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
