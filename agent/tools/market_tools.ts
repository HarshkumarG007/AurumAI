/**
 * Aurum AI - Market & User Tools Implementation
 * Complies with Aurum_AI_Specification.md §5, RULE-001, RULE-002, RULE-009, RULE-010, RULE-017.
 */

import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { calculate_landed_inr } from "@/ml_pipeline/fetch_wrapper";
import { getLiveMarketSync, persistLiveSyncToSupabase } from "./live_market_sync";

export type MetalType = "gold_24k" | "gold_22k" | "gold_18k" | "silver";

export interface MarketSnapshot {
  metal: MetalType;
  price_inr: number;
  prev_close_inr?: number | null;
  change_1d_pct?: number | null;
  ma7: number | null;
  ma15: number | null;
  ma30: number | null;
  trend_signal_validated: boolean;
  trend_signal_value?: number | null;
  source: string;
  fetched_at: string;
}

export interface AffordabilityResult {
  budget_inr: number;
  metal: MetalType;
  price_per_gram_inr: number;
  quantity_grams: number;
}

export interface UserTargetResult {
  target_price_inr: number | null;
  preferred_metal: MetalType;
}

// In-memory fallback user targets store (when database is offline or during testing)
const mockUserStore = new Map<number | string, { target_price_inr: number | null; preferred_metal: MetalType }>();

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (url && key && !url.includes("your-project")) {
    return createClient(url, key);
  }
  return null;
}

const STALE_AFTER_MS = 2 * 60 * 60 * 1000; // Self-heal if DB/cache exceeds 2 hours
let lastAutoPersistMs = 0;

function getCacheSnapshotData(metal: MetalType): MarketSnapshot | null {
  const cachePath = path.resolve(process.cwd(), "ml_pipeline", "cache.json");
  if (!fs.existsSync(cachePath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(cachePath, "utf-8"));
    const goldSpot = raw.gold_spot_usd;
    const silverSpot = raw.silver_spot_usd;
    const fxRate = raw.fx_rate;
    const duty = Number(process.env.DUTY_PCT || 0.15);
    const gst = Number(process.env.GST_PCT || 0.03);

    const scale = metal === "gold_22k" ? 22.0 / 24.0 : metal === "gold_18k" ? 18.0 / 24.0 : 1.0;
    const baseSpot = metal === "silver" ? silverSpot : goldSpot;
    const priceInr = Math.round(calculate_landed_inr(baseSpot, fxRate, duty, gst, 10.0) * scale * 100) / 100;

    const histUsd = metal === "silver" ? raw.silver_history_usd : raw.gold_history_usd;
    const fxHist = raw.fx_history || [fxRate];
    const inrSeries: number[] = [];
    if (histUsd && fxHist) {
      const len = Math.min(histUsd.length, fxHist.length);
      for (let i = 0; i < len; i++) {
        const p = calculate_landed_inr(histUsd[i], fxHist[i], duty, gst, 10.0);
        inrSeries.push(Math.round(p * scale * 100) / 100);
      }
    }

    const computeWindowAvg = (series: number[], w: number) => {
      if (!series.length) return null;
      const sub = series.length >= w ? series.slice(-w) : series;
      const sum = sub.reduce((a, b) => a + b, 0);
      return Math.round((sum / sub.length) * 100) / 100;
    };

    const prevClose = inrSeries.length >= 2 ? inrSeries[inrSeries.length - 2] : null;
    const currClose = inrSeries.length >= 1 ? inrSeries[inrSeries.length - 1] : priceInr;
    const change1dPct =
      prevClose && prevClose > 0 ? Math.round(((currClose - prevClose) / prevClose) * 10000) / 100 : null;

    return {
      metal,
      price_inr: priceInr,
      prev_close_inr: prevClose,
      change_1d_pct: change1dPct,
      ma7: computeWindowAvg(inrSeries, 7),
      ma15: computeWindowAvg(inrSeries, 15),
      ma30: computeWindowAvg(inrSeries, 30),
      trend_signal_validated: false, // Default FALSE (RULE-017)
      trend_signal_value: null,
      source: "cache_fallback",
      fetched_at: raw.fetched_at || new Date().toISOString(),
    };
  } catch (err) {
    console.error("Failed to parse cache.json:", err);
    return null;
  }
}

