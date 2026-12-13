/**
 * Aurum AI - Stateless + Replay-Guarded One-Time Telegram OTP Linker
 * Binds web alert saves to a verified Telegram chat_id using HMAC-SHA256 + timingSafeEqual.
 */

import crypto from "crypto";
import { checkEndpointRateLimit } from "./rate_limit";

const OTP_BUCKET_MS = 5 * 60 * 1000; // 5-minute HMAC rotation (valid 5-10 minutes across [b, b-1])
const MAX_CONSUMED_OTPS = 5000;
const consumedOtps = new Set<string>();

function getOtpSigningSecret(): string {
  return (
    process.env.TELEGRAM_SECRET_TOKEN ||
    process.env.CRON_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "aurum-dev-ephemeral-otp-secret"
  );
}

function computeBucketOtp(chatId: number | string, bucket: number): string {
  const hmac = crypto
    .createHmac("sha256", getOtpSigningSecret())
    .update(`aurum-weblink:${String(chatId).trim()}:${bucket}`)
    .digest();
  const num = hmac.readUInt32BE(0) % 1_000_000;
  return String(num).padStart(6, "0");
}

function safeEqualOtp(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function recordConsumedKey(key: string) {
  if (consumedOtps.size >= MAX_CONSUMED_OTPS) {
    const oldest = consumedOtps.values().next().value;
    if (oldest) consumedOtps.delete(oldest);
  }
  consumedOtps.add(key);
}

/**
 * Generates a deterministic 6-digit OTP bound to the authenticated Telegram chat_id.
 */
export function generateWebLinkOtp(
  chatId: number | string,
  nowMs: number = Date.now()
): { otp: string; expiresInMinutes: number } {
  const bucket = Math.floor(nowMs / OTP_BUCKET_MS);
  const otp = computeBucketOtp(chatId, bucket);
  return { otp, expiresInMinutes: 10 };
}

/**
 * Verifies a user-submitted 6-digit OTP against current & previous 5-min buckets
 * with CWE-208 timing-safe comparison, brute-force rate limiting, and one-time consumption.
 */
export function verifyAndConsumeWebLinkOtp(
  chatId: number | string,
  submittedOtp: string,
  nowMs: number = Date.now()
): { valid: boolean; reason?: string; retryAfterSeconds?: number } {
  const cleanOtp = String(submittedOtp || "").trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { valid: false, reason: "invalid_format" };
  }

  const attemptLimit = checkEndpointRateLimit(`otp-verify:${String(chatId).trim()}`, 5, 900);
  if (!attemptLimit.allowed) {
    return {
      valid: false,
      reason: "locked_too_many_attempts",
      retryAfterSeconds: attemptLimit.retryAfterSeconds,
    };
  }

  const currentBucket = Math.floor(nowMs / OTP_BUCKET_MS);
  const candidateBuckets = [currentBucket, currentBucket - 1];

  for (const bucket of candidateBuckets) {
    const expected = computeBucketOtp(chatId, bucket);
    if (safeEqualOtp(cleanOtp, expected)) {
      const consumeKey = `${String(chatId).trim()}:${bucket}:${cleanOtp}`;
      if (consumedOtps.has(consumeKey)) {
        return { valid: false, reason: "already_used" };
      }
      recordConsumedKey(consumeKey);
      return { valid: true };
    }
  }

  return { valid: false, reason: "mismatch_or_expired" };
}
