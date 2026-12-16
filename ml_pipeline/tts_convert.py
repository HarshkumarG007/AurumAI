"""
Aurum AI - Voice Synthesis and FFmpeg libopus Encoding
Complies with Aurum_AI_Specification.md §3, RULE-006, RULE-011, and RULE-021.
"""

import sys
import os
import json
import asyncio
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
import edge_tts

DEFAULT_VOICE = os.getenv("DEFAULT_TTS_VOICE", "hi-IN-SwaraNeural")
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


async def synthesize_mp3(
    text: str, voice: str = DEFAULT_VOICE, output_mp3: str | None = None
) -> str:
    """Synthesizes speech cleanly to an MP3 file using Edge-TTS."""
    if output_mp3 is None:
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as mp3_file:
            mp3_path = mp3_file.name
    else:
        mp3_path = output_mp3
        Path(mp3_path).parent.mkdir(parents=True, exist_ok=True)

    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(mp3_path)
    return mp3_path


def build_daily_briefing_payload(cache_json_path: str | Path | None = None) -> tuple[str, dict]:
    """Deterministically builds the Devanagari Hindi script & rate metadata from cache.json or 2026 cycles (RULE-001)."""
    from ml_pipeline.fetch import calculate_landed_inr
    from ml_pipeline.moving_averages import compute_sma

    cache_path = Path(cache_json_path) if cache_json_path else (ROOT_DIR / "ml_pipeline" / "cache.json")
    cycles_path = ROOT_DIR / "ml_pipeline" / "data" / "yearly_2026_cycles.json"

    if cache_path.exists():
        raw = json.loads(cache_path.read_text(encoding="utf-8"))
        duty = float(os.getenv("DUTY_PCT", "0.15"))
        gst = float(os.getenv("GST_PCT", "0.03"))
        gold_spot = float(raw["gold_spot_usd"])
        silver_spot = float(raw["silver_spot_usd"])
        fx_rate = float(raw["fx_rate"])

        g24 = round(calculate_landed_inr(gold_spot, fx_rate, duty, gst, 10.0), 2)
        g22 = round(g24 * (22.0 / 24.0), 2)
        g18 = round(g24 * (18.0 / 24.0), 2)
        silver_10g = round(calculate_landed_inr(silver_spot, fx_rate, duty, gst, 10.0), 2)
        silver_1kg = round(silver_10g * 100.0, 2)

        gold_hist = raw.get("gold_history_usd") or []
        fx_hist = raw.get("fx_history") or [fx_rate]
        n = min(len(gold_hist), len(fx_hist))
        inr_series = [calculate_landed_inr(float(gold_hist[i]), float(fx_hist[i]), duty, gst, 10.0) for i in range(n)]
        ma15 = compute_sma(inr_series, 15) if len(inr_series) >= 15 else None
        fetched_at = raw.get("fetched_at")
    elif cycles_path.exists():
        cyc = json.loads(cycles_path.read_text(encoding="utf-8"))
        meta_c = cyc["metadata"]
        g24 = round(float(meta_c["latest_gold_24k_inr"]), 2)
        g22 = round(float(meta_c["latest_gold_22k_inr"]), 2)
        g18 = round(float(meta_c["latest_gold_18k_inr"]), 2)
        silver_10g = round(float(meta_c["latest_silver_10g_inr"]), 2)
        silver_1kg = round(float(meta_c["latest_silver_1kg_inr"]), 2)
        recent = [float(s["gold_24k_inr"]) for s in (cyc.get("recent_sessions") or []) if "gold_24k_inr" in s]
        ma15 = compute_sma(recent, min(15, len(recent))) if recent else None
        fetched_at = meta_c.get("end_date")
    else:
        raise FileNotFoundError("Neither ml_pipeline/cache.json nor yearly_2026_cycles.json exists")

    if ma15 is not None:
        rel_phrase = "थोड़ा कम" if g24 < ma15 else "थोड़ा ज्यादा"
        ma_sentence = f"यह पिछले 15 दिन के औसत {round(ma15)} रुपये से {rel_phrase} है। "
    else:
        ma_sentence = ""

    script = (
        f"नमस्ते! मैं औरम एआई हूँ। "
        f"ताजा अनुमानित भाव इस प्रकार हैं: "
        f"24 कैरेट सोना {round(g24)} रुपये प्रति 10 ग्राम, "
        f"22 कैरेट हॉलमार्क सोना {round(g22)} रुपये, "
        f"18 कैरेट सोना {round(g18)} रुपये, "
        f"और चांदी {round(silver_10g)} रुपये प्रति 10 ग्राम, या {round(silver_1kg)} रुपये प्रति किलो है। "
        f"{ma_sentence}"
        f"यह अनुमानित कीमत है, स्थानीय दुकानदार से अलग हो सकती है, यह सलाह नहीं है।"
    )

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "fetched_at": fetched_at,
        "voice": DEFAULT_VOICE,
        "gold_24k_inr": g24,
        "ex_gst_24k_inr": round((g24 / (1.0 + duty + gst)) * (1.0 + duty), 2),
        "gold_22k_inr": g22,
        "gold_18k_inr": g18,
        "silver_10g_inr": silver_10g,
        "silver_1kg_inr": silver_1kg,
        "ma15_24k_inr": round(ma15, 2) if ma15 is not None else None,
        "script_hindi": script,
        "audio_url": "/audio/daily_briefing.mp3",
    }
    return script, meta


