import { NextResponse } from "next/server";
import { getVapidConfig } from "@/agent/alerts/push_service";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getVapidConfig();
  return NextResponse.json({
    ok: true,
    enabled: cfg.enabled,
    publicKey: cfg.publicKey,
  });
}
