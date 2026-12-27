
"""Optional Tamil synthesis using the self-hosted eSpeak NG executable."""
import subprocess
from threading import Lock

from fastapi import HTTPException

voice_lock = Lock()


def tamil_wave(text: str, speed: float) -> bytes:
    if not voice_lock.acquire(blocking=False):
        raise HTTPException(429, "Tamil synthesis is busy. Try again shortly.")

    try:
        # Slower speech for improved Tamil listening clarity.
        safe_speed = max(90, min(130, round(115 * speed)))

        wave = subprocess.run(
            [
                "espeak-ng",
                "-v", "ta",
                "-s", str(safe_speed),
                "-g", "8",
                "--stdout",
                "--stdin",
            ],
            input=text.encode("utf-8"),
            capture_output=True,
            timeout=12,
            check=True,
        ).stdout

    except (OSError, subprocess.SubprocessError) as exc:
        raise HTTPException(
            503, "Tamil synthesis is temporarily unavailable."
        ) from exc

    finally:
        voice_lock.release()

    if not wave.startswith(b"RIFF") or len(wave) > 6 * 1024 * 1024:
        raise HTTPException(422, "Use a shorter Tamil passage.")

    offset = wave.find(b"data", 12)

    if offset != -1 and offset + 8 <= len(wave):
        wave = (
            wave[:4]
            + (len(wave) - 8).to_bytes(4, "little")
            + wave[8:offset + 4]
            + (len(wave) - offset - 8).to_bytes(4, "little")
            + wave[offset + 8:]
        )

    return wave