async def generate_daily_briefing_assets(
    cache_json_path: str | Path | None = None,
    output_dir: str | Path | None = None,
    voice: str = DEFAULT_VOICE,
) -> dict:
    """Synthesizes studio MP3 audio + metadata JSON for PWA offline elder playback."""
    out_dir = Path(output_dir) if output_dir else (ROOT_DIR / "public" / "audio")
    out_dir.mkdir(parents=True, exist_ok=True)
    script, meta = build_daily_briefing_payload(cache_json_path)
    mp3_path = out_dir / "daily_briefing.mp3"
    await synthesize_mp3(script, voice=voice, output_mp3=str(mp3_path))
    meta["voice"] = voice
    meta["audio_bytes"] = mp3_path.stat().st_size
    (out_dir / "briefing_meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    return meta


async def text_to_ogg_opus(text: str, voice: str = DEFAULT_VOICE, output_path: str = None) -> str:
    """
    Synthesizes speech using edge-tts (MP3), then converts using FFmpeg into
    an OGG container with Opus codec (48kHz, mono, 24kbps) for native Telegram sendVoice rendering.
    Enforces ephemeral lifecycle: returns path to ogg, caller is responsible for deleting (RULE-021).
    """
    mp3_path = await synthesize_mp3(text, voice=voice)

    if output_path is None:
        ogg_file = tempfile.NamedTemporaryFile(suffix=".ogg", delete=False)
        ogg_path = ogg_file.name
        ogg_file.close()
    else:
        ogg_path = output_path

    try:
        # Convert to OGG Opus via FFmpeg (RULE-006)
        cmd = [
            "ffmpeg",
            "-y",
            "-i", mp3_path,
            "-c:a", "libopus",
            "-b:a", "24k",
            "-ar", "48000",
            "-ac", "1",
            ogg_path
        ]
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
        return ogg_path

    finally:
        # Cleanup intermediate MP3 immediately (RULE-021)
        if os.path.exists(mp3_path):
            try:
                os.remove(mp3_path)
            except OSError:
                pass


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "--daily-briefing":
        try:
            res_meta = asyncio.run(generate_daily_briefing_assets())
            print(f"Generated daily PWA audio briefing ({res_meta['audio_bytes']} bytes)")
        except Exception as exc:
            print(f"[WARN] Daily audio generation skipped cleanly (RULE-011): {exc}")
        sys.exit(0)

    if len(sys.argv) < 2:
        print("Usage: python tts_convert.py <text> [output_file.ogg] | --daily-briefing")
        sys.exit(1)

    text_input = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "output.ogg"

    res = asyncio.run(text_to_ogg_opus(text_input, output_path=out))
    print(f"Generated OGG Opus audio: {res}")
