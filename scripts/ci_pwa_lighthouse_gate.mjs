/**
 * Aurum AI - Automated CI Lighthouse & PWA Installability Gate
 * Validates:
 *   1. 100% PWA Installability Checklist (Web Manifest, 192/512 PNGs, /sw.js headers + push hooks, offline MP3).
 *   2. Lighthouse v12 Chrome Audit: Accessibility = 100, Performance >= 95, Best Practices >= 95, SEO >= 95.
 */

import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

const ROOT = process.cwd();
const PORT = Number(process.env.AURUM_GATE_PORT || 3103);
const BASE_URL = process.env.AURUM_GATE_URL || `http://127.0.0.1:${PORT}`;
const REPORT_PATH = path.join(os.tmpdir(), `aurum-lighthouse-${process.pid}.json`);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  // Locate Playwright Chromium cache dynamically if available
  const pwRoot =
    process.platform === "win32"
      ? path.join(os.homedir(), "AppData", "Local", "ms-playwright")
      : path.join(os.homedir(), ".cache", "ms-playwright");

  if (fs.existsSync(pwRoot)) {
    const dirs = fs.readdirSync(pwRoot).filter((d) => d.startsWith("chromium-"));
    for (const d of dirs.sort().reverse()) {
      const bin =
        process.platform === "win32"
          ? path.join(pwRoot, d, "chrome-win64", "chrome.exe")
          : path.join(pwRoot, d, "chrome-linux", "chrome");
      if (fs.existsSync(bin)) return bin;
    }
  }
  return null;
}

async function waitForServer(proc, timeoutMs = 35000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`Next server exited prematurely with code ${proc.exitCode}`);
    }
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry until ready
    }
    await sleep(400);
  }
  throw new Error(`Timed out waiting for ${BASE_URL}/api/health`);
}

async function verifyPwaChecklist() {
  const manifestRes = await fetch(`${BASE_URL}/manifest.webmanifest`);
  assert.strictEqual(manifestRes.status, 200, "Manifest endpoint must return HTTP 200");
  const manifest = await manifestRes.json();
  assert.strictEqual(manifest.display, "standalone", "PWA manifest must set display=standalone");
  assert.ok(manifest.short_name, "PWA manifest must set short_name");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, "PWA manifest must define >=2 icons");

  const sizes = new Set(manifest.icons.map((i) => i.sizes));
  assert.ok(sizes.has("192x192"), "PWA manifest requires 192x192 icon");
  assert.ok(sizes.has("512x512"), "PWA manifest requires 512x512 icon");

  for (const icon of manifest.icons) {
    const iconRes = await fetch(`${BASE_URL}${icon.src}`);
    assert.strictEqual(iconRes.status, 200, `PWA icon ${icon.src} must return HTTP 200`);
  }

  const swRes = await fetch(`${BASE_URL}/sw.js`);
  assert.strictEqual(swRes.status, 200, "/sw.js must return HTTP 200");
  assert.strictEqual(swRes.headers.get("service-worker-allowed"), "/", "/sw.js requires Service-Worker-Allowed: /");
  const swText = await swRes.text();
  assert.ok(swText.includes('addEventListener("push"'), "Service worker must handle Web Push events");
  assert.ok(swText.includes('addEventListener("fetch"'), "Service worker must handle offline fetch caching");

  const audioRes = await fetch(`${BASE_URL}/audio/daily_briefing.mp3`);
  assert.strictEqual(audioRes.status, 200, "Offline Hindi MP3 must return HTTP 200");
  console.log("[PWA GATE] 100% Manifest, Icons, Service Worker & Offline Audio Checks PASSED");
}

function runLighthouse(chromePath) {
  const env = { ...process.env };
  if (chromePath) env.CHROME_PATH = chromePath;

  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  const args = [
    "--yes",
    "lighthouse",
    BASE_URL,
    "--quiet",
    "--chrome-flags=--headless --no-sandbox --disable-gpu --disable-dev-shm-usage",
    "--only-categories=performance,accessibility,best-practices,seo",
    "--preset=desktop",
    "--output=json",
    `--output-path=${REPORT_PATH}`,
  ];

  execFileSync(npxBin, args, {
    cwd: ROOT,
    env,
    stdio: "pipe",
    shell: process.platform === "win32",
  });

  const report = JSON.parse(fs.readFileSync(REPORT_PATH, "utf-8"));
  const cats = report.categories;
  const scores = {
    performance: Math.round((cats.performance?.score ?? 0) * 100),
    accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
    bestPractices: Math.round((cats["best-practices"]?.score ?? 0) * 100),
    seo: Math.round((cats.seo?.score ?? 0) * 100),
  };

  console.log("[LIGHTHOUSE GATE] Scores:", JSON.stringify(scores));
  assert.strictEqual(scores.accessibility, 100, `Accessibility must be 100 (got ${scores.accessibility})`);
  assert.ok(scores.performance >= 95, `Performance must be >= 95 (got ${scores.performance})`);
  assert.ok(scores.bestPractices >= 95, `Best Practices must be >= 95 (got ${scores.bestPractices})`);
  assert.ok(scores.seo >= 95, `SEO must be >= 95 (got ${scores.seo})`);
  console.log("[LIGHTHOUSE GATE] All CI thresholds PASSED!");
}

async function main() {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  let serverProc = null;

  if (!process.env.AURUM_GATE_URL) {
    serverProc = spawn("node", [nextBin, "start", "-p", String(PORT)], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
    });
  }

  try {
    await waitForServer(serverProc);
    await verifyPwaChecklist();
    const chromePath = findChromeExecutable();
    runLighthouse(chromePath);
  } finally {
    if (fs.existsSync(REPORT_PATH)) {
      try {
        fs.unlinkSync(REPORT_PATH);
      } catch {
        // Ignore cleanup issue
      }
    }
    if (serverProc && !serverProc.killed) {
      serverProc.kill("SIGTERM");
    }
  }
}

main().catch((err) => {
  console.error("[PWA/LIGHTHOUSE GATE FAILED]", err);
  process.exit(1);
});
