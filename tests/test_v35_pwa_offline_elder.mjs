/**
 * Aurum AI - v3.5 PWA, Offline Rate Vault & Elder Voice Companion Verification Suite
 */

import { test, describe } from "node:test";
import assert from "node:assert";
import fs from "fs";
import path from "path";
import manifestExport from "../app/manifest.ts";
import nextConfig from "../next.config.mjs";

const ROOT = process.cwd();

describe("v3.5 PWA Installability, Offline Vault & Elder Voice Assets", async () => {
  test("app/manifest.ts exports valid standalone Chrome installable PWA manifest", () => {
    const manifestFn = typeof manifestExport === "function" ? manifestExport : manifestExport.default;
    const m = manifestFn();
    assert.strictEqual(m.short_name, "Aurum AI");
    assert.strictEqual(m.display, "standalone");
    assert.ok(m.start_url?.startsWith("/"));
    assert.ok(Array.isArray(m.icons) && m.icons.length >= 2);
    const sizes = m.icons.map((i) => i.sizes);
    assert.ok(sizes.includes("192x192"), "Chrome requires >= 192x192 icon");
    assert.ok(sizes.includes("512x512"), "Chrome requires 512x512 icon");
    assert.ok(Array.isArray(m.shortcuts) && m.shortcuts.some((s) => s.url.includes("action=voice")));
  });

  test("public/icons/* PNG files exist on disk with valid PNG signatures", () => {
    const requiredIcons = [
      "public/icons/icon-192.png",
      "public/icons/icon-512.png",
      "public/icons/apple-touch-icon.png",
      "public/icons/icon-maskable-512.png",
    ];
    for (const rel of requiredIcons) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `Missing PWA icon ${rel}`);
      const buf = fs.readFileSync(full);
      assert.strictEqual(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${rel} must be a valid PNG`);
    }
  });

  test("public/audio studio Hindi briefing MP3 & metadata match RULE-001 & RULE-012", () => {
    const mp3Path = path.join(ROOT, "public/audio/daily_briefing.mp3");
    const metaPath = path.join(ROOT, "public/audio/briefing_meta.json");
    assert.ok(fs.existsSync(mp3Path), "Studio daily_briefing.mp3 must exist");
    assert.ok(fs.existsSync(metaPath), "briefing_meta.json must exist");
    assert.ok(fs.statSync(mp3Path).size > 10000, "Briefing MP3 must contain audio payload");

    const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    assert.strictEqual(meta.audio_url, "/audio/daily_briefing.mp3");
    assert.ok(meta.gold_24k_inr > meta.gold_22k_inr && meta.gold_22k_inr > meta.gold_18k_inr);
    assert.ok(meta.silver_1kg_inr > 0);
    assert.ok(meta.script_hindi.includes("यह सलाह नहीं है"), "Briefing must include non-directive Hindi disclaimer");
  });

  test("public/sw.js caches public shell/rates offline while excluding authenticated routes (RULE-027)", () => {
    const swPath = path.join(ROOT, "public/sw.js");
    assert.ok(fs.existsSync(swPath), "public/sw.js must exist");
    const swSrc = fs.readFileSync(swPath, "utf-8");

    assert.ok(swSrc.includes("/api/market/live"), "Must handle offline market/live caching");
    assert.ok(swSrc.includes("/api/market/history"), "Must handle offline market/history caching");
    assert.ok(swSrc.includes("/audio/daily_briefing.mp3"), "Must precache studio Hindi briefing");
    assert.ok(swSrc.includes('request.method !== "GET"'), "Must never cache mutating requests");
    assert.ok(swSrc.includes("/api/alerts"), "Must exclude alerts endpoint from SW cache");
    assert.ok(swSrc.includes("/api/telegram"), "Must exclude telegram webhook from SW cache");
    assert.ok(swSrc.includes("/api/cron"), "Must exclude cron endpoints from SW cache");
  });

  test("next.config.mjs exposes Service-Worker-Allowed headers alongside security headers", async () => {
    const headersList = await nextConfig.headers();
    const swRule = headersList.find((h) => h.source === "/sw.js");
    assert.ok(swRule, "/sw.js header rule must be configured");
    const headerMap = Object.fromEntries(swRule.headers.map((h) => [h.key, h.value]));
    assert.strictEqual(headerMap["Service-Worker-Allowed"], "/");
    assert.ok(headerMap["Cache-Control"]?.includes("no-cache"));
  });
});
