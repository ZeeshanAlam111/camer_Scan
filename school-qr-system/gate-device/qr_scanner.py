"""
QR decoding from camera frames, plus debouncing so a card held in front of
the camera across many frames doesn't trigger a verify call every frame.
"""
import time
import logging

from pyzbar.pyzbar import decode as decode_qr

logger = logging.getLogger("gate-device.qr_scanner")


class DebouncedScanner:
    """Suppresses repeat processing of the same token within a short window."""

    def __init__(self, debounce_seconds: float = 3.0):
        self.debounce_seconds = debounce_seconds
        self._last_seen: dict[str, float] = {}

    def should_process(self, token: str) -> bool:
        now = time.time()
        last = self._last_seen.get(token)
        self._last_seen[token] = now
        if last is None:
            return True
        return (now - last) > self.debounce_seconds


def decode_frame(frame) -> list[str]:
    """Returns the raw payload string(s) of any QR codes found in this frame."""
    try:
        decoded = decode_qr(frame)
    except Exception:
        logger.exception("QR decode failed on this frame")
        return []
    return [d.data.decode("utf-8", errors="ignore") for d in decoded]
