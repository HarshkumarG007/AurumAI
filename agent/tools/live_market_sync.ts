/**
 * Aurum AI - Autonomous Live Market Sync & Shock Classifier
 * Self-heals live metal rates from Yahoo Finance Chart JSON when cached/DB rows are stale,
 * and classifies sudden 1-day rises, sudden falls, and MA15 upside/downside anomalies.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { calculate_landed_inr } from "@/ml_pipeline/fetch_wrapper";

export type SyncMetalType = "gold_24k" | "gold_22k" | "gold_18k" | "silver";

export interface DailyBarPoint {
  date: string;
  gold_usd: number;
  silver_usd: number;
  fx_rate: number;
  gold_24k_inr: number;
  gold_22k_inr: number;
  gold_18k_inr: number;
  silver_10g_inr: number;
  silver_1kg_inr: number;
  gold_1d_pct: number | null;
  silver_1d_pct: number | null;
}

export interface LiveMetalComputed {
  metal: SyncMetalType;
  price_inr: number;
  prev_close_inr: number | null;
  change_1d_pct: number | null;
  ma7: number | null;
  ma15: number | null;
  ma30: number | null;
  price_usd: number;
  fx_rate: number;
  fetched_at: string;
  source: string;
}

export interface LiveMarketSyncBundle {
  fetched_at: string;
  gold_spot_usd: number;
  silver_spot_usd: number;
  fx_rate: number;
  metals: Record<SyncMetalType, LiveMetalComputed>;
  daily_history: DailyBarPoint[];
}

export interface ShockClassification {
  status: "SURGE" | "DROP" | "NORMAL";
  reason: "sudden_rise" | "sudden_drop" | "ma_upside_surge" | "ma_downside_dip" | null;
  pct_value: number;
}

export const SHOCK_THRESHOLDS = {
  gold: { dayPct: 1.5, maUpsidePct: 2.0, maDownsidePct: -1.5 },
  silver: { dayPct: 2.5, maUpsidePct: 3.0, maDownsidePct: -1.5 },
} as const;

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes in-memory guard
const FORCE_COOLDOWN_MS = 60 * 1000; // 60s Yahoo HTTP 429 burst guard on manual force-sync
let cachedBundle: { timestamp: number; data: LiveMarketSyncBundle } | null = null;
let inflightSyncPromise: Promise<LiveMarketSyncBundle | null> | null = null;

function isTestExecutionContext(): boolean {
  if (process.env.AURUM_ENABLE_LIVE_FETCH === "true") return false;
  return (
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.env.NODE_ENV === "test" ||
    process.argv.some((a) => a.includes("--test"))
  );
}

/**
 * Classifies whether a metal shows a sudden 1-day spike/crash or significant MA15 divergence.
 */
export function classifyShockStatus(
  metal: SyncMetalType,
  change1dPct: number | null | undefined,
  devMa15Pct: number | null | undefined,
  customThresholdPct?: number | null
): ShockClassification {
  const cfg = metal === "silver" ? SHOCK_THRESHOLDS.silver : SHOCK_THRESHOLDS.gold;
  const activeDayPct =
    typeof customThresholdPct === "number" &&
    Number.isFinite(customThresholdPct) &&
    customThresholdPct >= 0.5 &&
    customThresholdPct <= 15.0
      ? customThresholdPct
      : cfg.dayPct;

  if (typeof change1dPct === "number" && Number.isFinite(change1dPct)) {
    if (change1dPct >= activeDayPct) {
      return { status: "SURGE", reason: "sudden_rise", pct_value: Math.round(change1dPct * 100) / 100 };
    }
    if (change1dPct <= -activeDayPct) {
      return { status: "DROP", reason: "sudden_drop", pct_value: Math.round(change1dPct * 100) / 100 };
    }
  }

  if (typeof devMa15Pct === "number" && Number.isFinite(devMa15Pct)) {
    if (devMa15Pct > cfg.maUpsidePct) {
      return { status: "SURGE", reason: "ma_upside_surge", pct_value: Math.round(devMa15Pct * 100) / 100 };
    }
    if (devMa15Pct < cfg.maDownsidePct) {
      return { status: "DROP", reason: "ma_downside_dip", pct_value: Math.round(devMa15Pct * 100) / 100 };
    }
  }

  return {
    status: "NORMAL",
    reason: null,
    pct_value: typeof change1dPct === "number" && Number.isFinite(change1dPct) ? Math.round(change1dPct * 100) / 100 : 0,
  };
}