/**
 * Tool 1: get_market_snapshot(metal)
 * Returns current landed price, 1D change, MA7/MA15/MA30, and trend_signal_validated flag.
 * Self-heals via live Yahoo Chart sync whenever DB/cache records are older than 2 hours.
 */
export async function getMarketSnapshot(metal: MetalType): Promise<MarketSnapshot> {
  const supabase = getSupabaseClient();
  const cachedSnap = getCacheSnapshotData(metal);

  if (supabase) {
    try {
      const queryMetal = metal === "gold_18k" ? "gold_24k" : metal;
      const { data: exactRows, error } = await supabase
        .from("market_data")
        .select("*")
        .eq("metal", metal)
        .order("fetched_at", { ascending: false })
        .limit(40);

      let rows = !error && exactRows && exactRows.length > 0 ? exactRows : null;
      let derivedFrom24k = false;

      if (!rows && metal === "gold_18k") {
        const { data: g24Rows, error: g24Err } = await supabase
          .from("market_data")
          .select("*")
          .eq("metal", queryMetal)
          .order("fetched_at", { ascending: false })
          .limit(40);
        if (!g24Err && g24Rows && g24Rows.length > 0) {
          rows = g24Rows;
          derivedFrom24k = true;
        }
      }

      if (rows && rows.length > 0) {
        const latest = rows[0];
        const ageMs = Date.now() - new Date(latest.fetched_at).getTime();

        // Self-heal stale Supabase rows with live Yahoo Chart quotes
        if (ageMs > STALE_AFTER_MS) {
          const liveSync = await getLiveMarketSync();
          if (liveSync?.metals[metal]) {
            if (Date.now() - lastAutoPersistMs > STALE_AFTER_MS) {
              lastAutoPersistMs = Date.now();
              await persistLiveSyncToSupabase(supabase, liveSync);
            }
            return {
              ...liveSync.metals[metal],
              trend_signal_validated: false,
              trend_signal_value: null,
            };
          }
        }

        const scale = derivedFrom24k ? 18.0 / 24.0 : 1.0;
        const currPrice = Math.round(Number(latest.price_inr) * scale * 100) / 100;
        const latestDay = String(latest.fetched_at).slice(0, 10);
        const prevDayRow = rows.find((r) => String(r.fetched_at).slice(0, 10) !== latestDay);

        let prevClose = prevDayRow ? Math.round(Number(prevDayRow.price_inr) * scale * 100) / 100 : null;
        let change1dPct =
          prevClose && prevClose > 0 ? Math.round(((currPrice - prevClose) / prevClose) * 10000) / 100 : null;

        if (prevClose === null && cachedSnap?.prev_close_inr) {
          prevClose = cachedSnap.prev_close_inr;
          change1dPct = Math.round(((currPrice - prevClose) / prevClose) * 10000) / 100;
        }

        return {
          metal,
          price_inr: currPrice,
          prev_close_inr: prevClose,
          change_1d_pct: change1dPct,
          ma7: latest.ma7 ? Math.round(Number(latest.ma7) * scale * 100) / 100 : null,
          ma15: latest.ma15 ? Math.round(Number(latest.ma15) * scale * 100) / 100 : null,
          ma30: latest.ma30 ? Math.round(Number(latest.ma30) * scale * 100) / 100 : null,
          trend_signal_validated: Boolean(latest.trend_signal_validated),
          trend_signal_value: latest.trend_signal_value ? Number(latest.trend_signal_value) : null,
          source: derivedFrom24k ? `${latest.source || "supabase"}_derived_18k` : latest.source || "supabase",
          fetched_at: latest.fetched_at,
        };
      }
    } catch (e) {
      console.warn("Supabase query failed, falling back to live/cache:", e);
    }
  }

  // Fallback to local cache.json, auto-refreshing if cache is >2h stale
  if (cachedSnap) {
    const cacheAgeMs = Date.now() - new Date(cachedSnap.fetched_at).getTime();
    if (cacheAgeMs > STALE_AFTER_MS) {
      const liveSync = await getLiveMarketSync();
      if (liveSync?.metals[metal]) {
        return {
          ...liveSync.metals[metal],
          trend_signal_validated: false,
          trend_signal_value: null,
        };
      }
    }
    return cachedSnap;
  }

  // Try live Yahoo sync before ultimate static baseline
  const liveSync = await getLiveMarketSync();
  if (liveSync?.metals[metal]) {
    return {
      ...liveSync.metals[metal],
      trend_signal_validated: false,
      trend_signal_value: null,
    };
  }

  // Baseline fallback if neither DB, live upstream, nor cache exists (synced Dec 9, 2026)
  const fallbackTable: Record<MetalType, { price: number; prev: number; ma7: number; ma15: number; ma30: number }> = {
    gold_24k: { price: 133589.53, prev: 133555.28, ma7: 131748.93, ma15: 129586.07, ma30: 136111.92 },
    gold_22k: { price: 122457.07, prev: 122425.67, ma7: 120769.85, ma15: 118787.23, ma30: 124769.26 },
    gold_18k: { price: 100192.15, prev: 100166.46, ma7: 98811.7, ma15: 97189.55, ma30: 102083.94 },
    silver: { price: 1593.18, prev: 1580.42, ma7: 1573.97, ma15: 1534.02, ma30: 1673.44 },
  };
  const fb = fallbackTable[metal];
  return {
    metal,
    price_inr: fb.price,
    prev_close_inr: fb.prev,
    change_1d_pct: Math.round(((fb.price - fb.prev) / fb.prev) * 10000) / 100,
    ma7: fb.ma7,
    ma15: fb.ma15,
    ma30: fb.ma30,
    trend_signal_validated: false,
    trend_signal_value: null,
    source: "default_fallback",
    fetched_at: new Date().toISOString(),
  };
}

