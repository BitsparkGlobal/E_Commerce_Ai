from __future__ import annotations

import importlib.util
import math
import re
import struct
from typing import Any


def _has_module(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


def voice_capabilities() -> dict[str, Any]:
    """Honest runtime availability report for local STT, TTS, VAD, and Wake Word."""
    return {
        "stt": {
            "engine": "faster-whisper",
            "local_python_installed": _has_module("faster_whisper"),
            "browser_fallback": "Web Speech API (SpeechRecognition) when supported by browser",
            "supported_languages": ["en-US", "en-PK", "ur-PK", "roman-urdu (heuristic intent)"],
        },
        "vad": {
            "engine": "silero-vad",
            "local_python_installed": _has_module("silero_vad") or _has_module("torch"),
            "browser_fallback": "Web Audio API RMS energy VAD (built-in)",
        },
        "tts": {
            "engine": "piper",
            "local_python_installed": _has_module("piper"),
            "browser_fallback": "Web Speech API (speechSynthesis) with rate/voice/cancel controls",
            "urdu_quality_note": "Local Piper Urdu voice model is not bundled; browser voice quality varies by OS.",
        },
        "wake_word": {
            "phrase": "Hey Aura",
            "engine": "openWakeWord",
            "custom_model_installed": False,
            "local_python_installed": _has_module("openwakeword"),
            "note": (
                "Custom 'Hey Aura' neural wake-word model is not installed locally. "
                "Opt-in transcript wake phrase ('Hey Aura'), orb click, Ctrl+Space, and push-to-talk are active."
            ),
        },
        "barge_in_supported": True,
        "privacy_default": "No raw microphone audio is persisted to disk or database.",
    }


def normalize_for_speech(text: str) -> str:
    """Normalizes PKR currency, SKUs, and abbreviations for natural spoken TTS."""
    out = text or ""
    out = re.sub(r"\bPKR\s*([\d,]+(?:\.\d+)?)", lambda m: f"{m.group(1)} Pakistani rupees", out)
    out = re.sub(r"\bRs\.?\s*([\d,]+(?:\.\d+)?)", lambda m: f"{m.group(1)} rupees", out)
    out = re.sub(r"\bCOD\b", "Cash on Delivery", out)
    out = re.sub(r"\bRFM\b", "R F M", out)
    out = re.sub(r"\bCLV\b", "customer lifetime value", out)
    out = re.sub(r"\bEOQ\b", "economic order quantity", out)
    out = re.sub(r"\bSKU\b", "S K U", out)
    out = re.sub(r"\s+", " ", out).strip()
    return out


def compute_pcm16_rms(pcm_bytes: bytes) -> dict[str, Any]:
    """Computes RMS energy and simple speech-activity flag for 16-bit PCM mono audio."""
    if not pcm_bytes or len(pcm_bytes) < 2:
        return {"rms": 0.0, "dbfs": -96.0, "speech_detected": False}
    count = len(pcm_bytes) // 2
    samples = struct.unpack(f"<{count}h", pcm_bytes[: count * 2])
    mean_sq = sum(s * s for s in samples) / max(count, 1)
    rms = math.sqrt(mean_sq) / 32768.0
    dbfs = round(20.0 * math.log10(max(rms, 1e-5)), 2)
    return {
        "rms": round(rms, 6),
        "dbfs": dbfs,
        "speech_detected": dbfs > -38.0,
    }
