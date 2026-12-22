export interface ManifestEntry {
  date: string;
  label: string;
  headline: string;
  regime: string;
  equitiesMood: string;
  cryptoMood: string;
}

export interface Manifest {
  latest: string;
  reports: ManifestEntry[];
}

export interface KpiItem {
  label: string;
  val: string;
  sub: string;
  tone: "up" | "down" | "warn" | "neutral";
}

export interface CouncilSeat {
  seat: string;
  bias: string;
  tone: "up" | "down" | "blue" | "warn";
  summary: string;
}

export interface AssetItem {
  ticker: string;
  tv: string;
  name: string;
  cat: "etf" | "tech" | "catalyst" | "crypto";
  sym: string;
  dec: number;
  cur: number;
  chg1d: string;
  ytd: string;
  ath: number;
  athDate: string;
  dd: string;
  wLow: number;
  wHigh: number;
  mLow: number;
  mHigh: number;
  qLow: number;
  qHigh: number;
  avg: number;
  pe: string;
  cap: string;
  risk: number;
  conviction: string;
  stance: string;
  isBuy: boolean;
  buyZone: string;
  truckZone: string;
  invalid: string;
  bull: string;
  bear: string;
  council: string;
}

export interface GeoItem {
  region: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  detail: string;
}

export interface MoverItem {
  ticker: string;
  move: string;
  tone: "up" | "down" | "warn";
  detail: string;
}

export interface CalendarItem {
  when: string;
  event: string;
  assets: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
}

export interface DailyReport {
  date: string;
  displayDate: string;
  regime: string;
  badges: { text: string; tone: "green" | "red" | "amber" | "blue" }[];
  files: {
    audio: string;
    pdf1: string;
    pdf2: string;
    pdf3: string;
  };
  kpis: KpiItem[];
  councilSeats: CouncilSeat[];
  assets: AssetItem[];
  geopolitics: GeoItem[];
  movers: MoverItem[];
  calendar: CalendarItem[];
}
