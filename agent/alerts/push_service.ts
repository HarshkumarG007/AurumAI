/**
 * Aurum AI - PWA Web Push Subscription & Alert Dispatcher (Zero-Cost VAPID)
 * Implements CWE-918 SSRF endpoint allowlisting, SHA-256 endpoint hashing,
 * 48h cooldown throttling, 404/410 endpoint pruning, and RULE-012 disclaimer enforcement.
 */

import crypto from "crypto";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { computeExGstBreakdown, type MarketSnapshot, type MetalType } from "@/agent/tools/market_tools";
import { classifyShockStatus } from "@/agent/tools/live_market_sync";

const VALID_METALS: MetalType[] = ["gold_24k", "gold_22k", "gold_18k", "silver"];

const TRUSTED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  ".googleapis.com",
  ".push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com",
  ".notify.live.net",
  ".push.samsungosp.com",
  "push.api.opera.com",
];

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface ValidatedPushInput {
  endpointHash: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  preferredMetal: MetalType;
  targetPriceInr: number | null;
  shockAlertsEnabled: boolean;
  customShockPct: number | null;
}

export function isTrustedPushHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (!lower || lower === "localhost" || lower.endsWith(".local") || lower.endsWith(".internal")) {
    return false;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower) || lower.includes(":")) {
    return false;
  }
  return TRUSTED_PUSH_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith(".") ? lower.endsWith(suffix) : lower === suffix
  );
}

export function hashPushEndpoint(endpoint: string): string {
  return crypto.createHash("sha256").update(endpoint).digest("hex");
}

export function validatePushRequest(body: any): { ok: true; data: ValidatedPushInput } | { ok: false; error: string } {
  const sub = body?.subscription;
  const endpointRaw = typeof sub?.endpoint === "string" ? sub.endpoint.trim() : "";
  const p256dhRaw = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh.trim() : "";
  const authRaw = typeof sub?.keys?.auth === "string" ? sub.keys.auth.trim() : "";

  if (!endpointRaw || endpointRaw.length > 2048) {
    return { ok: false, error: "Invalid push endpoint URL." };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointRaw);
  } catch {
    return { ok: false, error: "Malformed push endpoint URL." };
  }

  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
    return { ok: false, error: "Push endpoint must be a clean HTTPS URL." };
  }
  if (parsedUrl.port && parsedUrl.port !== "443") {
    return { ok: false, error: "Unsupported push endpoint port." };
  }
  if (!isTrustedPushHost(parsedUrl.hostname)) {
    return { ok: false, error: "Push endpoint host is not a recognized browser push service." };
  }

  if (!/^[A-Za-z0-9_-]{40,140}=*$/.test(p256dhRaw)) {
    return { ok: false, error: "Invalid VAPID p256dh subscription key." };
  }
  if (!/^[A-Za-z0-9_-]{16,48}=*$/.test(authRaw)) {
    return { ok: false, error: "Invalid VAPID auth secret." };
  }

  const metalRaw = String(body?.preferred_metal || "gold_24k");
  if (!VALID_METALS.includes(metalRaw as MetalType)) {
    return { ok: false, error: "Invalid preferred_metal selection." };
  }

  let targetPriceInr: number | null = null;
  if (body?.target_price_inr !== undefined && body?.target_price_inr !== null && body?.target_price_inr !== "") {
    const t = Number(body.target_price_inr);
    if (!Number.isFinite(t) || t <= 0 || t >= 10_000_000) {
      return { ok: false, error: "target_price_inr must be a positive finite INR value under ₹1 crore." };
    }
    targetPriceInr = Math.round(t * 100) / 100;
  }

  const shockAlertsEnabled = body?.shock_alerts_enabled !== false;
  let customShockPct: number | null = null;
  if (body?.custom_shock_pct !== undefined && body?.custom_shock_pct !== null && body?.custom_shock_pct !== "") {
    const pct = Number(body.custom_shock_pct);
    if (!Number.isFinite(pct) || pct < 0.5 || pct > 15.0) {
      return { ok: false, error: "custom_shock_pct must be between 0.5 and 15.0." };
    }
    customShockPct = Math.round(pct * 100) / 100;
  }

  return {
    ok: true,
    data: {
      endpointHash: hashPushEndpoint(parsedUrl.toString()),
      endpoint: parsedUrl.toString(),
      p256dh: p256dhRaw,
      auth: authRaw,
      preferredMetal: metalRaw as MetalType,
      targetPriceInr,
      shockAlertsEnabled,
      customShockPct,
    },
  };
}

export function getVapidConfig(): {
  enabled: boolean;
  publicKey: string | null;
  privateKey: string | null;
  subject: string;
} {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null;
  const priv = process.env.VAPID_PRIVATE_KEY?.trim() || null;
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:alerts@aurumai.local";
  return {
    enabled: Boolean(pub && priv && !pub.includes("your-vapid") && !priv.includes("your-vapid")),
    publicKey: pub && !pub.includes("your-vapid") ? pub : null,
    privateKey: priv,
    subject,
  };
}

export interface DispatchPushDeps {
  supabaseClient?: any;
  snapshotProvider: (metal: MetalType) => Promise<MarketSnapshot>;
  sendPushNotification?: (
    subscription: PushSubscriptionPayload,
    payloadJson: string
  ) => Promise<{ ok: boolean; statusCode?: number }>;
}

export interface DispatchPushSummary {
  pushProcessed: number;
  pushFired: number;
  pushPruned: number;
}

