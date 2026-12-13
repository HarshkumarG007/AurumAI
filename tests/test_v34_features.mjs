/**
 * Aurum AI - v3.4 Phase 18 Integration Suite
 * Verifies:
 *   1. Jewelry making-charge estimator math (RULE-001) & fallback routing
 *   2. Telegram inline keyboards + callback_query routing (/rates, /shocks, /alerts, /web_link, voice briefing)
 *   3. Cryptographic HMAC-SHA256 one-time OTP linking + replay & brute-force defenses in /api/alerts/create
 *   4. GET /api/health readiness telemetry & RULE-017 invariant
 */

import { test, describe } from "node:test";
import assert from "node:assert";
import { NextRequest } from "next/server";
import { calculateAffordability } from "../agent/tools/market_tools.ts";
import { generateCannedFallback } from "../agent/gemini_agent.ts";
import { generateWebLinkOtp } from "../agent/utils/web_link_otp.ts";
import { MANDATORY_DISCLAIMER_HINDI } from "../agent/utils/disclaimer.ts";
import { handleTelegramUpdate } from "../app/api/telegram/webhook/handler.ts";
import { POST as createAlertPost } from "../app/api/alerts/create/route.ts";
import { GET as healthGet } from "../app/api/health/route.ts";

describe("v3.4 Phase 18: Making Estimator, Inline Keyboards, OTP Link & Health", async () => {
  test("calculateAffordability computes deterministic making-charge + 3% GST breakdown & clamps bounds (RULE-001)", async () => {
    const base = await calculateAffordability(50000, "gold_22k", 0);
    const jewel = await calculateAffordability(50000, "gold_22k", 12);

    assert.strictEqual(base.making_charge_pct, 0);
    assert.strictEqual(base.making_charges_inr, 0);
    assert.strictEqual(jewel.making_charge_pct, 12);
    assert.ok(jewel.quantity_grams < base.quantity_grams, "Higher making charges reduce net gold grams for fixed budget");
    assert.ok(Math.abs(jewel.effective_price_per_gram_inr - Math.round(base.price_per_gram_inr * 1.12 * 100) / 100) <= 0.02);

    const componentSum = jewel.metal_outlay_inr + jewel.making_charges_inr + (jewel.gst_total_inr - Math.round((jewel.metal_outlay_inr / 1.18) * 0.03 * 100) / 100);
    assert.ok(Math.abs(componentSum - 50000) <= 0.1, `Expected conservation around 50000, got ${componentSum}`);

    const clampedHigh = await calculateAffordability(50000, "gold_18k", 99);
    const clampedNeg = await calculateAffordability(50000, "gold_18k", -10);
    assert.strictEqual(clampedHigh.making_charge_pct, 35);
    assert.strictEqual(clampedNeg.making_charge_pct, 0);
  });

  test("generateCannedFallback handles making-charge budget queries deterministically via calculate_affordability", async () => {
    const resp = await generateCannedFallback(
      "50000 rupaye mein 12% making charge ke saath 22k gold kitna aayega?",
      987654321
    );
    assert.ok(resp.toolsCalled.includes("calculate_affordability"));
    assert.ok(resp.text.includes("12% making charge"));
    assert.ok(resp.text.includes("gram 22K Gold"));
    assert.ok(resp.text.includes(MANDATORY_DISCLAIMER_HINDI));
  });

  test("Telegram /start attaches inline keyboard and callback_query routes button taps cleanly", async () => {
    const sentMessages = [];
    const answeredCallbacks = [];

    const customSendText = async (_cid, text, _forceDisclaimer, replyMarkup) => {
      sentMessages.push({ text, replyMarkup });
      return true;
    };
    const customAnswerCallback = async (cbId) => {
      answeredCallbacks.push(cbId);
      return true;
    };

    await handleTelegramUpdate(
      { message: { chat: { id: 66778801 }, text: "/start" } },
      { customSendText, customAnswerCallback }
    );
    assert.strictEqual(sentMessages.length, 1);
    assert.ok(Array.isArray(sentMessages[0].replyMarkup?.inline_keyboard));
    assert.ok(sentMessages[0].text.includes("/web_link"));

    await handleTelegramUpdate(
      {
        callback_query: {
          id: "cb_rates_1",
          from: { id: 66778801 },
          message: { chat: { id: 66778801 } },
          data: "cmd:rates",
        },
      },
      { customSendText, customAnswerCallback }
    );
    await handleTelegramUpdate(
      {
        callback_query: {
          id: "cb_thresh_2",
          from: { id: 66778801 },
          message: { chat: { id: 66778801 } },
          data: "cmd:thresh_2.5",
        },
      },
      { customSendText, customAnswerCallback }
    );
    await handleTelegramUpdate(
      {
        callback_query: {
          id: "cb_weblink_3",
          from: { id: 66778801 },
          message: { chat: { id: 66778801 } },
          data: "cmd:weblink",
        },
      },
      { customSendText, customAnswerCallback }
    );

    assert.deepStrictEqual(answeredCallbacks, ["cb_rates_1", "cb_thresh_2", "cb_weblink_3"]);
    assert.strictEqual(sentMessages.length, 4);
    assert.ok(sentMessages[1].text.includes("18K Gold"));
    assert.ok(sentMessages[2].text.includes("±2.5%"));
    assert.ok(sentMessages[3].text.includes("6-Digit Web Link OTP"));
  });

  test("POST /api/alerts/create enforces one-time Telegram OTP linking, blocks replay & locks brute-force", async () => {
    const targetChatId = 777666555;
    const { otp } = generateWebLinkOtp(targetChatId);
    assert.match(otp, /^\d{6}$/);

    // 1. Without OTP -> stays in isolated SANDBOX_SIMULATION
    const simRes = await createAlertPost(
      new NextRequest("http://localhost/api/alerts/create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.20.0.1" },
        body: JSON.stringify({
          chat_id: targetChatId,
          preferred_metal: "gold_24k",
          target_price_inr: 125000,
        }),
      })
    );
    assert.strictEqual(simRes.status, 200);
    const simJson = await simRes.json();
    assert.strictEqual(simJson.alert_config.mode, "SANDBOX_SIMULATION");
    assert.strictEqual(simJson.alert_config.linked_via, "simulation");

    // 2. Wrong OTP -> rejected with 401
    const wrongOtp = otp === "000000" ? "111111" : "000000";
    const badOtpRes = await createAlertPost(
      new NextRequest("http://localhost/api/alerts/create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.20.0.2" },
        body: JSON.stringify({
          chat_id: targetChatId,
          preferred_metal: "gold_24k",
          target_price_inr: 125000,
          otp_code: wrongOtp,
        }),
      })
    );
    assert.strictEqual(badOtpRes.status, 401);

    // 3. Valid OTP -> promotes unknown chat_id to PERSISTED linked via telegram_otp
    const validOtpRes = await createAlertPost(
      new NextRequest("http://localhost/api/alerts/create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.20.0.3" },
        body: JSON.stringify({
          chat_id: targetChatId,
          preferred_metal: "gold_18k",
          target_price_inr: 95000,
          custom_shock_pct: 1.75,
          otp_code: otp,
        }),
      })
    );
    assert.strictEqual(validOtpRes.status, 200);
    const validJson = await validOtpRes.json();
    assert.strictEqual(validJson.alert_config.mode, "PERSISTED");
    assert.strictEqual(validJson.alert_config.linked_via, "telegram_otp");

    // 4. Replay of same OTP -> blocked with 401 (one-time consumption)
    const replayRes = await createAlertPost(
      new NextRequest("http://localhost/api/alerts/create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.20.0.4" },
        body: JSON.stringify({
          chat_id: targetChatId,
          preferred_metal: "gold_18k",
          target_price_inr: 95000,
          otp_code: otp,
        }),
      })
    );
    assert.strictEqual(replayRes.status, 401);

    // 5. Brute-force >5 OTP guesses on separate chat_id triggers 429 lockout
    const bruteChatId = 777666556;
    for (let i = 0; i < 5; i++) {
      const r = await createAlertPost(
        new NextRequest("http://localhost/api/alerts/create", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": `10.21.0.${i + 1}` },
          body: JSON.stringify({
            chat_id: bruteChatId,
            preferred_metal: "gold_24k",
            target_price_inr: 120000,
            otp_code: "999999",
          }),
        })
      );
      assert.strictEqual(r.status, 401);
    }
    const lockedRes = await createAlertPost(
      new NextRequest("http://localhost/api/alerts/create", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.21.0.99" },
        body: JSON.stringify({
          chat_id: bruteChatId,
          preferred_metal: "gold_24k",
          target_price_inr: 120000,
          otp_code: "999999",
        }),
      })
    );
    assert.strictEqual(lockedRes.status, 429);
  });

  test("GET /api/health returns v3.4 readiness metrics cleanly with trend_signal_validated=false", async () => {
    const res = await healthGet();
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.ok, true);
    assert.strictEqual(json.version, "3.5.0");
    assert.strictEqual(json.market_feed.trend_signal_validated, false);
    assert.ok(json.datasets.yearly_2026_sessions >= 240);
    const rawStr = JSON.stringify(json);
    assert.ok(!rawStr.includes("SERVICE_ROLE"), "Must never leak env secrets");
  });
});
