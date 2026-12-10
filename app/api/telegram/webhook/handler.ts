/**
 * Aurum AI - Telegram Update Handler
 * Processes text, slash commands (/rates, /shocks, /2026, /alerts), and ephemeral voice messages.
 */

import { runAurumAgent, transcribeTelegramVoiceAudio } from "@/agent/gemini_agent";
import { checkRateLimit } from "@/agent/utils/rate_limit";
import {
  getMarketSnapshot,
  getMarketVolatilityAndExtremes,
  updateShockPreferences,
} from "@/agent/tools/market_tools";
import { ensureDisclaimer } from "@/agent/utils/disclaimer";
import { formatIndianCurrency } from "@/agent/utils/markdown";
import {
  sendTelegramTextMessage,
  sendTelegramVoiceNote,
  logInteraction,
} from "@/agent/telegram/sender";
import { generateOggVoiceNote } from "@/agent/tts/voice_pipeline";
import { createClient } from "@supabase/supabase-js";

async function recordUserActivity(chatId: number | string) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes("your-project")) return;
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    await supabase.from("users").upsert(
      {
        chat_id: Number(chatId),
        preferred_metal: "gold_24k",
      },
      { onConflict: "chat_id", ignoreDuplicates: true }
    );
  } catch {
    // Non-blocking background registration
  }
}

/**
 * Downloads a Telegram voice file strictly into memory (zero disk storage per RULE-021).
 */
async function downloadTelegramVoiceInMemory(
  fileId: string
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken || botToken.startsWith("mock_") || botToken.includes("your-")) {
    return null;
  }
  try {
    const metaResp = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!metaResp.ok) return null;
    const metaJson = await metaResp.json();
    const filePath = metaJson?.result?.file_path;
    if (!filePath) return null;

    const fileResp = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!fileResp.ok) return null;
    const arr = new Uint8Array(await fileResp.arrayBuffer());
    return { bytes: arr, mimeType: "audio/ogg" };
  } catch (err) {
    console.warn("Failed to download Telegram voice in memory:", err);
    return null;
  }
}

async function handleSlashCommands(
  chatId: number | string,
  trimmedText: string,
  sendText: (chatId: number | string, text: string, forceDisclaimer?: boolean) => Promise<boolean>
): Promise<boolean> {
  const lower = trimmedText.toLowerCase();

  if (lower === "/start") {
    const greeting =
      "Namaste! Main Aurum AI hoon. Main aapke parivaar ke liye sona aur chandi ke taaza bhav, sudden falls/rises aur pichle dino ke daam ka factual hisaab laata hoon.\n\n" +
      "Aap mujhse text ya voice note bhej kar pooch sakte hain:\n" +
      "• /rates — 24K, 22K, 18K Gold aur Silver ke taaza bhav\n" +
      "• /shocks ya /2026 — Aaj ka 1D move, 2026 High/Low aur sudden shocks\n" +
      "• /alerts pause | resume — Sudden market shock alerts chalu/band karein\n" +
      "• /shock_threshold 2.0 — Apni pasand ka daily % alert threshold set karein";
    await sendText(chatId, greeting, false);
    await recordUserActivity(chatId);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", greeting);
    return true;
  }

  if (lower === "/rates") {
    const [g24, g22, g18, silver] = await Promise.all([
      getMarketSnapshot("gold_24k"),
      getMarketSnapshot("gold_22k"),
      getMarketSnapshot("gold_18k"),
      getMarketSnapshot("silver"),
    ]);
    const fmtDelta = (d?: number | null) =>
      d !== null && d !== undefined ? ` (${d > 0 ? "+" : ""}${d}% 1D)` : "";
    const msg = ensureDisclaimer(
      `Namaste! Aaj ke anumaanit landed rates (15% Duty + 3% GST samet):\n\n` +
        `• 24K Gold (10g): ${formatIndianCurrency(g24.price_inr)}${fmtDelta(g24.change_1d_pct)}\n` +
        `• 22K Gold (10g): ${formatIndianCurrency(g22.price_inr)}${fmtDelta(g22.change_1d_pct)}\n` +
        `• 18K Gold (10g): ${formatIndianCurrency(g18.price_inr)}${fmtDelta(g18.change_1d_pct)}\n` +
        `• 999 Silver (10g): ${formatIndianCurrency(silver.price_inr)}${fmtDelta(silver.change_1d_pct)}`,
      true
    );
    await sendText(chatId, msg, true);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", msg);
    return true;
  }

  if (lower === "/shocks" || lower === "/2026") {
    const [goldVol, silverVol] = await Promise.all([
      getMarketVolatilityAndExtremes("gold_24k"),
      getMarketVolatilityAndExtremes("silver"),
    ]);
    const shockList = goldVol.recent_shocks
      .slice(0, 3)
      .map(
        (s) =>
          `• ${s.date}: ${s.asset} (${s.gold_1d_pct > 0 ? "+" : ""}${s.gold_1d_pct}% Gold / ${s.silver_1d_pct > 0 ? "+" : ""}${s.silver_1d_pct}% Silver)`
      )
      .join("\n");

    const msg = ensureDisclaimer(
      `Namaste! 2026 Market Extremes & Sudden Shocks (${goldVol.year_end_date}):\n\n` +
        `• 24K Gold (10g): ${formatIndianCurrency(goldVol.current_price_inr)} | Status: ${goldVol.shock_status} | Regime: ${goldVol.regime_label}\n` +
        `  2026 High Close: ${formatIndianCurrency(goldVol.peak_close_inr)} (${goldVol.peak_close_date})\n` +
        `  2026 Low Close: ${formatIndianCurrency(goldVol.trough_close_inr)} (${goldVol.trough_close_date})\n\n` +
        `• Silver (1 KG): ${formatIndianCurrency(silverVol.current_price_inr)} | Status: ${silverVol.shock_status}\n` +
        `  Recent High-Volatility Sessions:\n${shockList}`,
      true
    );
    await sendText(chatId, msg, true);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", msg);
    return true;
  }

  if (lower === "/alerts pause" || lower === "/alerts off") {
    await updateShockPreferences(chatId, false);
    const msg = "Namaste! Aapke sudden market shock alerts pause kar diye gaye hain. Dobara chalu karne ke liye /alerts resume bhejein.";
    await sendText(chatId, msg, false);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", msg);
    return true;
  }

  if (lower === "/alerts resume" || lower === "/alerts on") {
    await updateShockPreferences(chatId, true);
    const msg = "Namaste! Aapke sudden rise aur sudden fall market alerts dobara active kar diye gaye hain.";
    await sendText(chatId, msg, false);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", msg);
    return true;
  }

  if (lower.startsWith("/shock_threshold")) {
    const parts = trimmedText.split(/\s+/);
    const pctVal = Number(parts[1]);
    if (!Number.isFinite(pctVal) || pctVal < 0.5 || pctVal > 15.0) {
      const helpMsg = "Kripya 0.5 se 15.0 ke beech valid percentage dein (udaaharan: /shock_threshold 2.0).";
      await sendText(chatId, helpMsg, false);
      return true;
    }
    const updated = await updateShockPreferences(chatId, true, pctVal);
    const msg = `Namaste! Aapka custom sudden market move threshold ±${updated.custom_shock_pct}% par set ho gaya hai aur alerts active hain.`;
    await sendText(chatId, msg, false);
    await logInteraction(chatId, "incoming_text", trimmedText);
    await logInteraction(chatId, "outgoing_text", msg);
    return true;
  }

  return false;
}

