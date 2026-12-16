import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getMarketSnapshot } from "@/agent/tools/market_tools";

export const dynamic = "force-dynamic";

export async function GET() {
  const checkedAt = new Date().toISOString();

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  const supabaseConfigured = Boolean(supabaseUrl && supabaseKey && !supabaseUrl.includes("your-project"));

  let supabaseReachable = false;
  let gold18kReady = false;
  let alertPrefsReady = false;
  let pushAlertsReady = false;
  let latestDbFetchedAt: string | null = null;

  if (supabaseConfigured && supabaseUrl && supabaseKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);

      const [{ data: latestRow, error: latestErr }, { data: g18Row, error: g18Err }, { error: prefErr }, { error: pushErr }] =
        await Promise.all([
          supabase
            .from("market_data")
            .select("fetched_at")
            .order("fetched_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase.from("market_data").select("id").eq("metal", "gold_18k").limit(1),
          supabase.from("users").select("shock_alerts_enabled, custom_shock_pct").limit(1),
          supabase.from("push_subscriptions").select("endpoint_hash").limit(1),
        ]);

      if (!latestErr) {
        supabaseReachable = true;
        latestDbFetchedAt = latestRow?.fetched_at || null;
      }
      if (!g18Err && Array.isArray(g18Row) && g18Row.length > 0) {
        gold18kReady = true;
      }
      if (!prefErr) {
        alertPrefsReady = true;
      }
      if (!pushErr) {
        pushAlertsReady = true;
      }
    } catch {
      supabaseReachable = false;
    }
  }

  const goldSnap = await getMarketSnapshot("gold_24k");
  const snapAgeMin = goldSnap?.fetched_at
    ? Math.max(0, Math.round((Date.now() - new Date(goldSnap.fetched_at).getTime()) / 60000))
    : null;

  let yearlyEndDate: string | null = null;
  let yearlySessions: number | null = null;
  try {
    const cyclesPath = path.resolve(process.cwd(), "ml_pipeline", "data", "yearly_2026_cycles.json");
    if (fs.existsSync(cyclesPath)) {
      const raw = JSON.parse(fs.readFileSync(cyclesPath, "utf-8"));
      yearlyEndDate = raw?.metadata?.end_date ?? null;
      yearlySessions = Number(raw?.metadata?.trading_days ?? 0) || null;
    }
  } catch {
    yearlyEndDate = null;
  }

  const isHealthy = (!supabaseConfigured || supabaseReachable) && (snapAgeMin === null || snapAgeMin <= 360);

  return NextResponse.json(
    {
      ok: true,
      status: isHealthy ? "healthy" : "degraded",
      version: "3.7.0",
      checked_at: checkedAt,
      supabase: {
        configured: supabaseConfigured,
        reachable: supabaseReachable,
        latest_market_fetched_at: latestDbFetchedAt,
        migrations: {
          gold_18k_rows_detected: gold18kReady,
          alert_preferences_ready: alertPrefsReady,
          push_alerts_ready: pushAlertsReady,
        },
      },
      market_feed: {
        active_source: goldSnap.source,
        latest_fetched_at: goldSnap.fetched_at,
        age_minutes: snapAgeMin,
        trend_signal_validated: false,
      },
      datasets: {
        yearly_2026_end_date: yearlyEndDate,
        yearly_2026_sessions: yearlySessions,
      },
    },
    { status: 200 }
  );
}
