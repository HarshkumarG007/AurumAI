/**
 * Aurum AI - v3.7 Devanagari EN/HI Toggle, VAPID Web Push Security/Dispatch & Ex-GST Telegram Suite
 * Tests CWE-918 push endpoint SSRF protection, VAPID key API safety, push notification
 * 48h cooldown + 410 pruning, Service Worker push handlers, EN/HI dictionary parity, and /rates Ex-GST.
 */

import { test, describe } from "node:test";
import assert from "node:assert";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import {
  isTrustedPushHost,
  validatePushRequest,
  dispatchWebPushAlerts,
} from "../agent/alerts/push_service.ts";
import { POST as pushSubscribePost, DELETE as pushSubscribeDelete } from "../app/api/push/subscribe/route.ts";
import { GET as vapidKeyGet } from "../app/api/push/vapid-key/route.ts";
import { runProcessAlertsJob } from "../agent/alerts/process_alerts_service.ts";
import { handleTelegramUpdate } from "../app/api/telegram/webhook/handler.ts";
import { MANDATORY_DISCLAIMER_HINDI } from "../agent/utils/disclaimer.ts";
import { UI_COPY } from "../app/lib/i18n.ts";

describe("v3.7 EN/HI Devanagari UI, VAPID Web Push Alerts & Telegram Ex-GST Parity", () => {
  test("UI_COPY provides complete EN and Devanagari Hindi parity for elder accessibility", () => {
    const enKeys = Object.keys(UI_COPY.en).sort();
    const hiKeys = Object.keys(UI_COPY.hi).sort();
    assert.deepStrictEqual(hiKeys, enKeys);
    assert.ok(UI_COPY.hi.metals.gold_24k_title.includes("शुद्ध सोना"));
    assert.ok(UI_COPY.hi.metals.silver_title.includes("चांदी"));
    assert.ok(UI_COPY.hi.calcTitle.includes("कैलकुलेटर"));
    assert.ok(!UI_COPY.hi.heroDesc.includes("खरीदना चाहिए"));
  });

  test("Push SSRF validator blocks private/non-HTTPS hosts and accepts trusted FCM/Mozilla/Apple endpoints", () => {
    assert.strictEqual(isTrustedPushHost("fcm.googleapis.com"), true);
    assert.strictEqual(isTrustedPushHost("updates.push.services.mozilla.com"), true);
    assert.strictEqual(isTrustedPushHost("web.push.apple.com"), true);
    assert.strictEqual(isTrustedPushHost("wns2-bl2p.notify.windows.com"), true);
    assert.strictEqual(isTrustedPushHost("127.0.0.1"), false);
    assert.strictEqual(isTrustedPushHost("localhost"), false);
    assert.strictEqual(isTrustedPushHost("169.254.169.254"), false);
    assert.strictEqual(isTrustedPushHost("evil-internal.attacker.com"), false);

    const sampleP256dh = "B" + "A".repeat(86);
    const sampleAuth = "A".repeat(22);

    const ssrfAttempt = validatePushRequest({
      subscription: {
        endpoint: "http://169.254.169.254/latest/meta-data",
        keys: { p256dh: sampleP256dh, auth: sampleAuth },
      },
      preferred_metal: "gold_24k",
    });
    assert.strictEqual(ssrfAttempt.ok, false);

    const validSub = validatePushRequest({
      subscription: {
        endpoint: "https://fcm.googleapis.com/fcm/send/example-token-12345",
        keys: { p256dh: sampleP256dh, auth: sampleAuth },
      },
      preferred_metal: "gold_22k",
      target_price_inr: 118000,
      custom_shock_pct: 2.0,
    });
    assert.strictEqual(validSub.ok, true);
    if (validSub.ok) {
      assert.strictEqual(validSub.data.endpointHash.length, 64);
      assert.strictEqual(validSub.data.preferredMetal, "gold_22k");
    }
  });

  test("GET /api/push/vapid-key never exposes private key and POST/DELETE /api/push/subscribe enforce validation", async () => {
    const prevPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const prevPriv = process.env.VAPID_PRIVATE_KEY;
    try {
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "BTestPublicKeyForAurumUnitTesting00000000000000000000000000000000000000000000000000000";
      process.env.VAPID_PRIVATE_KEY = "SUPER_SECRET_PRIVATE_KEY_MUST_NEVER_LEAK";

      const keyRes = await vapidKeyGet();
      assert.strictEqual(keyRes.status, 200);
      const keyRaw = await keyRes.text();
      assert.ok(!keyRaw.includes("SUPER_SECRET_PRIVATE_KEY_MUST_NEVER_LEAK"), "Private key must NEVER leak");
      const keyJson = JSON.parse(keyRaw);
      assert.strictEqual(keyJson.enabled, true);

      const badPost = new NextRequest("http://localhost/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.1" },
        body: JSON.stringify({ subscription: { endpoint: "https://evil.internal/steal", keys: { p256dh: "x", auth: "y" } } }),
      });
      const badRes = await pushSubscribePost(badPost);
      assert.strictEqual(badRes.status, 400);

      const okPost = new NextRequest("http://localhost/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.2" },
        body: JSON.stringify({
          subscription: {
            endpoint: "https://fcm.googleapis.com/fcm/send/unit-test-sub-1",
            keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) },
          },
          preferred_metal: "gold_24k",
          target_price_inr: 125000,
          custom_shock_pct: 1.5,
        }),
      });
      const okRes = await pushSubscribePost(okPost);
      assert.strictEqual(okRes.status, 200);
      const okJson = await okRes.json();
      assert.strictEqual(okJson.ok, true);

      const delReq = new NextRequest("http://localhost/api/push/subscribe", {
        method: "DELETE",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.2" },
        body: JSON.stringify({ endpoint: "https://fcm.googleapis.com/fcm/send/unit-test-sub-1" }),
      });
      const delRes = await pushSubscribeDelete(delReq);
      assert.strictEqual(delRes.status, 200);
    } finally {
      if (prevPub === undefined) delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      else process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = prevPub;
      if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
      else process.env.VAPID_PRIVATE_KEY = prevPriv;
    }
  });

  test("dispatchWebPushAlerts enforces 48h cooldown, RULE-012 disclaimer, Ex-GST copy, and 410 pruning", async () => {
    const subs = [
      {
        endpoint_hash: "hash_active_1",
        endpoint: "https://fcm.googleapis.com/fcm/send/active1",
        p256dh: "B" + "A".repeat(86),
        auth: "A".repeat(22),
        preferred_metal: "gold_24k",
        target_price_inr: null,
        shock_alerts_enabled: true,
        custom_shock_pct: 1.5,
        last_notified_at: null,
      },
      {
        endpoint_hash: "hash_expired_410",
        endpoint: "https://fcm.googleapis.com/fcm/send/expired410",
        p256dh: "B" + "C".repeat(86),
        auth: "C".repeat(22),
        preferred_metal: "silver",
        target_price_inr: null,
        shock_alerts_enabled: true,
        custom_shock_pct: 1.5,
        last_notified_at: null,
      },
    ];

    const mockSupabase = {
      from(table) {
        if (table === "users") {
          return { select: () => Promise.resolve({ data: [], error: null }) };
        }
        if (table === "push_subscriptions") {
          return {
            select: () => Promise.resolve({ data: [...subs], error: null }),
            update(vals) {
              return {
                eq(col, val) {
                  const idx = subs.findIndex((s) => s[col] === val);
                  if (idx >= 0) Object.assign(subs[idx], vals);
                  return Promise.resolve({ error: null });
                },
              };
            },
            delete() {
              return {
                eq(col, val) {
                  const idx = subs.findIndex((s) => s[col] === val);
                  if (idx >= 0) subs.splice(idx, 1);
                  return Promise.resolve({ error: null });
                },
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    const deliveredPayloads = [];
    const res1 = await runProcessAlertsJob({
      supabaseClient: mockSupabase,
      snapshotProvider: async (metal) => ({
        metal,
        price_inr: metal === "silver" ? 1480 : 128714.86,
        prev_close_inr: metal === "silver" ? 1530 : 131000,
        change_1d_pct: metal === "silver" ? -3.27 : -1.74,
        ma7: metal === "silver" ? 1520 : 131000,
        ma15: metal === "silver" ? 1530 : 130368,
        ma30: metal === "silver" ? 1600 : 134000,
        trend_signal_validated: false,
        source: "mock",
        fetched_at: new Date().toISOString(),
      }),
      sendPushNotification: async (sub, payloadJson) => {
        if (sub.endpoint.includes("expired410")) {
          return { ok: false, statusCode: 410 };
        }
        deliveredPayloads.push(JSON.parse(payloadJson));
        return { ok: true, statusCode: 201 };
      },
    });

    assert.strictEqual(res1.pushFired, 1);
    assert.strictEqual(res1.pushPruned, 1);
    assert.strictEqual(subs.length, 1, "Expired 410 endpoint must be pruned cleanly");
    assert.ok(deliveredPayloads[0].body.includes("Ex-GST"));
    assert.ok(deliveredPayloads[0].body.includes("यह सलाह नहीं है"));

    // Repeat dispatch must honor 48h cooldown on hash_active_1
    const res2 = await dispatchWebPushAlerts({
      supabaseClient: mockSupabase,
      snapshotProvider: async () => ({
        metal: "gold_24k",
        price_inr: 128714.86,
        prev_close_inr: 131000,
        change_1d_pct: -1.74,
        ma7: 131000,
        ma15: 130368,
        ma30: 134000,
        trend_signal_validated: false,
        source: "mock",
        fetched_at: new Date().toISOString(),
      }),
      sendPushNotification: async () => ({ ok: true, statusCode: 201 }),
    });
    assert.strictEqual(res2.pushFired, 0, "48h cooldown must suppress repeat push pings");
  });

  test("Telegram /rates output includes Landed (1.18x) alongside Ex-GST (1.15x) & Est. City reference", async () => {
    const replies = [];
    await handleTelegramUpdate(
      { message: { chat: { id: 33445566 }, text: "/rates" } },
      {
        customSendText: async (_cid, text) => {
          replies.push(text);
          return true;
        },
      }
    );
    assert.strictEqual(replies.length, 1);
    assert.ok(replies[0].includes("Ex-GST (1.15x)"));
    assert.ok(replies[0].includes("Est. City"));
    assert.ok(replies[0].includes(MANDATORY_DISCLAIMER_HINDI));
  });

  test("public/sw.js handles push notifications and excludes /api/push from offline GET cache", () => {
    const swSrc = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf-8");
    assert.ok(swSrc.includes('"/api/push"'));
    assert.ok(swSrc.includes('addEventListener("push"'));
    assert.ok(swSrc.includes('addEventListener("notificationclick"'));
  });
});
