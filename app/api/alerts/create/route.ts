import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkEndpointRateLimit } from "@/agent/utils/rate_limit";
import { verifyAndConsumeWebLinkOtp } from "@/agent/utils/web_link_otp";
import { getMarketSnapshot } from "@/agent/tools/market_tools";
import crypto from "crypto";

export const dynamic = "force-dynamic";

interface AlertRequestBody {
  chat_id?: number | string;
  preferred_metal: "gold_24k" | "gold_22k" | "gold_18k" | "silver";
  target_price_inr: number;
  shock_alerts_enabled?: boolean;
  custom_shock_pct?: number | null;
  otp_code?: string;
}

// Sandbox IDs allowed for public interactive web demonstration
const PERMITTED_DEMO_CHAT_IDS = new Set([87654321, 999999999, 12345678]);

export async function POST(req: NextRequest) {
  try {
    // 1. IP-based rate limiting to prevent Denial of Wallet and DoS
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous_client";

    const rateLimit = checkEndpointRateLimit(clientIp, 10, 60); // Max 10 requests per minute
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Too many alert configuration requests. Please retry in ${rateLimit.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const body: AlertRequestBody = await req.json();
    const {
      chat_id,
      preferred_metal,
      target_price_inr,
      shock_alerts_enabled = true,
      custom_shock_pct = null,
      otp_code,
    } = body;

    // 2. Strict input validation (Threat Model Mitigation 4)
    if (!preferred_metal || !["gold_24k", "gold_22k", "gold_18k", "silver"].includes(preferred_metal)) {
      return NextResponse.json(
        { ok: false, error: "Invalid metal selected. Must be 'gold_24k', 'gold_22k', 'gold_18k', or 'silver'." },
        { status: 400 }
      );
    }

    const targetVal = Number(target_price_inr);
    if (isNaN(targetVal) || targetVal < 500 || targetVal > 5000000) {
      return NextResponse.json(
        { ok: false, error: "Invalid target price. Must be a numeric value between ₹500 and ₹50,00,000." },
        { status: 400 }
      );
    }

    let parsedShockPct: number | null = null;
    if (custom_shock_pct !== undefined && custom_shock_pct !== null && String(custom_shock_pct) !== "") {
      const shockNum = Number(custom_shock_pct);
      if (isNaN(shockNum) || shockNum < 0.5 || shockNum > 15.0) {
        return NextResponse.json(
          { ok: false, error: "Invalid shock threshold %. Must be between 0.5% and 15.0%." },
          { status: 400 }
        );
      }
      parsedShockPct = Math.round(shockNum * 100) / 100;
    }

    const userChatId = chat_id ? Number(chat_id) : 87654321;
    if (isNaN(userChatId)) {
      return NextResponse.json(
        { ok: false, error: "Invalid chat_id. Must be numeric." },
        { status: 400 }
      );
    }

    // 3. IDOR Defense (Spec §9 Mitigation 2 + One-Time Telegram OTP Linking):
    // Public web clients may persist only known sandbox/demo IDs unless verified via admin Bearer secret
    // or a short-lived HMAC OTP issued inside Telegram via /web_link.
    const authHeader = req.headers.get("authorization")?.replace("Bearer ", "");
    const cronSecret = process.env.CRON_SECRET;
    const isAuthorizedAdmin =
      cronSecret &&
      authHeader &&
      authHeader.length === cronSecret.length &&
      crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(cronSecret));

    let isOtpVerified = false;
    const trimmedOtp = typeof otp_code === "string" ? otp_code.trim() : "";
    if (trimmedOtp) {
      const otpCheck = verifyAndConsumeWebLinkOtp(userChatId, trimmedOtp);
      if (!otpCheck.valid) {
        if (otpCheck.reason === "locked_too_many_attempts") {
          return NextResponse.json(
            {
              ok: false,
              error: `Too many invalid OTP attempts for this chat ID. Retry in ${otpCheck.retryAfterSeconds ?? 900}s.`,
            },
            { status: 429 }
          );
        }
        return NextResponse.json(
          {
            ok: false,
            error:
              "Invalid, expired, or already-used Telegram OTP code. Send /web_link in Telegram for a fresh 6-digit code.",
          },
          { status: 401 }
        );
      }
      isOtpVerified = true;
    }

    const isDemoId = PERMITTED_DEMO_CHAT_IDS.has(userChatId);
    const allowDatabasePersist = Boolean(isAuthorizedAdmin || isDemoId || isOtpVerified);

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

    const fallbackSnapshot = await getMarketSnapshot(preferred_metal);
    let currentPrice = fallbackSnapshot.price_inr;

    if (url && key && !url.includes("your-project")) {
      const supabase = createClient(url, key);

      // Fetch latest market price to compute live trigger condition
      const { data: latestMarket } = await supabase
        .from("market_data")
        .select("price_inr")
        .eq("metal", preferred_metal)
        .order("fetched_at", { ascending: false })
        .limit(1)
        .single();

      if (latestMarket?.price_inr) {
        currentPrice = Number(latestMarket.price_inr);
      } else if (preferred_metal === "gold_18k") {
        const { data: g24Market } = await supabase
          .from("market_data")
          .select("price_inr")
          .eq("metal", "gold_24k")
          .order("fetched_at", { ascending: false })
          .limit(1)
          .single();
        if (g24Market?.price_inr) {
          currentPrice = Math.round(Number(g24Market.price_inr) * 0.75 * 100) / 100;
        }
      }

      // Persist only if permitted sandbox ID or authenticated admin
      if (allowDatabasePersist) {
        const { error: upsertErr } = await supabase.from("users").upsert(
          {
            chat_id: userChatId,
            preferred_metal,
            target_price_inr: targetVal,
            shock_alerts_enabled: Boolean(shock_alerts_enabled),
            custom_shock_pct: parsedShockPct,
            tts_voice: "hi-IN-SwaraNeural",
          },
          { onConflict: "chat_id" }
        );
        if (upsertErr) {
          // Retry core columns cleanly if v3.3 SQL migration is pending on remote Supabase
          const { error: fallbackErr } = await supabase.from("users").upsert(
            {
              chat_id: userChatId,
              preferred_metal,
              target_price_inr: targetVal,
              tts_voice: "hi-IN-SwaraNeural",
            },
            { onConflict: "chat_id" }
          );
          if (fallbackErr) {
            console.warn("Supabase alert upsert deferred cleanly:", fallbackErr.message);
          }
        }
      }
    }

    const isTriggered = currentPrice <= targetVal;

    return NextResponse.json({
      ok: true,
      message: allowDatabasePersist
        ? `Alert trigger & shock profile saved${isOtpVerified ? " via Telegram OTP link" : ""} for ₹${targetVal.toLocaleString("en-IN")}.`
        : `Simulation complete: Alert threshold set to ₹${targetVal.toLocaleString("en-IN")} (Sandbox Isolated Mode).`,
      alert_config: {
        chat_id: userChatId,
        metal: preferred_metal,
        target_price_inr: targetVal,
        shock_alerts_enabled: Boolean(shock_alerts_enabled),
        custom_shock_pct: parsedShockPct,
        current_market_price: currentPrice,
        is_triggered_now: isTriggered,
        status: isTriggered ? "TARGET_REACHED" : "WATCHING",
        mode: allowDatabasePersist ? "PERSISTED" : "SANDBOX_SIMULATION",
        linked_via: isAuthorizedAdmin ? "admin_secret" : isOtpVerified ? "telegram_otp" : isDemoId ? "demo_sandbox" : "simulation",
        state_machine: "48h suppression window active on target_hit, ma_deviation & trend_anomaly shocks.",
      },
    });
  } catch (err: any) {
    console.error("Alert creation API error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error processing alert request." },
      { status: 500 }
    );
  }
}
