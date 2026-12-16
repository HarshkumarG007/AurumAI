/**
 * Aurum AI - Market & User Tools Implementation
 * Complies with Aurum_AI_Specification.md §5, RULE-001, RULE-002, RULE-009, RULE-010, RULE-017.
 */

import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { calculate_landed_inr } from "@/ml_pipeline/fetch_wrapper";
import { classifyShockStatus, getLiveMarketSync, persistLiveSyncToSupabase } from "./live_market_sync";

export type MetalType = "gold_24k" | "gold_22k" | "gold_18k" | "silver";

export interface MarketSnapshot {
  metal: MetalType;
  price_inr: number;
  ex_gst_price_inr?: number;
  est_city_ex_gst_inr?: number;
  prev_close_inr?: number | null;
  change_1d_pct?: number | null;
  ma7: number | null;
  ma15: number | null;
  ma30: number | null;
  price_usd?: number | null;
  fx_rate?: number | null;
  trend_signal_validated: boolean;
  trend_signal_value?: number | null;
  source: string;
  fetched_at: string;
}

export interface AffordabilityResult {
  budget_inr: number;
  metal: MetalType;
  price_per_gram_inr: number;
  making_charge_pct: number;
  effective_price_per_gram_inr: number;
  quantity_grams: number;
  metal_outlay_inr: number;
  making_charges_inr: number;
  gst_total_inr: number;
}

export interface UserTargetResult {
  target_price_inr: number | null;
  preferred_metal: MetalType;
  shock_alerts_enabled?: boolean;
  custom_shock_pct?: number | null;
}

export interface VolatilityAndExtremesResult {
  metal: MetalType;
  current_price_inr: number;
  change_1d_pct: number | null;
  shock_status: "SURGE" | "DROP" | "NORMAL";
  shock_reason: string | null;
  year_start_date: string;
  year_end_date: string;
  trading_days_2026: number;
  peak_close_inr: number;
  peak_close_date: string;
  peak_intraday_inr: number;
  trough_close_inr: number;
  trough_close_date: string;
  trough_intraday_inr: number;
  drawdown_from_peak_pct: number;
  recovery_from_trough_pct: number;
  ytd_pct: number;
  regime_label: string;
  recent_shocks: Array<{
    date: string;
    asset: string;
    direction: string;
    gold_1d_pct: number;
    silver_1d_pct: number;
  }>;
  trend_signal_validated: false;
}

// In-memory fallback user preferences & targets store (offline / pre-migration DB)
const mockUserStore = new Map<
  number | string,
  {
    target_price_inr: number | null;
    preferred_metal: MetalType;
    shock_alerts_enabled: boolean;
    custom_shock_pct: number | null;
  }
>();

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (url && key && !url.includes("your-project")) {
    return createClient(url, key);
  }
  return null;
}

export const STALE_AFTER_MS = 15 * 60 * 1000; // Self-heal if DB/cache exceeds 15 minutes
const AUTO_PERSIST_MIN_MS = 60 * 1000;
let lastAutoPersistMs = 0;

/**
 * Deterministic ex-GST Wholesale Parity (Duty 15% only, excluding 3% GST)
 * and Est. Domestic City Dealer Reference (~+1.5% assayer/city spread above MCX).
 */
