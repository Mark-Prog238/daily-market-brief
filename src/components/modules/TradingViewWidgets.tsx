"use client";

import React, { useEffect, useRef } from "react";

const TICKER_TAPE_SYMBOLS = [
  { proName: "XETR:VWCE", title: "VWCE" },
  { proName: "AMEX:SPY", title: "SPY" },
  { proName: "NASDAQ:QQQ", title: "QQQ" },
  { proName: "NASDAQ:GOOGL", title: "GOOGL" },
  { proName: "NASDAQ:MSFT", title: "MSFT" },
  { proName: "NASDAQ:NVDA", title: "NVDA" },
  { proName: "NASDAQ:AAPL", title: "AAPL" },
  { proName: "NASDAQ:AMZN", title: "AMZN" },
  { proName: "NASDAQ:META", title: "META" },
  { proName: "NASDAQ:TSLA", title: "TSLA" },
  { proName: "NASDAQ:ASML", title: "ASML" },
  { proName: "BINANCE:BTCUSDT", title: "BTC" },
  { proName: "BINANCE:ETHUSDT", title: "ETH" },
  { proName: "BINANCE:SOLUSDT", title: "SOL" },
  { proName: "FX:EURUSD", title: "EUR/USD" },
];

export const TradingViewTickerTape = React.memo(function TradingViewTickerTape() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";

    const widgetHost = document.createElement("div");
    widgetHost.className = "tradingview-widget-container__widget";
    container.appendChild(widgetHost);

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbols: TICKER_TAPE_SYMBOLS,
      showSymbolLogo: true,
      isTransparent: true,
      displayMode: "adaptive",
      colorTheme: "dark",
      locale: "en",
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="tradingview-widget-container w-full overflow-hidden border-b border-zinc-800/80 bg-zinc-950/90"
    />
  );
});

export interface TradingViewAdvancedChartProps {
  symbol: string;
  height?: number;
}

export const TradingViewAdvancedChart = React.memo(function TradingViewAdvancedChart({
  symbol,
  height = 480,
}: TradingViewAdvancedChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";

    const widgetHost = document.createElement("div");
    widgetHost.className = "tradingview-widget-container__widget";
    widgetHost.style.height = "100%";
    widgetHost.style.width = "100%";
    container.appendChild(widgetHost);

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval: "D",
      timezone: "Europe/Ljubljana",
      theme: "dark",
      style: "1",
      locale: "en",
      backgroundColor: "#09090b",
      gridColor: "rgba(255,255,255,0.04)",
      allow_symbol_change: true,
      calendar: false,
      studies: ["STD;SMA", "STD;RSI"],
      support_host: "https://www.tradingview.com",
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [symbol, height]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="tradingview-widget-container w-full overflow-hidden rounded-md bg-[#09090b]"
    />
  );
});

export interface TradingViewTechnicalGaugeProps {
  symbol: string;
}

export const TradingViewTechnicalGauge = React.memo(function TradingViewTechnicalGauge({
  symbol,
}: TradingViewTechnicalGaugeProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = "";

    const widgetHost = document.createElement("div");
    widgetHost.className = "tradingview-widget-container__widget";
    widgetHost.style.height = "100%";
    widgetHost.style.width = "100%";
    container.appendChild(widgetHost);

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js";
    script.async = true;
    script.innerHTML = JSON.stringify({
      interval: "1D",
      width: "100%",
      isTransparent: true,
      height: 340,
      symbol,
      showIntervalTabs: true,
      displayMode: "single",
      locale: "en",
      colorTheme: "dark",
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [symbol]);

  return (
    <div
      ref={containerRef}
      style={{ height: 340 }}
      className="tradingview-widget-container w-full overflow-hidden rounded-md"
    />
  );
});