/**
 * Tool 2: calculate_affordability(budget_inr, metal)
 * Pure arithmetic, no LLM involvement (RULE-001).
 * Calculates how many grams of metal can be purchased for the given budget.
 */
export async function calculateAffordability(
  budgetInr: number,
  metal: MetalType
): Promise<AffordabilityResult> {
  const snapshot = await getMarketSnapshot(metal);
  // price_inr is for 10 grams, so price per gram = price_inr / 10
  const pricePerGram = snapshot.price_inr / 10.0;
  const quantityGrams = Math.round((budgetInr / pricePerGram) * 1000) / 1000;

  return {
    budget_inr: budgetInr,
    metal,
    price_per_gram_inr: Math.round(pricePerGram * 100) / 100,
    quantity_grams: quantityGrams,
  };
}

/**
 * Tool 3: check_user_target(chat_id)
 * RULE-009: chat_id is always injected from the authenticated webhook context,
 * NEVER supplied by the LLM.
 */
export async function checkUserTarget(
  authenticatedChatId: number | string
): Promise<UserTargetResult> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from("users")
        .select("target_price_inr, preferred_metal")
        .eq("chat_id", authenticatedChatId)
        .single();

      if (data) {
        return {
          target_price_inr: data.target_price_inr ? Number(data.target_price_inr) : null,
          preferred_metal: (data.preferred_metal as MetalType) || "gold_24k",
        };
      }
    } catch (e) {
      console.warn("Failed to check user target in Supabase:", e);
    }
  }

  // Fallback to in-memory store
  const stored = mockUserStore.get(authenticatedChatId);
  return {
    target_price_inr: stored ? stored.target_price_inr : null,
    preferred_metal: stored ? stored.preferred_metal : "gold_24k",
  };
}

/**
 * Tool 4: update_user_target(chat_id, new_target_inr, preferred_metal?)
 * RULE-009: chat_id is always injected from the authenticated webhook context.
 */
export async function updateUserTarget(
  authenticatedChatId: number | string,
  newTargetInr: number,
  preferredMetal?: MetalType
): Promise<{ success: boolean; target_price_inr: number; preferred_metal: MetalType }> {
  const metal = preferredMetal || "gold_24k";
  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      const { error } = await supabase.from("users").upsert({
        chat_id: authenticatedChatId,
        target_price_inr: newTargetInr,
        preferred_metal: metal,
      });

      if (!error) {
        return { success: true, target_price_inr: newTargetInr, preferred_metal: metal };
      }
    } catch (e) {
      console.warn("Failed to update user target in Supabase:", e);
    }
  }

  // Fallback to in-memory store
  mockUserStore.set(authenticatedChatId, { target_price_inr: newTargetInr, preferred_metal: metal });
  return { success: true, target_price_inr: newTargetInr, preferred_metal: metal };
}
