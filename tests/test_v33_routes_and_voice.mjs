/**
 * Aurum AI - v3.3 Route, Shock Preference & Ephemeral Voice STT Integration Tests
 * Tests /api/cron/process-alerts auth & bidirectional logic, /api/market/live shape,
 * getMarketVolatilityAndExtremes, updateShockPreferences, and Telegram voice STT.
 */

import { test, describe } from "node:test";
import assert from "node:assert";
import { NextRequest } from "next/server";
import { POST as processAlertsPost, GET as processAlertsGet } from "../app/api/cron/process-alerts/route.ts";
import { GET as liveMarketGet } from "../app/api/market/live/route.ts";
import { POST as createAlertPost } from "../app/api/alerts/create/route.ts";
import { runProcessAlertsJob } from "../agent/alerts/process_alerts_service.ts";
import {
  getMarketVolatilityAndExtremes,
  updateShockPreferences,
  checkUserTarget,
} from "../agent/tools/market_tools.ts";
import { handleTelegramUpdate } from "../app/api/telegram/webhook/handler.ts";
import { MANDATORY_DISCLAIMER_HINDI } from "../agent/utils/disclaimer.ts";

function buildMockSupabase(initialUsers) {
  const alertHistory = [];
  return {
    alertHistory,
    from(table) {
      if (table === "users") {
        return {
          select() {
            return Promise.resolve({ data: initialUsers, error: null });
          },
        };
      }
      if (table === "alert_history") {
        const filters = {};
        const builder = {
          select() {
            return builder;
          },
          eq(col, val) {
            filters[col] = val;
            return builder;
          },
          gte(col, val) {
            filters[`gte_${col}`] = val;
            return builder;
          },
          limit() {
            const matched = alertHistory.filter(
              (a) =>
                (filters.chat_id === undefined || a.chat_id === filters.chat_id) &&
                (filters.alert_type === undefined || a.alert_type === filters.alert_type) &&
                (filters.metal === undefined || a.metal === filters.metal)
            );
            return Promise.resolve({ data: matched, error: null });
          },
          insert(row) {
            alertHistory.push({ id: alertHistory.length + 1, triggered_at: new Date().toISOString(), ...row });
            return Promise.resolve({ error: null });
          },
        };
        return builder;
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };
}

describe("v3.3 Integration: Cron Alerts, Live API, 2026 Extremes & Voice STT", () => {
  test("Cron route rejects missing or wrong CRON_SECRET on both POST and GET (401)", async () => {
    process.env.CRON_SECRET = "super-secret-v33-token";
    const badPost = new NextRequest("http://localhost/api/cron/process-alerts", {
      method: "POST",
      headers: { authorization: "Bearer wrong-token" },
    });
    const resPost = await processAlertsPost(badPost);
    assert.strictEqual(resPost.status, 401);

    const badGet = new NextRequest("http://localhost/api/cron/process-alerts", {
      method: "GET",
    });
    const resGet = await processAlertsGet(badGet);
    assert.strictEqual(resGet.status, 401);
  });

  test("runProcessAlertsJob enforces target-less shocks, user mute, custom threshold & 48h suppression", async () => {
    const mockDb = buildMockSupabase([
      { chat_id: 1001, preferred_metal: "gold_24k", target_price_inr: null, shock_alerts_enabled: true, custom_shock_pct: null },
      { chat_id: 1002, preferred_metal: "silver", target_price_inr: null, shock_alerts_enabled: false, custom_shock_pct: null },
      { chat_id: 1003, preferred_metal: "gold_24k", target_price_inr: null, shock_alerts_enabled: true, custom_shock_pct: 3.0 },
    ]);

    const sentMessages = [];
    const mockSnaps = {
      gold_24k: {
        metal: "gold_24k",
        price_inr: 135000,
        prev_close_inr: 132500,
        change_1d_pct: 1.89, // Triggers default +/-1.5% for 1001, ignored by 1003 custom 3.0%
        ma7: 133000,
        ma15: 133500,
        ma30: 135000,
        trend_signal_validated: false,
        source: "mock",
        fetched_at: new Date().toISOString(),
      },
      silver: {
        metal: "silver",
        price_inr: 1540,
        prev_close_inr: 1595,
        change_1d_pct: -3.45, // Exceeds +/-2.5% shock threshold, yet muted because shock_alerts_enabled=false
        ma7: 1550,
        ma15: 1550, // Within -1.5% MA band so ma_deviation doesn't fire separately
        ma30: 1620,
        trend_signal_validated: false,
        source: "mock",
        fetched_at: new Date().toISOString(),
      },
    };

    const run1 = await runProcessAlertsJob({
      supabaseClient: mockDb,
      snapshotProvider: async (m) => mockSnaps[m] || mockSnaps.gold_24k,
      sendTelegram: async (chatId, text) => {
        sentMessages.push({ chatId, text });
        return true;
      },
    });

    assert.strictEqual(run1.firedAlerts, 1);
    assert.strictEqual(sentMessages.length, 1);
    assert.strictEqual(sentMessages[0].chatId, 1001);
    assert.ok(sentMessages[0].text.includes(MANDATORY_DISCLAIMER_HINDI));

    // Repeat run within 48h must suppress 1001 cleanly
    const run2 = await runProcessAlertsJob({
      supabaseClient: mockDb,
      snapshotProvider: async (m) => mockSnaps[m] || mockSnaps.gold_24k,
      sendTelegram: async (chatId, text) => {
        sentMessages.push({ chatId, text });
        return true;
      },
    });
    assert.strictEqual(run2.firedAlerts, 0);
  });

  test("GET /api/market/live returns 4 metals, 1D shock fields, and market_pulse telemetry", async () => {
    const res = await liveMarketGet(new NextRequest("http://localhost/api/market/live"));
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.ok, true);
    assert.ok(json.data.metals.gold_24k.price_inr > 0);
    assert.ok(json.data.metals.gold_18k.price_inr > 0);
    assert.ok("shock_status" in json.data.metals.gold_24k);
    assert.ok("change_1d_pct" in json.data.metals.silver);
    assert.ok(json.data.market_pulse.thresholds.gold_1d_pct === 1.5);
    assert.strictEqual(json.data.metals.gold_24k.trend_validated, false);
  });

  test("getMarketVolatilityAndExtremes & updateShockPreferences enforce RULE-009 & bounds", async () => {
    const vol = await getMarketVolatilityAndExtremes("gold_24k");
    assert.ok(vol.peak_close_inr > vol.trough_close_inr);
    assert.strictEqual(vol.trend_signal_validated, false);
    assert.ok(Array.isArray(vol.recent_shocks));

    const testChat = 99887711;
    const clampedHigh = await updateShockPreferences(testChat, true, 99.0);
    assert.strictEqual(clampedHigh.custom_shock_pct, 15.0);
    const clampedLow = await updateShockPreferences(testChat, false, 0.1);
    assert.strictEqual(clampedLow.custom_shock_pct, 0.5);
    assert.strictEqual(clampedLow.shock_alerts_enabled, false);

    const fetched = await checkUserTarget(testChat);
    assert.strictEqual(fetched.shock_alerts_enabled, false);
    assert.strictEqual(fetched.custom_shock_pct, 0.5);
  });

  test("Telegram incoming voice message runs ephemeral STT -> Agent -> factual reply & fallback", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "mock_bot_token_123";
    const replies = [];

    // Case 1: Successful in-memory voice transcription asking about 2026 highs/lows
    await handleTelegramUpdate(
      {
        message: {
          chat: { id: 44556677 },
          voice: { file_id: "voice_file_ok_1", duration: 3 },
        },
      },
      {
        voiceDownloader: async () => ({ bytes: new Uint8Array([79, 103, 103, 83]), mimeType: "audio/ogg" }),
        voiceTranscriber: async () => "Aaj 2026 gold high aur low kya tha?",
        customSendText: async (_cid, text) => {
          replies.push(text);
          return true;
        },
      }
    );

    assert.strictEqual(replies.length, 1);
    assert.ok(replies[0].includes("2026"));
    assert.ok(replies[0].includes(MANDATORY_DISCLAIMER_HINDI));

    // Case 2: Unintelligible/offline voice fallback (RULE-011)
    const fallbackReplies = [];
    await handleTelegramUpdate(
      {
        message: {
          chat: { id: 44556678 },
          voice: { file_id: "voice_file_fail", duration: 2 },
        },
      },
      {
        voiceDownloader: async () => null,
        customSendText: async (_cid, text) => {
          fallbackReplies.push(text);
          return true;
        },
      }
    );
    assert.strictEqual(fallbackReplies.length, 1);
    assert.ok(fallbackReplies[0].includes("/rates"));
  });

  test("Telegram slash commands /shocks, /alerts pause, and /shock_threshold return deterministic replies", async () => {
    const out = [];
    const customSendText = async (_cid, text) => {
      out.push(text);
      return true;
    };

    await handleTelegramUpdate(
      { message: { chat: { id: 44556699 }, text: "/shocks" } },
      { customSendText }
    );
    await handleTelegramUpdate(
      { message: { chat: { id: 44556699 }, text: "/shock_threshold 2.25" } },
      { customSendText }
    );
    await handleTelegramUpdate(
      { message: { chat: { id: 44556699 }, text: "/alerts pause" } },
      { customSendText }
    );

    assert.strictEqual(out.length, 3);
    assert.ok(out[0].includes("2026 Market Extremes"));
    assert.ok(out[0].includes(MANDATORY_DISCLAIMER_HINDI));
    assert.ok(out[1].includes("2.25%"));
    assert.ok(out[2].includes("pause"));
  });

  test("POST /api/alerts/create validates custom_shock_pct bounds & isolates unknown IDs", async () => {
    const badReq = new NextRequest("http://localhost/api/alerts/create", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.10.0.1" },
      body: JSON.stringify({
        chat_id: 55551111,
        preferred_metal: "gold_24k",
        target_price_inr: 125000,
        shock_alerts_enabled: true,
        custom_shock_pct: 40,
      }),
    });
    const badRes = await createAlertPost(badReq);
    assert.strictEqual(badRes.status, 400);

    const okReq = new NextRequest("http://localhost/api/alerts/create", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.10.0.2" },
      body: JSON.stringify({
        chat_id: 55551111,
        preferred_metal: "gold_18k",
        target_price_inr: 94000,
        shock_alerts_enabled: false,
        custom_shock_pct: 2.25,
      }),
    });
    const okRes = await createAlertPost(okReq);
    assert.strictEqual(okRes.status, 200);
    const json = await okRes.json();
    assert.strictEqual(json.ok, true);
    assert.strictEqual(json.alert_config.mode, "SANDBOX_SIMULATION");
    assert.strictEqual(json.alert_config.shock_alerts_enabled, false);
    assert.strictEqual(json.alert_config.custom_shock_pct, 2.25);
  });
});
