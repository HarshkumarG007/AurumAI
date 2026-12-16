import { NextRequest, NextResponse } from "next/server";
import {
  getServiceSupabaseClient,
  hashPushEndpoint,
  validatePushRequest,
} from "@/agent/alerts/push_service";
import { checkRateLimit } from "@/agent/utils/rate_limit";

export const dynamic = "force-dynamic";

function extractClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown_push_client"
  );
}

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req);
  const rl = checkRateLimit(`push_sub:${ip}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many subscription requests. Please wait a minute." },
      { status: 429 }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const check = validatePushRequest(body);
  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
  }

  const v = check.data;
  const supabase = getServiceSupabaseClient();

  if (!supabase) {
    return NextResponse.json({
      ok: true,
      mode: "SANDBOX_SIMULATION",
      message: "Push subscription validated cleanly (local sandbox mode).",
      subscription_config: {
        preferred_metal: v.preferredMetal,
        target_price_inr: v.targetPriceInr,
        shock_alerts_enabled: v.shockAlertsEnabled,
        custom_shock_pct: v.customShockPct ?? 1.5,
      },
    });
  }

  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        endpoint_hash: v.endpointHash,
        endpoint: v.endpoint,
        p256dh: v.p256dh,
        auth: v.auth,
        preferred_metal: v.preferredMetal,
        target_price_inr: v.targetPriceInr,
        shock_alerts_enabled: v.shockAlertsEnabled,
        custom_shock_pct: v.customShockPct,
        updated_at: nowIso,
      },
      { onConflict: "endpoint_hash" }
    );

    if (error) {
      return NextResponse.json({
        ok: true,
        mode: "LOCAL_BROWSER_ONLY",
        message: "Browser push subscription armed locally; run 20261216_push_subscriptions.sql on Supabase to activate cloud fanout.",
        subscription_config: {
          preferred_metal: v.preferredMetal,
          target_price_inr: v.targetPriceInr,
          shock_alerts_enabled: v.shockAlertsEnabled,
          custom_shock_pct: v.customShockPct ?? 1.5,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "CLOUD_VAPID_ACTIVE",
      message: "Phone lock-screen shock alerts are now active via encrypted VAPID Web Push!",
      subscription_config: {
        preferred_metal: v.preferredMetal,
        target_price_inr: v.targetPriceInr,
        shock_alerts_enabled: v.shockAlertsEnabled,
        custom_shock_pct: v.customShockPct ?? 1.5,
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to save push subscription." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const ip = extractClientIp(req);
  const rl = checkRateLimit(`push_unsub:${ip}`);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: "Rate limit exceeded." }, { status: 429 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== "https:") throw new Error("https required");
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid endpoint URL." }, { status: 400 });
  }

  const supabase = getServiceSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, removed: false, mode: "SANDBOX_SIMULATION" });
  }

  try {
    const endpointHash = hashPushEndpoint(endpoint);
    await supabase.from("push_subscriptions").delete().eq("endpoint_hash", endpointHash);
    return NextResponse.json({ ok: true, removed: true });
  } catch {
    return NextResponse.json({ ok: true, removed: false });
  }
}