export function computeExGstBreakdown(
  landedPriceInr: number,
  dutyPct = 0.15,
  gstPct = 0.03,
  cityDealerSpreadPct = 0.015
): { ex_gst_price_inr: number; est_city_ex_gst_inr: number } {
  const safeLanded = Number.isFinite(landedPriceInr) && landedPriceInr > 0 ? landedPriceInr : 0;
  const exGst = Math.round((safeLanded / (1 + dutyPct + gstPct)) * (1 + dutyPct) * 100) / 100;
  const estCityExGst = Math.round(exGst * (1 + cityDealerSpreadPct) * 100) / 100;
  return { ex_gst_price_inr: exGst, est_city_ex_gst_inr: estCityExGst };
}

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

    const parityRefs = computeExGstBreakdown(priceInr, duty, gst);

    return {
      metal,
      price_inr: priceInr,
      ex_gst_price_inr: parityRefs.ex_gst_price_inr,
      est_city_ex_gst_inr: parityRefs.est_city_ex_gst_inr,
      prev_close_inr: prevClose,
      change_1d_pct: change1dPct,
      ma7: computeWindowAvg(inrSeries, 7),
      ma15: computeWindowAvg(inrSeries, 15),
      ma30: computeWindowAvg(inrSeries, 30),
      price_usd: Math.round(baseSpot * scale * 100) / 100,
      fx_rate: Math.round(fxRate * 10000) / 10000,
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
 * Tool 1: get_market_snapshot(metal, forceLive)
 * Returns current landed price, ex-GST parity, 1D change, MA7/MA15/MA30, and trend_signal_validated flag.
 * Self-heals via live Yahoo Chart sync whenever DB/cache records exceed 15 minutes (or on manual forceLive).
 */
export async function getMarketSnapshot(metal: MetalType, forceLive = false): Promise<MarketSnapshot> {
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

        // Self-heal stale Supabase rows (>15m) or honor manual forceLive refresh with live Yahoo Chart quotes
        if (forceLive || ageMs > STALE_AFTER_MS) {
          const liveSync = await getLiveMarketSync(forceLive);
          if (liveSync?.metals[metal]) {
            const persistWindow = forceLive ? AUTO_PERSIST_MIN_MS : STALE_AFTER_MS;
            if (Date.now() - lastAutoPersistMs > persistWindow) {
              lastAutoPersistMs = Date.now();
              await persistLiveSyncToSupabase(supabase, liveSync);
            }
            const m = liveSync.metals[metal];
            return {
              ...m,
              ...computeExGstBreakdown(m.price_inr),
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
          ...computeExGstBreakdown(currPrice, Number(latest.duty_pct || 0.15), Number(latest.gst_pct || 0.03)),
          prev_close_inr: prevClose,
          change_1d_pct: change1dPct,
          ma7: latest.ma7 ? Math.round(Number(latest.ma7) * scale * 100) / 100 : null,
          ma15: latest.ma15 ? Math.round(Number(latest.ma15) * scale * 100) / 100 : null,
          ma30: latest.ma30 ? Math.round(Number(latest.ma30) * scale * 100) / 100 : null,
          price_usd: latest.price_usd ? Math.round(Number(latest.price_usd) * scale * 100) / 100 : null,
          fx_rate: latest.fx_rate ? Number(latest.fx_rate) : null,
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

  // Fallback to local cache.json, auto-refreshing if cache is >15m stale or manual forceLive
  if (cachedSnap) {
    const cacheAgeMs = Date.now() - new Date(cachedSnap.fetched_at).getTime();
    if (forceLive || cacheAgeMs > STALE_AFTER_MS) {
      const liveSync = await getLiveMarketSync(forceLive);
      if (liveSync?.metals[metal]) {
        const m = liveSync.metals[metal];
        return {
          ...m,
          ...computeExGstBreakdown(m.price_inr),
          trend_signal_validated: false,
          trend_signal_value: null,
        };
      }
    }
    return cachedSnap;
  }

  // Try live Yahoo sync before ultimate static baseline
  const liveSync = await getLiveMarketSync(forceLive);
  if (liveSync?.metals[metal]) {
    const m = liveSync.metals[metal];
    return {
      ...m,
      ...computeExGstBreakdown(m.price_inr),
      trend_signal_validated: false,
      trend_signal_value: null,
    };
  }

  // Baseline fallback if neither DB, live upstream, nor cache exists (synced Dec 10, 2026)
  const fallbackTable: Record<MetalType, { price: number; prev: number; ma7: number; ma15: number; ma30: number }> = {
    gold_24k: { price: 131472.38, prev: 133475.83, ma7: 132373.35, ma15: 129497.77, ma30: 135612.35 },
    gold_22k: { price: 120516.35, prev: 122352.84, ma7: 121342.24, ma15: 118706.29, ma30: 124311.32 },
    gold_18k: { price: 98604.29, prev: 100106.87, ma7: 99280.01, ma15: 97123.33, ma30: 101709.26 },
    silver: { price: 1559.35, prev: 1596.28, ma7: 1583.15, ma15: 1531.81, ma30: 1661.16 },
  };
  const fb = fallbackTable[metal];
  return {
    metal,
    price_inr: fb.price,
    ...computeExGstBreakdown(fb.price),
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
 * Tool 2: calculate_affordability(budget_inr, metal, making_charge_pct?)
 * Pure arithmetic, no LLM involvement (RULE-001).
 * Calculates how many grams of metal can be purchased for the given budget,
 * optionally factoring jewelry making charges (%) + composite 3% GST.
 */
export async function calculateAffordability(
  budgetInr: number,
  metal: MetalType,
  makingChargePct: number = 0
): Promise<AffordabilityResult> {
  const snapshot = await getMarketSnapshot(metal);
  const clampedMakingPct = Number.isFinite(makingChargePct)
    ? Math.min(35, Math.max(0, Math.round(makingChargePct * 100) / 100))
    : 0;
  // price_inr is for 10 grams, so landed bullion price per gram = price_inr / 10
  const pricePerGram = snapshot.price_inr / 10.0;
  const makingMultiplier = 1 + clampedMakingPct / 100.0;
  const effectivePerGram = pricePerGram * makingMultiplier;
  const quantityGrams =
    budgetInr > 0 && effectivePerGram > 0 ? Math.round((budgetInr / effectivePerGram) * 1000) / 1000 : 0;

  const metalOutlay = Math.round((budgetInr / makingMultiplier) * 100) / 100;
  const makingGross = Math.round((budgetInr - metalOutlay) * 100) / 100;
  const makingPreGst = Math.round((makingGross / 1.03) * 100) / 100;
  const goldPreGst = metalOutlay / 1.18;
  const gstTotal = Math.round((goldPreGst * 0.03 + (makingGross - makingPreGst)) * 100) / 100;

  return {
    budget_inr: budgetInr,
    metal,
    price_per_gram_inr: Math.round(pricePerGram * 100) / 100,
    making_charge_pct: clampedMakingPct,
    effective_price_per_gram_inr: Math.round(effectivePerGram * 100) / 100,
    quantity_grams: quantityGrams,
    metal_outlay_inr: metalOutlay,
    making_charges_inr: makingPreGst,
    gst_total_inr: gstTotal,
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
      const { data: fullData, error: fullErr } = await supabase
        .from("users")
        .select("target_price_inr, preferred_metal, shock_alerts_enabled, custom_shock_pct")
        .eq("chat_id", authenticatedChatId)
        .single();

      if (!fullErr && fullData) {
        return {
          target_price_inr: fullData.target_price_inr ? Number(fullData.target_price_inr) : null,
          preferred_metal: (fullData.preferred_metal as MetalType) || "gold_24k",
          shock_alerts_enabled: fullData.shock_alerts_enabled !== false,
          custom_shock_pct:
            fullData.custom_shock_pct !== null && fullData.custom_shock_pct !== undefined
              ? Number(fullData.custom_shock_pct)
              : null,
        };
      }

      const { data } = await supabase
        .from("users")
        .select("target_price_inr, preferred_metal")
        .eq("chat_id", authenticatedChatId)
        .single();

      if (data) {
        const mem = mockUserStore.get(authenticatedChatId);
        return {
          target_price_inr: data.target_price_inr ? Number(data.target_price_inr) : null,
          preferred_metal: (data.preferred_metal as MetalType) || "gold_24k",
          shock_alerts_enabled: mem ? mem.shock_alerts_enabled : true,
          custom_shock_pct: mem ? mem.custom_shock_pct : null,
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
    shock_alerts_enabled: stored ? stored.shock_alerts_enabled : true,
    custom_shock_pct: stored ? stored.custom_shock_pct : null,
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
  const existing = mockUserStore.get(authenticatedChatId);
  mockUserStore.set(authenticatedChatId, {
    target_price_inr: newTargetInr,
    preferred_metal: metal,
    shock_alerts_enabled: existing ? existing.shock_alerts_enabled : true,
    custom_shock_pct: existing ? existing.custom_shock_pct : null,
  });
  return { success: true, target_price_inr: newTargetInr, preferred_metal: metal };
}

/**
 * Tool 5: get_market_volatility_and_extremes(metal?)
 * Returns factual 2026 highs/lows, drawdowns, live 1D shock classification, and recent volatility events.
 */
export async function getMarketVolatilityAndExtremes(
  metal: MetalType = "gold_24k"
): Promise<VolatilityAndExtremesResult> {
  const snap = await getMarketSnapshot(metal);
  const devMa15 =
    snap.ma15 && snap.ma15 > 0 ? Math.round(((snap.price_inr - snap.ma15) / snap.ma15) * 10000) / 100 : null;
  const shock = classifyShockStatus(metal, snap.change_1d_pct ?? null, devMa15);

  const cyclesPath = path.resolve(process.cwd(), "ml_pipeline", "data", "yearly_2026_cycles.json");
  let cycles: any = null;
  if (fs.existsSync(cyclesPath)) {
    try {
      cycles = JSON.parse(fs.readFileSync(cyclesPath, "utf-8"));
    } catch {
      cycles = null;
    }
  }

  const scale = metal === "gold_22k" ? 22.0 / 24.0 : metal === "gold_18k" ? 18.0 / 24.0 : 1.0;
  const isSilver = metal === "silver";
  const gExt = cycles?.extremes?.gold_24k;
  const sExt = cycles?.extremes?.silver_1kg;

  const peakCloseInr = isSilver
    ? Number(sExt?.peak_close?.price_inr ?? 399483.0)
    : Math.round(Number(gExt?.peak_close?.price_inr ?? 185709.64) * scale * 100) / 100;
  const peakIntradayInr = isSilver
    ? Number(sExt?.peak_intraday?.price_inr ?? 423559.0)
    : Math.round(Number(gExt?.peak_intraday?.price_inr ?? 195060.78) * scale * 100) / 100;
  const troughCloseInr = isSilver
    ? Number(sExt?.trough_close?.price_inr ?? 140154.0)
    : Math.round(Number(gExt?.trough_close?.price_inr ?? 123728.22) * scale * 100) / 100;
  const troughIntradayInr = isSilver
    ? Number(sExt?.trough_intraday?.price_inr ?? 141019.0)
    : Math.round(Number(gExt?.trough_intraday?.price_inr ?? 120597.38) * scale * 100) / 100;

  return {
    metal,
    current_price_inr: isSilver ? Math.round(snap.price_inr * 100 * 100) / 100 : snap.price_inr,
    change_1d_pct: snap.change_1d_pct ?? null,
    shock_status: shock.status,
    shock_reason: shock.reason,
    year_start_date: cycles?.metadata?.start_date ?? "2026-01-02",
    year_end_date: cycles?.metadata?.end_date ?? snap.fetched_at.slice(0, 10),
    trading_days_2026: Number(cycles?.metadata?.trading_days ?? 244),
    peak_close_inr: peakCloseInr,
    peak_close_date: isSilver ? sExt?.peak_close?.date ?? "2026-01-26" : gExt?.peak_close?.date ?? "2026-01-29",
    peak_intraday_inr: peakIntradayInr,
    trough_close_inr: troughCloseInr,
    trough_close_date: isSilver ? sExt?.trough_close?.date ?? "2026-11-26" : gExt?.trough_close?.date ?? "2026-11-26",
    trough_intraday_inr: troughIntradayInr,
    drawdown_from_peak_pct: Number(
      isSilver ? sExt?.drawdown_from_peak_close_pct ?? -60.12 : gExt?.drawdown_from_peak_close_pct ?? -28.05
    ),
    recovery_from_trough_pct: Number(
      isSilver ? sExt?.recovery_from_trough_close_pct ?? 13.68 : gExt?.recovery_from_trough_close_pct ?? 7.99
    ),
    ytd_pct: Number(isSilver ? cycles?.metadata?.ytd_silver_pct ?? -33.3 : cycles?.metadata?.ytd_gold_pct ?? -9.62),
    regime_label: cycles?.market_regime?.regime_label ?? "Active Two-Way Range",
    recent_shocks: (cycles?.sudden_shocks_2026 || []).slice(0, 5).map((s: any) => ({
      date: s.date,
      asset: s.asset,
      direction: s.direction,
      gold_1d_pct: s.gold_1d_pct,
      silver_1d_pct: s.silver_1d_pct,
    })),
    trend_signal_validated: false,
  };
}

/**
 * Tool 6: update_shock_preferences(chat_id, shock_alerts_enabled, custom_shock_pct?)
 * RULE-009: chat_id is strictly resolved server-side.
 */
export async function updateShockPreferences(
  authenticatedChatId: number | string,
  shockAlertsEnabled: boolean,
  customShockPct?: number | null
): Promise<{
  success: boolean;
  shock_alerts_enabled: boolean;
  custom_shock_pct: number | null;
  persisted_in_db: boolean;
}> {
  const clampedPct =
    typeof customShockPct === "number" && Number.isFinite(customShockPct)
      ? Math.min(15.0, Math.max(0.5, Math.round(customShockPct * 100) / 100))
      : null;

  const existingMem = mockUserStore.get(authenticatedChatId);
  mockUserStore.set(authenticatedChatId, {
    target_price_inr: existingMem ? existingMem.target_price_inr : null,
    preferred_metal: existingMem ? existingMem.preferred_metal : "gold_24k",
    shock_alerts_enabled: shockAlertsEnabled,
    custom_shock_pct: clampedPct,
  });

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const payload: Record<string, any> = {
        chat_id: authenticatedChatId,
        shock_alerts_enabled: shockAlertsEnabled,
      };
      if (customShockPct !== undefined) {
        payload.custom_shock_pct = clampedPct;
      }
      const { error } = await supabase.from("users").upsert(payload, { onConflict: "chat_id" });
      if (!error) {
        return {
          success: true,
          shock_alerts_enabled: shockAlertsEnabled,
          custom_shock_pct: clampedPct,
          persisted_in_db: true,
        };
      }
    } catch {
      // Gracefully fall back if v3.3 migration columns are pending on remote Postgres
    }
  }

  return {
    success: true,
    shock_alerts_enabled: shockAlertsEnabled,
    custom_shock_pct: clampedPct,
    persisted_in_db: false,
  };
}
