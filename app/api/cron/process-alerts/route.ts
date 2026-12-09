/**
 * Aurum AI - Process Alerts Cron Route
 * Invoked by GitHub Actions hourly job. Secured via CRON_SECRET header (Spec §10, §13).
 */

import { NextRequest, NextResponse } from "next/server";
import { getMarketSnapshot, type MarketSnapshot, type MetalType } from "@/agent/tools/market_tools";
import { classifyShockStatus, SHOCK_THRESHOLDS } from "@/agent/tools/live_market_sync";
import { sendTelegramTextMessage } from "@/agent/telegram/sender";
import { MANDATORY_DISCLAIMER_HINDI } from "@/agent/utils/disclaimer";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

function safeCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function handleProcessAlerts(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") || req.headers.get("x-cron-secret");

  // Verify internal secret token with timing-safe comparison (CWE-208 mitigation)
  const providedSecret = authHeader?.replace("Bearer ", "");
  if (!safeCompare(providedSecret, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes("your-project")) {
    return NextResponse.json({
      status: "skipped",
      note: "No live Supabase credentials configured",
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch ALL registered users (even those without custom target prices get sudden fall/rise & MA alerts)
    const { data: users, error: userErr } = await supabase
      .from("users")
      .select("chat_id, preferred_metal, target_price_inr");

    if (userErr || !users || users.length === 0) {
      return NextResponse.json({ status: "ok", processedUsers: 0, firedAlerts: 0, alerts: [] });
    }

    const firedAlerts: Array<Record<string, unknown>> = [];
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    const snapshotCache = new Map<MetalType, MarketSnapshot>();

    for (const user of users) {
      const metal = ((user.preferred_metal as MetalType) || "gold_24k");
      let snapshot = snapshotCache.get(metal);
      if (!snapshot) {
        snapshot = await getMarketSnapshot(metal);
        snapshotCache.set(metal, snapshot);
      }

      const target = user.target_price_inr ? Number(user.target_price_inr) : null;

      // 1. Check Target Hit (current_price <= target) only when user configured a valid target
      if (target !== null && Number.isFinite(target) && target > 0 && snapshot.price_inr <= target) {
        const { data: existing } = await supabase
          .from("alert_history")
          .select("id")
          .eq("chat_id", user.chat_id)
          .eq("alert_type", "target_hit")
          .eq("metal", metal)
          .gte("triggered_at", fortyEightHoursAgo)
          .limit(1);

        if (!existing || existing.length === 0) {
          const alertMsg =
            `Namaste! Aapka set kiya hua alert hit ho gaya hai:\n\n` +
            `Aaj ${metal} ka bhav ₹${snapshot.price_inr.toLocaleString("en-IN")} par aa gaya hai ` +
            `(Aapka target: ₹${target.toLocaleString("en-IN")}).\n\n${MANDATORY_DISCLAIMER_HINDI}`;

          await sendTelegramTextMessage(user.chat_id, alertMsg, true);

          await supabase.from("alert_history").insert({
            chat_id: user.chat_id,
            alert_type: "target_hit",
            metal,
            price_at_alert: snapshot.price_inr,
            reference_price: target,
          });

          firedAlerts.push({ chat_id: user.chat_id, type: "target_hit", metal });
        }
      }

      const devMa15 =
        snapshot.ma15 && snapshot.ma15 > 0
          ? ((snapshot.price_inr - snapshot.ma15) / snapshot.ma15) * 100.0
          : null;

      // 2. Check MA Downside Deviation (price < MA15 by > 1.5%)
      if (devMa15 !== null && devMa15 < -1.5 && snapshot.ma15) {
        const { data: existingMa } = await supabase
          .from("alert_history")
          .select("id")
          .eq("chat_id", user.chat_id)
          .eq("alert_type", "ma_deviation")
          .eq("metal", metal)
          .gte("triggered_at", fortyEightHoursAgo)
          .limit(1);

        if (!existingMa || existingMa.length === 0) {
          const maAlertMsg =
            `Namaste! Aaj ${metal} ka rate (₹${snapshot.price_inr.toLocaleString("en-IN")}) ` +
            `pichle 15 din ke average (₹${snapshot.ma15.toLocaleString("en-IN")}) se ${Math.abs(devMa15).toFixed(1)}% niche aa gaya hai.\n\n` +
            `${MANDATORY_DISCLAIMER_HINDI}`;

          await sendTelegramTextMessage(user.chat_id, maAlertMsg, true);

          await supabase.from("alert_history").insert({
            chat_id: user.chat_id,
            alert_type: "ma_deviation",
            metal,
            price_at_alert: snapshot.price_inr,
            reference_price: snapshot.ma15,
          });

          firedAlerts.push({ chat_id: user.chat_id, type: "ma_deviation", metal });
        }
      }

      // 3. Bidirectional Sudden Market Shock Check (1D Rise / Fall >= threshold OR MA15 Upside Surge)
      const shock = classifyShockStatus(metal, snapshot.change_1d_pct ?? null, devMa15);
      if (shock.reason === "sudden_rise" || shock.reason === "sudden_drop" || shock.reason === "ma_upside_surge") {
        const { data: existingShock } = await supabase
          .from("alert_history")
          .select("id")
          .eq("chat_id", user.chat_id)
          .eq("alert_type", "trend_anomaly")
          .eq("metal", metal)
          .gte("triggered_at", fortyEightHoursAgo)
          .limit(1);

        if (!existingShock || existingShock.length === 0) {
          const refPrice =
            shock.reason === "ma_upside_surge"
              ? snapshot.ma15 || snapshot.price_inr
              : snapshot.prev_close_inr || snapshot.ma15 || snapshot.price_inr;

          const headline =
            shock.reason === "sudden_rise"
              ? `📈 Sudden Rise Alert: ${metal} aaj ek din mein +${Math.abs(shock.pct_value).toFixed(2)}% badh gaya hai`
              : shock.reason === "sudden_drop"
              ? `📉 Sudden Fall Alert: ${metal} aaj ek din mein -${Math.abs(shock.pct_value).toFixed(2)}% gir gaya hai`
              : `🚀 Market Surge Update: ${metal} apne 15-din ke average (₹${refPrice.toLocaleString("en-IN")}) se +${Math.abs(shock.pct_value).toFixed(1)}% upar hai`;

          const shockMsg =
            `Namaste! Market Volatility Update:\n${headline}.\n` +
            `Abhi ka landed bhav ₹${snapshot.price_inr.toLocaleString("en-IN")}/10g darj hua hai ` +
            `(Reference: ₹${refPrice.toLocaleString("en-IN")}).\n\n${MANDATORY_DISCLAIMER_HINDI}`;

          await sendTelegramTextMessage(user.chat_id, shockMsg, true);

          await supabase.from("alert_history").insert({
            chat_id: user.chat_id,
            alert_type: "trend_anomaly",
            metal,
            price_at_alert: snapshot.price_inr,
            reference_price: refPrice,
          });

          firedAlerts.push({
            chat_id: user.chat_id,
            type: "trend_anomaly",
            reason: shock.reason,
            change_pct: shock.pct_value,
            metal,
          });
        }
      }
    }

    return NextResponse.json({
      status: "ok",
      processedUsers: users.length,
      firedAlerts: firedAlerts.length,
      thresholds: SHOCK_THRESHOLDS,
      alerts: firedAlerts,
    });
  } catch (err) {
    console.error("Error processing alerts:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error during alert processing." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleProcessAlerts(req);
}

export async function GET(req: NextRequest) {
  return handleProcessAlerts(req);
}