async function fetchYahooChartDailySeries(symbol: string): Promise<{
  spot: number;
  byDate: Map<string, number>;
}> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=45d&interval=1d`;
  const resp = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; AurumAI/3.2)" },
    signal: AbortSignal.timeout(4500),
    cache: "no-store",
  });

  if (!resp.ok) {
    throw new Error(`Yahoo Chart HTTP ${resp.status} for ${symbol}`);
  }

  const json = await resp.json();
  const result = json?.chart?.result?.[0];
  const timestamps: number[] = result?.timestamp || [];
  const closes: Array<number | null> = result?.indicators?.quote?.[0]?.close || [];
  const metaPrice = Number(result?.meta?.regularMarketPrice);

  const byDate = new Map<string, number>();
  let lastValid = Number.isFinite(metaPrice) && metaPrice > 0 ? metaPrice : 0;

  for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
    const rawClose = closes[i];
    if (typeof rawClose === "number" && Number.isFinite(rawClose) && rawClose > 0) {
      const dateStr = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      byDate.set(dateStr, rawClose);
      lastValid = rawClose;
    }
  }

  if (byDate.size === 0 || lastValid <= 0) {
    throw new Error(`No valid daily close points returned for ${symbol}`);
  }

  const spot = Number.isFinite(metaPrice) && metaPrice > 0 ? metaPrice : lastValid;
  return { spot, byDate };
}

function windowAvg(series: number[], window: number): number | null {
  if (!series.length) return null;
  const sub = series.length >= window ? series.slice(-window) : series;
  const sum = sub.reduce((a, b) => a + b, 0);
  return Math.round((sum / sub.length) * 100) / 100;
}

function compute1dChangePct(curr: number, prev: number | null): number | null {
  if (prev === null || prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 10000) / 100;
}

/**
 * Fetches fresh daily bars + intraday regularMarketPrice for GC=F, SI=F, and INR=X.
 * Uses a 5-minute in-memory cache and safely skips network in unit-test contexts.
 */
export async function getLiveMarketSync(forceRefresh = false): Promise<LiveMarketSyncBundle | null> {
  if (isTestExecutionContext()) {
    return null;
  }

  const cacheAge = cachedBundle ? Date.now() - cachedBundle.timestamp : Infinity;
  if (cachedBundle && cacheAge < (forceRefresh ? FORCE_COOLDOWN_MS : CACHE_TTL_MS)) {
    return cachedBundle.data;
  }

  if (inflightSyncPromise) {
    return inflightSyncPromise;
  }

  inflightSyncPromise = (async () => {
    try {
    const [goldData, silverData, fxData] = await Promise.all([
      fetchYahooChartDailySeries("GC=F"),
      fetchYahooChartDailySeries("SI=F"),
      fetchYahooChartDailySeries("INR=X"),
    ]);

    const sortedDates = Array.from(goldData.byDate.keys()).sort();
    const duty = Number(process.env.DUTY_PCT || 0.15);
    const gst = Number(process.env.GST_PCT || 0.03);

    const dailyHistory: DailyBarPoint[] = [];
    let lastKnownSilver = silverData.spot;
    let lastKnownFx = fxData.spot;

    // Seed initial fallback closes from earliest valid keys
    const firstSilver = silverData.byDate.values().next().value;
    const firstFx = fxData.byDate.values().next().value;
    if (typeof firstSilver === "number") lastKnownSilver = firstSilver;
    if (typeof firstFx === "number") lastKnownFx = firstFx;

    for (const date of sortedDates) {
      const gUsd = goldData.byDate.get(date);
      if (gUsd === undefined) continue;

      const sUsd = silverData.byDate.get(date) ?? lastKnownSilver;
      const fx = fxData.byDate.get(date) ?? lastKnownFx;
      lastKnownSilver = sUsd;
      lastKnownFx = fx;

      const g24 = calculate_landed_inr(gUsd, fx, duty, gst, 10.0);
      const g22 = Math.round(g24 * (22.0 / 24.0) * 100) / 100;
      const g18 = Math.round(g24 * (18.0 / 24.0) * 100) / 100;
      const s10 = calculate_landed_inr(sUsd, fx, duty, gst, 10.0);
      const s1kg = Math.round(s10 * 100.0 * 100) / 100;

      const prevBar = dailyHistory.length > 0 ? dailyHistory[dailyHistory.length - 1] : null;
      dailyHistory.push({
        date,
        gold_usd: Math.round(gUsd * 100) / 100,
        silver_usd: Math.round(sUsd * 100) / 100,
        fx_rate: Math.round(fx * 10000) / 10000,
        gold_24k_inr: g24,
        gold_22k_inr: g22,
        gold_18k_inr: g18,
        silver_10g_inr: s10,
        silver_1kg_inr: s1kg,
        gold_1d_pct: prevBar ? compute1dChangePct(g24, prevBar.gold_24k_inr) : null,
        silver_1d_pct: prevBar ? compute1dChangePct(s1kg, prevBar.silver_1kg_inr) : null,
      });
    }

    if (dailyHistory.length === 0) return null;

    const nowIso = new Date().toISOString();
    const g24Series = dailyHistory.map((d) => d.gold_24k_inr);
    const g22Series = dailyHistory.map((d) => d.gold_22k_inr);
    const g18Series = dailyHistory.map((d) => d.gold_18k_inr);
    const s10Series = dailyHistory.map((d) => d.silver_10g_inr);

    const buildComputed = (
      metal: SyncMetalType,
      series: number[],
      spotUsd: number
    ): LiveMetalComputed => {
      const curr = series[series.length - 1];
      const prev = series.length >= 2 ? series[series.length - 2] : null;
      return {
        metal,
        price_inr: curr,
        prev_close_inr: prev,
        change_1d_pct: compute1dChangePct(curr, prev),
        ma7: windowAvg(series, 7),
        ma15: windowAvg(series, 15),
        ma30: windowAvg(series, 30),
        price_usd: Math.round(spotUsd * 10000) / 10000,
        fx_rate: Math.round(fxData.spot * 10000) / 10000,
        fetched_at: nowIso,
        source: "yahoo_live_sync",
      };
    };

    const bundle: LiveMarketSyncBundle = {
      fetched_at: nowIso,
      gold_spot_usd: Math.round(goldData.spot * 100) / 100,
      silver_spot_usd: Math.round(silverData.spot * 100) / 100,
      fx_rate: Math.round(fxData.spot * 10000) / 10000,
      metals: {
        gold_24k: buildComputed("gold_24k", g24Series, goldData.spot),
        gold_22k: buildComputed("gold_22k", g22Series, goldData.spot * (22.0 / 24.0)),
        gold_18k: buildComputed("gold_18k", g18Series, goldData.spot * (18.0 / 24.0)),
        silver: buildComputed("silver", s10Series, silverData.spot),
      },
      daily_history: dailyHistory,
    };

      cachedBundle = { timestamp: Date.now(), data: bundle };
      return bundle;
    } catch (err) {
      console.warn("Live Yahoo market sync skipped/unavailable:", err);
      return cachedBundle?.data ?? null;
    } finally {
      inflightSyncPromise = null;
    }
  })();

  return inflightSyncPromise;
}

/**
 * Self-healing Supabase persistence: writes live sync records only if authenticated with
 * Service Role key and safe schema columns. Gracefully skips unsupported enum rows.
 */
export async function persistLiveSyncToSupabase(
  supabase: SupabaseClient,
  bundle: LiveMarketSyncBundle
): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const duty = Number(process.env.DUTY_PCT || 0.15);
  const gst = Number(process.env.GST_PCT || 0.03);

  const rows = (Object.values(bundle.metals) as LiveMetalComputed[]).map((m) => ({
    metal: m.metal,
    price_inr: m.price_inr,
    price_usd: m.price_usd,
    fx_rate: m.fx_rate,
    duty_pct: duty,
    gst_pct: gst,
    ma7: m.ma7,
    ma15: m.ma15,
    ma30: m.ma30,
    trend_signal_value: null,
    trend_signal_validated: false, // RULE-017
    source: m.source,
    fetched_at: m.fetched_at,
  }));

  for (const row of rows) {
    try {
      await supabase.from("market_data").insert(row);
    } catch {
      // Ignore individual CHECK constraint errors (e.g., gold_18k on legacy Postgres)
    }
  }
}
