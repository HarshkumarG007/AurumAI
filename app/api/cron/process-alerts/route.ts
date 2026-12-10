/**
 * Aurum AI - Process Alerts Cron Route
 * Invoked by GitHub Actions hourly job & daily autonomous refresh.
 * Secured via CRON_SECRET header with timing-safe comparison (CWE-208).
 */

import { NextRequest, NextResponse } from "next/server";
import { runProcessAlertsJob } from "@/agent/alerts/process_alerts_service";
import crypto from "crypto";

function safeCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function handleProcessAlerts(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") || req.headers.get("x-cron-secret");
  const providedSecret = authHeader?.replace("Bearer ", "");

  if (!safeCompare(providedSecret, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runProcessAlertsJob();
    return NextResponse.json(result);
  } catch (err) {
    console.error("Error processing alerts:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error during alert processing." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleProcessAlerts(req);
}

export async function GET(req: NextRequest) {
  return handleProcessAlerts(req);
}
