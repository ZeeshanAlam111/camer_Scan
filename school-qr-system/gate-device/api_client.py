"""
Talks to the Firebase Cloud Functions backend (gateVerify, tailgateAlert,
uploadTailgateFrame). Falls back to the local offline queue if a request
fails, so a gate device left offline briefly doesn't drop scan events on
the floor.
"""
import base64
import logging

import requests

import config
import offline_queue

logger = logging.getLogger("gate-device.api_client")

_HEADERS = {"x-device-key": config.DEVICE_KEY, "Content-Type": "application/json"}


class GateVerifyResult:
    def __init__(self, allow: bool, reason: str = "", student_name: str = "", network_error: bool = False):
        self.allow = allow
        self.reason = reason
        self.student_name = student_name
        self.network_error = network_error


def verify_scan(qr_token: str) -> GateVerifyResult:
    payload = {"qrToken": qr_token, "deviceId": config.DEVICE_ID}
    try:
        resp = requests.post(
            config.GATE_VERIFY_URL, json=payload, headers=_HEADERS, timeout=config.REQUEST_TIMEOUT_SECONDS
        )
        resp.raise_for_status()
        data = resp.json()
        return GateVerifyResult(
            allow=bool(data.get("allow", False)),
            reason=data.get("reason", ""),
            student_name=data.get("studentName", ""),
        )
    except requests.RequestException as exc:
        logger.warning("gateVerify unreachable (%s) — queuing offline", exc)
        offline_queue.enqueue("gate_verify", payload)
        # Policy decision (config.FAIL_OPEN_ON_NETWORK_ERROR): whether a
        # student is let in when the backend can't be reached at all.
        # Fail-open avoids stranding kids outside; fail-closed is stricter
        # but risks locking everyone out during an outage. Confirm with the
        # school before deploying — see README.
        if config.FAIL_OPEN_ON_NETWORK_ERROR:
            return GateVerifyResult(allow=True, reason="network_unreachable_fail_open", network_error=True)
        return GateVerifyResult(allow=False, reason="network_unreachable_fail_closed", network_error=True)


def upload_tailgate_frame(jpeg_bytes: bytes) -> str:
    """Uploads a frame to Cloud Storage via the backend and returns a signed
    URL, or "" on any failure — a missing frame image should never block
    the tailgate alert itself from being reported."""
    payload = {
        "deviceId": config.DEVICE_ID,
        "imageBase64": base64.b64encode(jpeg_bytes).decode("ascii"),
    }
    try:
        resp = requests.post(
            config.UPLOAD_FRAME_URL, json=payload, headers=_HEADERS, timeout=config.REQUEST_TIMEOUT_SECONDS
        )
        resp.raise_for_status()
        return resp.json().get("frameUrl", "")
    except requests.RequestException as exc:
        logger.warning("Frame upload failed (%s) — reporting tailgate without an image", exc)
        return ""


def report_tailgate(people_count: int, scan_count: int, frame_url: str = "") -> None:
    payload = {
        "deviceId": config.DEVICE_ID,
        "peopleCount": people_count,
        "scanCount": scan_count,
        "frameUrl": frame_url,
    }
    try:
        resp = requests.post(
            config.TAILGATE_ALERT_URL, json=payload, headers=_HEADERS, timeout=config.REQUEST_TIMEOUT_SECONDS
        )
        resp.raise_for_status()
    except requests.RequestException as exc:
        logger.warning("tailgateAlert unreachable (%s) — queuing offline", exc)
        offline_queue.enqueue("tailgate_alert", payload)


def flush_offline_queue() -> None:
    """Call periodically (a background thread does this every 30s) to retry
    queued events once connectivity returns."""
    for event_id, kind, payload, attempts in offline_queue.pending_events():
        url = config.GATE_VERIFY_URL if kind == "gate_verify" else config.TAILGATE_ALERT_URL
        try:
            resp = requests.post(url, json=payload, headers=_HEADERS, timeout=config.REQUEST_TIMEOUT_SECONDS)
            resp.raise_for_status()
            offline_queue.remove(event_id)
        except requests.RequestException:
            new_attempts = offline_queue.increment_attempts(event_id)
            if new_attempts >= offline_queue.MAX_ATTEMPTS_BEFORE_DROP:
                logger.error("Dropping event %s (%s) after %s failed attempts", event_id, kind, new_attempts)
                offline_queue.remove(event_id)
