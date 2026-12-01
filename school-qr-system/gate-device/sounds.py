"""
Audio cues for the gate scanner: one sound for ALLOWED, one for NOT ALLOWED.

No extra packages are needed. On first start the two sounds are generated
as WAV files in gate-device/sounds/ and then played with whatever the
operating system already has:
    Windows -> winsound (built into Python)
    macOS   -> afplay   (built into macOS)
    Linux   -> paplay or aplay, if installed

To use your own recordings (for example a voice saying "Welcome" and
"Not allowed"), replace gate-device/sounds/allowed.wav and denied.wav with
your own WAV files of the same names. They are never overwritten once they
exist. To turn sound off, set SOUND_ENABLED=false before starting.
"""
import logging
import math
import os
import shutil
import struct
import subprocess
import sys
import wave

import config

logger = logging.getLogger("gate-device.sounds")

SOUNDS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sounds")
RATE = 22050


def cue_for(allow: bool, network_error: bool) -> str:
    """Which sound to play for a scan result.

    A result is only treated as a real "allowed" if the server confirmed it.
    When the scanner could not reach the server it still lets the student
    through on screen (fail-open), but nothing was checked or recorded, so
    it must not sound like a normal welcome.
    """
    return "allowed" if (allow and not network_error) else "denied"


def _tone(freq, seconds, volume=0.6, harmonics=(1.0,)):
    n = int(RATE * seconds)
    fade = int(RATE * 0.01)  # 10 ms fade in/out so there is no click
    out = []
    for i in range(n):
        env = min(1.0, i / fade, (n - 1 - i) / fade) if fade else 1.0
        t = i / RATE
        s = sum(a * math.sin(2 * math.pi * freq * (k * 2 + 1) * t)
                for k, a in enumerate(harmonics))
        out.append(volume * env * s)
    return out


def _silence(seconds):
    return [0.0] * int(RATE * seconds)


def _write_wav(path, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    scale = min(1.0, 0.9 / peak)  # never clip
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(32767 * s * scale)) for s in samples))


def _make_allowed():
    # Short rising two-note chime: G5 then D6.
    return _tone(784, 0.12) + _tone(1175, 0.20)


def _make_denied():
    # Two low buzzes. Built from odd harmonics (a square-ish wave) so they
    # are still clearly audible on small laptop speakers, which reproduce
    # very low pitches poorly.
    h = (1.0, 0.45, 0.25)
    return _tone(280, 0.20, harmonics=h) + _silence(0.07) + _tone(280, 0.20, harmonics=h)


_MAKERS = {"allowed": _make_allowed, "denied": _make_denied}


def sound_path(cue: str) -> str:
    return os.path.join(SOUNDS_DIR, cue + ".wav")


def ensure_sound_files() -> None:
    """Create any missing sound file. Existing files are left alone."""
    os.makedirs(SOUNDS_DIR, exist_ok=True)
    for cue, make in _MAKERS.items():
        path = sound_path(cue)
        if not os.path.exists(path):
            _write_wav(path, make())


def play(cue: str) -> None:
    """Play a cue without blocking the camera loop. Never raises."""
    if not config.SOUND_ENABLED:
        return
    try:
        ensure_sound_files()
        path = sound_path(cue)
        if sys.platform == "win32":
            import winsound
            winsound.PlaySound(path, winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)
        elif sys.platform == "darwin":
            subprocess.Popen(["afplay", path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            player = shutil.which("paplay") or shutil.which("aplay")
            if player:
                subprocess.Popen([player, path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                sys.stdout.write("\a")  # terminal bell as a last resort
                sys.stdout.flush()
    except Exception:
        logger.warning("Could not play the '%s' sound", cue, exc_info=True)