export interface HandleTelegramDeps {
  voiceDownloader?: (fileId: string) => Promise<{ bytes: Uint8Array; mimeType: string } | null>;
  voiceTranscriber?: (bytes: Uint8Array, mimeType: string) => Promise<string | null>;
  customSendText?: (chatId: number | string, text: string, forceDisclaimer?: boolean) => Promise<boolean>;
}

export async function handleTelegramUpdate(update: any, deps: HandleTelegramDeps = {}) {
  const message = update?.message || update?.edited_message;
  if (!message || !message.chat) return;

  const chatId = message.chat.id;
  const sendText = deps.customSendText || sendTelegramTextMessage;
  let userText = (message.text || message.caption || "").trim();
  const isIncomingVoice = Boolean(message.voice?.file_id && !userText);

  if (userText.startsWith("/")) {
    const handled = await handleSlashCommands(chatId, userText, sendText);
    if (handled) return;
  }

  // RULE-020: Rate limit per chat_id before invoking Gemini (applies cleanly to both text & voice notes)
  const rateLimitStatus = checkRateLimit(chatId);
  if (!rateLimitStatus.allowed) {
    const fallbackMessage = "Mujhe abhi thoda time lagega, ek minute mein bataata hoon.";
    await sendText(chatId, fallbackMessage, false);
    return;
  }

  if (isIncomingVoice) {
    const downloadFn = deps.voiceDownloader || downloadTelegramVoiceInMemory;
    const transcribeFn = deps.voiceTranscriber || transcribeTelegramVoiceAudio;
    const audioPayload = await downloadFn(message.voice.file_id);
    if (audioPayload) {
      const transcript = await transcribeFn(audioPayload.bytes, audioPayload.mimeType);
      if (transcript) {
        userText = transcript;
      }
    }

    if (!userText) {
      const fallbackVoiceMsg =
        "Namaste! Mujhe aapka voice message mila, par shayad awaz saaf samajh nahi aayi. Kripya ek baar chhota message likh kar ya /rates likh kar bhejein!";
      await sendText(chatId, fallbackVoiceMsg, false);
      await logInteraction(chatId, "incoming_voice", "[untranscribed_voice]");
      await logInteraction(chatId, "outgoing_text", fallbackVoiceMsg);
      return;
    }
    await logInteraction(chatId, "incoming_voice", userText);
  } else {
    await logInteraction(chatId, "incoming_text", userText);
  }

  // Invoke LLM Agent with resolved text or transcribed voice question
  const agentResponse = await runAurumAgent(userText, chatId);

  const shouldSendVoiceReply =
    isIncomingVoice ||
    agentResponse.toolsCalled.includes("get_market_snapshot") ||
    agentResponse.toolsCalled.includes("get_market_volatility_and_extremes") ||
    userText.toLowerCase().includes("bhav") ||
    userText.toLowerCase().includes("rate") ||
    userText.toLowerCase().includes("sochna");

  let voiceSent = false;
  if (shouldSendVoiceReply) {
    const voiceResult = await generateOggVoiceNote(agentResponse.text);
    if (voiceResult) {
      try {
        voiceSent = await sendTelegramVoiceNote(chatId, voiceResult.oggPath, agentResponse.text);
      } finally {
        // RULE-021: Ephemeral lifecycle - delete audio file immediately after dispatch
        voiceResult.cleanup();
      }
    }
  }

  // RULE-011: If voice was not sent (or TTS failed), fall back to text message
  if (!voiceSent) {
    await sendText(chatId, agentResponse.text, false);
    await logInteraction(chatId, "outgoing_text", agentResponse.text, agentResponse.modelUsed, false);
  } else {
    await logInteraction(chatId, "outgoing_voice", agentResponse.text, agentResponse.modelUsed, true);
  }
}
