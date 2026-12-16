/**
 * Aurum AI - v3.6 Ex-GST Wholesale/City Parity & 15m Self-Heal / Force-Sync Test Suite
 * Verifies deterministic Ex-GST (1.15x) + Est. City Spread (+1.5%) arithmetic (RULE-001),
 * 15-minute runtime self-heal constant, ?force=1 / X-Aurum-Force-Sync header support,
 * concurrent Yahoo fetch deduplication (anti-429 guard), and RULE-017 trend gating.
 */

import { test, describe } from "node:test";
import assert from "node:assert";
import { NextRequest } from "next/server";
import {
  computeExGstBreakdown,
  STALE_AFTER_MS,
} from "../agent/tools/market_tools.ts";
import { getLiveMarketSync } from "../agent/tools/live_market_sync.ts";
import { GET as liveMarketGet } from "../app/api/market/live/route.ts";

describe("v3.6 Ex-GST Parity, Est. City Reference & 15m Self-Heal Live Sync", () => {
  test("STALE_AFTER_MS is tightened to 15 minutes (900000ms)", () => {
    assert.strictEqual(STALE_AFTER_MS, 15 * 60 * 1000);
  });

  test("computeExGstBreakdown produces deterministic 1.15x duty-only and +1.5% city reference", () => {
    // Dec 16 forensic sample: ₹1,29,119.69 (1.18x tax-inclusive) -> ₹1,25,836.99 ex-GST -> ₹1,27,724.54 est. city
    const res = computeExGstBreakdown(129119.69);
    assert.strictEqual(res.ex_gst_price_inr, 125836.99);
    assert.strictEqual(res.est_city_ex_gst_inr, 127724.54);
    assert.ok(res.ex_gst_price_inr < 129119.69);
    assert.ok(res.est_city_ex_gst_inr > res.ex_gst_price_inr && res.est_city_ex_gst_inr < 129119.69);

    const zero = computeExGstBreakdown(0);
    assert.strictEqual(zero.ex_gst_price_inr, 0);
    assert.strictEqual(zero.est_city_ex_gst_inr, 0);
  });

  test("GET /api/market/live supports ?force=1, X-Aurum-Force-Sync header, and exposes Ex-GST + spot_reference", async () => {
    const reqQuery = new NextRequest("http://localhost/api/market/live?force=1");
    const resQuery = await liveMarketGet(reqQuery);
    assert.strictEqual(resQuery.status, 200);
    const jsonQuery = await resQuery.json();
    assert.strictEqual(jsonQuery.ok, true);
    assert.strictEqual(jsonQuery.data.market_pulse.force_synced, true);
    assert.strictEqual(jsonQuery.data.market_pulse.stale_self_heal_minutes, 15);
    assert.strictEqual(jsonQuery.data.spot_reference.ex_gst_duty_multiplier, 1.15);
    assert.strictEqual(jsonQuery.data.spot_reference.est_city_spread_pct, 1.5);

    const reqHeader = new NextRequest("http://localhost/api/market/live", {
      headers: { "x-aurum-force-sync": "1" },
    });
    const resHeader = await liveMarketGet(reqHeader);
    assert.strictEqual(resHeader.status, 200);
    const jsonHeader = await resHeader.json();
    assert.strictEqual(jsonHeader.data.market_pulse.force_synced, true);

    for (const key of ["gold_24k", "gold_22k", "gold_18k", "silver"]) {
      const m = jsonHeader.data.metals[key];
      assert.ok(m.ex_gst_price_inr > 0 && m.ex_gst_price_inr < m.price_inr, `${key} ex_gst must be below 1.18x`);
      assert.ok(m.ex_gst_per_gram > 0);
      assert.ok(m.est_city_ex_gst_inr > m.ex_gst_price_inr, `${key} est city must exceed wholesale ex_gst`);
      assert.strictEqual(m.trend_validated, false, `RULE-017: ${key} must keep trend_validated false`);
    }
  });

  test("getLiveMarketSync deduplicates concurrent forceRefresh requests and converts Yahoo bars accurately", async () => {
    const origFetch = globalThis.fetch;
    const prevFlag = process.env.AURUM_ENABLE_LIVE_FETCH;
    let fetchCount = 0;

    globalThis.fetch = async (url) => {
      fetchCount += 1;
      const u = String(url);
      let price = 3685.5;
      if (u.includes("SI%3DF")) price = 42.1;
      if (u.includes("INR%3DX")) price = 92.15;
      return new Response(
        JSON.stringify({
          chart: {
            result: [
              {
                meta: { regularMarketPrice: price },
                timestamp: [1797206400, 1797292800],
                indicators: { quote: [{ close: [price * 0.995, price] }] },
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    try {
      process.env.AURUM_ENABLE_LIVE_FETCH = "true";
      const [b1, b2] = await Promise.all([getLiveMarketSync(true), getLiveMarketSync(true)]);
      assert.ok(b1 && b2, "Must hydrate bundle from mocked Yahoo Chart responses");
      assert.strictEqual(fetchCount, 3, "Concurrent callers must share 1 inflight Yahoo sync (3 symbols total)");
      assert.strictEqual(b1.gold_spot_usd, 3685.5);
      assert.strictEqual(b1.fx_rate, 92.15);
      assert.ok(b1.metals.gold_24k.price_inr > 120000);
      assert.strictEqual(b1.metals.gold_24k.source, "yahoo_live_sync");
    } finally {
      globalThis.fetch = origFetch;
      if (prevFlag === undefined) delete process.env.AURUM_ENABLE_LIVE_FETCH;
      else process.env.AURUM_ENABLE_LIVE_FETCH = prevFlag;
    }
  });
});
