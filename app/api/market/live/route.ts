import { NextRequest, NextResponse } from "next/server";
import { computeExGstBreakdown, getMarketSnapshot, STALE_AFTER_MS, type MarketSnapshot, type MetalType } from "@/agent/tools/market_tools";
import { classifyShockStatus, SHOCK_THRESHOLDS } from "@/agent/tools/live_market_sync";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const forceLive =
      req?.nextUrl?.searchParams?.get("force") === "1" ||
      req?.headers?.get("x-aurum-force-sync") === "1";

    const [gold24, gold22, gold18, silver] = await Promise.all([
      getMarketSnapshot("gold_24k", forceLive),
      getMarketSnapshot("gold_22k", forceLive),
      getMarketSnapshot("gold_18k", forceLive),
      getMarketSnapshot("silver", forceLive),
    ]);

    const computeDeviation = (price: number, ma: number | null) => {
      if (!ma || ma <= 0) return 0;
      return Math.round(((price - ma) / ma) * 10000) / 100;
    };

    const buildMetalEntry = (
      snap: MarketSnapshot,
      name: string,
      unit: string,
      includePerKg = false
    ) => {
      const devMa7 = computeDeviation(snap.price_inr, snap.ma7);
      const devMa15 = computeDeviation(snap.price_inr, snap.ma15);
      const devMa30 = computeDeviation(snap.price_inr, snap.ma30);
      const change1d = snap.change_1d_pct ?? null;
      const shock = classifyShockStatus(snap.metal as MetalType, change1d, devMa15);

      const exGst = snap.ex_gst_price_inr ?? computeExGstBreakdown(snap.price_inr).ex_gst_price_inr;
      const estCity = snap.est_city_ex_gst_inr ?? computeExGstBreakdown(snap.price_inr).est_city_ex_gst_inr;

      return {
        name,
        unit,
        price_inr: snap.price_inr,
        ex_gst_price_inr: exGst,
        ex_gst_per_gram: Math.round((exGst / 10) * 100) / 100,
        est_city_ex_gst_inr: estCity,
        est_city_per_gram: Math.round((estCity / 10) * 100) / 100,
        prev_close_inr: snap.prev_close_inr ?? null,
        change_1d_pct: change1d,
        price_per_gram: Math.round((snap.price_inr / 10) * 100) / 100,
        ...(includePerKg ? { price_per_kg: Math.round(snap.price_inr * 100 * 100) / 100 } : {}),
        ma7: snap.ma7,
        ma15: snap.ma15,
        ma30: snap.ma30,
        dev_ma7: devMa7,
        dev_ma15: devMa15,
        dev_ma30: devMa30,
        price_usd: snap.price_usd ?? null,
        fx_rate: snap.fx_rate ?? null,
        shock_status: shock.status,
        shock_reason: shock.reason,
        trend_validated: snap.trend_signal_validated,
        source: snap.source,
        fetched_at: snap.fetched_at,
      };
    };

    const metalsPayload = {
      gold_24k: buildMetalEntry(gold24, "24K Fine Gold (99.9% Pure)", "10 Grams"),
      gold_22k: buildMetalEntry(gold22, "22K Standard Gold (Jewelry 91.6%)", "10 Grams"),
      gold_18k: buildMetalEntry(gold18, "18K Jewelry Gold (75.0% Pure / 750)", "10 Grams"),
      silver: buildMetalEntry(silver, "999 Fine Silver (99.9% Pure)", "10 Grams (Scalable to 1 KG)", true),
    };

    const activeShocks = (Object.entries(metalsPayload) as Array<[MetalType, (typeof metalsPayload)["gold_24k"]]>)
      .filter(([, m]) => m.shock_status !== "NORMAL")
      .map(([metalKey, m]) => ({
        metal: metalKey,
        direction: m.shock_status === "SURGE" ? "rise" : "drop",
        change_1d_pct: m.change_1d_pct,
        dev_ma15: m.dev_ma15,
        reason: m.shock_reason,
      }));

    const hasSurge = activeShocks.some((s) => s.direction === "rise");
    const hasDrop = activeShocks.some((s) => s.direction === "drop");
    const statusLabel =
      hasSurge && hasDrop
        ? "Two-Way Shock Divergence"
        : hasSurge
        ? "Sudden Surge Detected"
        : hasDrop
        ? "Sudden Drop Detected"
        : "Autonomous Steady Tracking";

    const payload = {
      timestamp: new Date().toISOString(),
      metals: metalsPayload,
      market_pulse: {
        status_label: statusLabel,
        active_shocks: activeShocks,
        last_synced_at: gold24.fetched_at,
        auto_refresh_seconds: 300,
        stale_self_heal_minutes: Math.round(STALE_AFTER_MS / 60000),
        force_synced: forceLive,
        thresholds: {
          gold_1d_pct: SHOCK_THRESHOLDS.gold.dayPct,
          silver_1d_pct: SHOCK_THRESHOLDS.silver.dayPct,
        },
      },
      spot_reference: {
        gold_usd_oz: gold24.price_usd ?? null,
        silver_usd_oz: silver.price_usd ?? null,
        fx_rate_inr: gold24.fx_rate ?? silver.fx_rate ?? null,
        ex_gst_duty_multiplier: 1.15,
        est_city_spread_pct: 1.5,
      },
      taxes: {
        import_duty_pct: 15.0,
        gst_pct: 3.0,
        combined_multiplier: 1.18,
      },
      system_health: {
        database: "Connected (Supabase PostgreSQL)",
        bot_username: "@Aurum_AI_Family_Bot",
        cron_cadence: "Hourly Quotes + Twice-Daily Repo Rebuild",
      },
    };

    return NextResponse.json({ ok: true, data: payload });
  } catch (error: any) {
    console.error("Failed to fetch live market data:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch market data" },
      { status: 500 }
    );
  }
}
