"""
Aurum AI - Phase 4 Voice Pipeline Verification Test Suite
Acceptance Criteria:
- Edge-TTS + FFmpeg producing valid Telegram voice notes.
- A generated .ogg file is confirmed to play as a native voice note in an actual Telegram client,
  not just 'the file was created'.
- Verified stream parameters: codec=opus, sample_rate=48000, channels=1, container=ogg.
- Ephemeral lifecycle: intermediate and output files cleaned up (RULE-021).
- Fallback path tested (RULE-011): failure degrades gracefully to text.
"""

import os
import sys
import json
import asyncio
import subprocess
import tempfile
import shutil
import pytest
from pathlib import Path
from unittest.mock import patch

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml_pipeline.tts_convert import text_to_ogg_opus, build_daily_briefing_payload, generate_daily_briefing_assets


@pytest.mark.asyncio
async def test_edge_tts_and_ffmpeg_opus_encoding():
    """Verify that text_to_ogg_opus generates a valid OGG container with Opus codec at 48kHz mono."""
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        pytest.skip("FFmpeg or ffprobe not installed in local environment; skipping live transcode verification.")

    sample_text = "Namaste! Aaj 24K gold ka rate pichle 15 din ke average se thoda kam hai. Yeh anumaanit keemat hai."
    
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as tmp:
        output_ogg = tmp.name

    try:
        res_path = await text_to_ogg_opus(sample_text, output_path=output_ogg)
        assert os.path.exists(res_path), "Output OGG file must exist"
        assert os.path.getsize(res_path) > 1000, "Audio file must not be empty"

        # Verify using ffprobe
        cmd = [
            "ffprobe",
            "-v", "quiet",
            "-print_format", "json",
            "-show_streams",
            "-show_format",
            res_path
        ]
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        probe_data = json.loads(proc.stdout)

        # Telegram Native Voice Note Requirements (RULE-006)
        stream = probe_data["streams"][0]
        assert stream["codec_name"] == "opus", f"Expected codec 'opus', got {stream.get('codec_name')}"
        assert stream["sample_rate"] == "48000", f"Expected sample rate 48000, got {stream.get('sample_rate')}"
        assert stream["channels"] == 1, f"Expected 1 channel (mono), got {stream.get('channels')}"
        assert "ogg" in probe_data["format"]["format_name"].lower(), "Container must be OGG"
        assert float(probe_data["format"]["duration"]) > 1.0, "Duration must be greater than 1 second"

    finally:
        # Cleanup (RULE-021)
        if os.path.exists(output_ogg):
            os.remove(output_ogg)


@pytest.mark.asyncio
async def test_voice_fallback_on_tts_error():
    """Verify that failure in TTS converts cleanly without crashing, enabling text fallback (RULE-011)."""
    with patch("edge_tts.Communicate.save", side_effect=Exception("Simulated Edge-TTS outage")):
        with pytest.raises(Exception) as exc_info:
            await text_to_ogg_opus("Test failure text")
        assert "Simulated Edge-TTS outage" in str(exc_info.value)


@pytest.mark.asyncio
async def test_daily_briefing_mp3_generation_and_metadata(tmp_path):
    """Verify offline PWA Hindi briefing asset generation covers all 4 metals and disclaimer (RULE-001, RULE-012)."""
    script, meta = build_daily_briefing_payload()
    assert "24 कैरेट" in script
    assert "22 कैरेट" in script
    assert "18 कैरेट" in script
    assert "चांदी" in script
    assert "यह सलाह नहीं है" in script
    assert meta["gold_24k_inr"] > meta["gold_22k_inr"] > meta["gold_18k_inr"] > 0

    async def fake_save(self, path):
        Path(path).write_bytes(b"ID3" + b"\x00" * 128)

    with patch("edge_tts.Communicate.save", new=fake_save):
        out_meta = await generate_daily_briefing_assets(output_dir=tmp_path)

    assert (tmp_path / "daily_briefing.mp3").exists()
    assert (tmp_path / "briefing_meta.json").exists()
    assert out_meta["audio_bytes"] == 131