const METAL_SHORT_HI: Record<MetalType, string> = {
  gold_24k: "24K सोना",
  gold_22k: "22K सोना",
  gold_18k: "18K सोना",
  silver: "999 चांदी",
};

export async function dispatchWebPushAlerts(deps: DispatchPushDeps): Promise<DispatchPushSummary> {
  const supabase = deps.supabaseClient;
  const vapid = getVapidConfig();

  if (!supabase || (!vapid.enabled && !deps.sendPushNotification)) {
    return { pushProcessed: 0, pushFired: 0, pushPruned: 0 };
  }

  if (vapid.enabled && vapid.publicKey && vapid.privateKey && !deps.sendPushNotification) {
    webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  }

  let rows: any[] = [];
  try {
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select(
        "endpoint_hash, endpoint, p256dh, auth, preferred_metal, target_price_inr, shock_alerts_enabled, custom_shock_pct, last_notified_at"
      );
    if (error || !data || data.length === 0) {
      return { pushProcessed: 0, pushFired: 0, pushPruned: 0 };
    }
    rows = data;
  } catch {
    return { pushProcessed: 0, pushFired: 0, pushPruned: 0 };
  }

  const fortyEightHoursMs = 48 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const snapCache = new Map<MetalType, MarketSnapshot>();

  let pushFired = 0;
  let pushPruned = 0;

  for (const row of rows) {
    const lastMs = row.last_notified_at ? new Date(row.last_notified_at).getTime() : 0;
    if (lastMs && nowMs - lastMs < fortyEightHoursMs) {
      continue;
    }

    const metal: MetalType = VALID_METALS.includes(row.preferred_metal) ? row.preferred_metal : "gold_24k";
    let snap = snapCache.get(metal);
    if (!snap) {
      snap = await deps.snapshotProvider(metal);
      snapCache.set(metal, snap);
    }

    const target = row.target_price_inr ? Number(row.target_price_inr) : null;
    const devMa15 =
      snap.ma15 && snap.ma15 > 0 ? ((snap.price_inr - snap.ma15) / snap.ma15) * 100.0 : null;
    const shocksEnabled = row.shock_alerts_enabled !== false;
    const customPct =
      row.custom_shock_pct !== undefined && row.custom_shock_pct !== null
        ? Number(row.custom_shock_pct)
        : null;
    const shock = shocksEnabled
      ? classifyShockStatus(metal, snap.change_1d_pct ?? null, devMa15, customPct)
      : { status: "NORMAL" as const, reason: null, pct_value: 0 };

    const hitTarget = target !== null && Number.isFinite(target) && target > 0 && snap.price_inr <= target;
    const hitMaDip = devMa15 !== null && devMa15 < -1.5;
    const hitShock =
      shock.reason === "sudden_rise" ||
      shock.reason === "sudden_drop" ||
      shock.reason === "ma_upside_surge";

    if (!hitTarget && !hitMaDip && !hitShock) {
      continue;
    }

    const { ex_gst_price_inr } = computeExGstBreakdown(snap.price_inr);
    const label = METAL_SHORT_HI[metal] || metal;
    const title = hitTarget
      ? `Aurum AI: ${label} टारगेट भाव ₹${snap.price_inr.toLocaleString("en-IN")}`
      : shock.reason === "sudden_rise"
      ? `📈 ${label} अचानक तेज़ी (+${Math.abs(shock.pct_value).toFixed(2)}%)`
      : shock.reason === "sudden_drop"
      ? `📉 ${label} अचानक गिरावट (-${Math.abs(shock.pct_value).toFixed(2)}%)`
      : `Aurum AI: ${label} औसत से बदलाव अपडेट`;

    const body = `${label} ताज़ा भाव ₹${snap.price_inr.toLocaleString("en-IN")}/10g (Ex-GST: ₹${ex_gst_price_inr.toLocaleString("en-IN")}). सुनने के लिए टैप करें। यह सलाह नहीं है।`;

    const payloadJson = JSON.stringify({
      title,
      body,
      tag: `aurum-${metal}`,
      url: "/?action=voice",
    });

    const subPayload: PushSubscriptionPayload = {
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
    };

    try {
      let ok = false;
      let statusCode = 201;

      if (deps.sendPushNotification) {
        const res = await deps.sendPushNotification(subPayload, payloadJson);
        ok = res.ok;
        statusCode = res.statusCode ?? (ok ? 201 : 500);
      } else {
        const res = await webpush.sendNotification(subPayload, payloadJson, { TTL: 3600 });
        statusCode = res.statusCode;
        ok = statusCode >= 200 && statusCode < 300;
      }

      if (ok) {
        pushFired++;
        await supabase
          .from("push_subscriptions")
          .update({ last_notified_at: new Date(nowMs).toISOString(), updated_at: new Date(nowMs).toISOString() })
          .eq("endpoint_hash", row.endpoint_hash);
      } else if (statusCode === 404 || statusCode === 410) {
        await supabase.from("push_subscriptions").delete().eq("endpoint_hash", row.endpoint_hash);
        pushPruned++;
      }
    } catch (err: any) {
      const code = Number(err?.statusCode || 0);
      if (code === 404 || code === 410) {
        try {
          await supabase.from("push_subscriptions").delete().eq("endpoint_hash", row.endpoint_hash);
          pushPruned++;
        } catch {
          // Ignore prune failure
        }
      }
    }
  }

  return {
    pushProcessed: rows.length,
    pushFired,
    pushPruned,
  };
}

export function getServiceSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || url.includes("your-project")) return null;
  return createClient(url, key);
}
