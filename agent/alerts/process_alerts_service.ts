/**
 * Aurum AI - Alerts Processing Service
 * Evaluates Target Hits, MA Downside Deviations, and Bidirectional Sudden Shocks
 * for all registered users with 48h cooldown suppression and injectable dependencies.
 */

import { getMarketSnapshot, type MarketSnapshot, type MetalType } from "@/agent/tools/market_tools";
import { classifyShockStatus, SHOCK_THRESHOLDS } from "@/agent/tools/live_market_sync";
import { sendTelegramTextMessage } from "@/agent/telegram/sender";
import { dispatchWebPushAlerts, type PushSubscriptionPayload } from "@/agent/alerts/push_service";
import { MANDATORY_DISCLAIMER_HINDI } from "@/agent/utils/disclaimer";
import { createClient } from "@supabase/supabase-js";

export interface ProcessAlertsDeps {
  supabaseClient?: any;
  snapshotProvider?: (metal: MetalType) => Promise<MarketSnapshot>;
  sendTelegram?: (chatId: number | string, text: string, forceDisclaimer?: boolean) => Promise<boolean>;
  sendPushNotification?: (
    subscription: PushSubscriptionPayload,
    payloadJson: string
  ) => Promise<{ ok: boolean; statusCode?: number }>;
}

export interface ProcessAlertsSummary {
  status: "ok" | "skipped";
  processedUsers?: number;
  firedAlerts?: number;
  pushProcessed?: number;
  pushFired?: number;
  pushPruned?: number;
  thresholds?: typeof SHOCK_THRESHOLDS;
  alerts?: Array<Record<string, unknown>>;
  note?: string;
}

export async function runProcessAlertsJob(deps: ProcessAlertsDeps = {}): Promise<ProcessAlertsSummary> {
  let supabase = deps.supabaseClient;
  if (!supabase) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey || supabaseUrl.includes("your-project")) {
      return {
        status: "skipped",
        note: "No live Supabase credentials configured",
      };
    }
    supabase = createClient(supabaseUrl, supabaseKey);
  }

  const getSnap = deps.snapshotProvider || getMarketSnapshot;
  const dispatchTelegram = deps.sendTelegram || sendTelegramTextMessage;

  // Query all registered users; degrade seamlessly if v3.3 preference columns are not yet migrated
  let users: any[] | null = null;
  const { data: fullUsers, error: fullUserErr } = await supabase
    .from("users")
    .select("chat_id, preferred_metal, target_price_inr, shock_alerts_enabled, custom_shock_pct");

  if (!fullUserErr) {
    users = fullUsers;
  } else {
    const { data: baseUsers, error: baseUserErr } = await supabase
      .from("users")
      .select("chat_id, preferred_metal, target_price_inr");
    if (!baseUserErr) {
      users = baseUsers;
    } else {
      users = [];
    }
  }

  const firedAlerts: Array<Record<string, unknown>> = [];
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const snapshotCache = new Map<MetalType, MarketSnapshot>();

  for (const user of users || []) {
    const metal = ((user.preferred_metal as MetalType) || "gold_24k");
    let snapshot = snapshotCache.get(metal);
    if (!snapshot) {
      snapshot = await getSnap(metal);
      snapshotCache.set(metal, snapshot);
    }

    const target = user.target_price_inr ? Number(user.target_price_inr) : null;

    // 1. Target Hit (current_price <= target)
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

        await dispatchTelegram(user.chat_id, alertMsg, true);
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

    // 2. MA Downside Deviation (price < MA15 by > 1.5%)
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

        await dispatchTelegram(user.chat_id, maAlertMsg, true);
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

    // 3. Bidirectional Sudden Market Shock Check (respects user mute & custom threshold preferences)
    const shocksEnabled = user.shock_alerts_enabled !== false;
    const customShockPct =
      user.custom_shock_pct !== undefined && user.custom_shock_pct !== null
        ? Number(user.custom_shock_pct)
        : null;
    const shock = shocksEnabled
      ? classifyShockStatus(metal, snapshot.change_1d_pct ?? null, devMa15, customShockPct)
      : { status: "NORMAL" as const, reason: null, pct_value: 0 };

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

        await dispatchTelegram(user.chat_id, shockMsg, true);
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

  const pushSummary = await dispatchWebPushAlerts({
    supabaseClient: supabase,
    snapshotProvider: async (metal) => {
      let cached = snapshotCache.get(metal);
      if (!cached) {
        cached = await getSnap(metal);
        snapshotCache.set(metal, cached);
      }
      return cached;
    },
    sendPushNotification: deps.sendPushNotification,
  });

  return {
    status: "ok",
    processedUsers: (users || []).length,
    firedAlerts: firedAlerts.length,
    pushProcessed: pushSummary.pushProcessed,
    pushFired: pushSummary.pushFired,
    pushPruned: pushSummary.pushPruned,
    thresholds: SHOCK_THRESHOLDS,
    alerts: firedAlerts,
  };
}
