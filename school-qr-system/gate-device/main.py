"""
Entry point for the gate device. Run this on the Raspberry Pi / mini-PC
attached to the entrance camera.

    python main.py

Environment variables (see config.py for defaults):
    CORE_API_BASE_URL, GATE_DEVICE_KEY, GATE_DEVICE_ID, CAMERA_INDEX,
    PERSON_MODEL_PATH, FAIL_OPEN_ON_NETWORK_ERROR, QR_DEBOUNCE_SECONDS
"""
import logging
import threading
import time

import cv2

import config
import sounds
from qr_scanner import DebouncedScanner, decode_frame
from person_tracker import TailgateDetector
from api_client import verify_scan, report_tailgate, upload_tailgate_frame, flush_offline_queue

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s: %(message)s"
)
logger = logging.getLogger("gate-device.main")


def _offline_queue_flusher() -> None:
    while True:
        time.sleep(config.OFFLINE_QUEUE_FLUSH_INTERVAL_SECONDS)
        try:
            flush_offline_queue()
        except Exception:
            logger.exception("Error flushing offline queue")


def _draw_status(frame, allow: bool, student_name: str, reason: str) -> None:
    if allow:
        color, label = (0, 200, 0), f"ALLOW: {student_name}"
    elif reason == "already_scanned_today":
        # Not a security problem: the student was already let in earlier today.
        color, label = (0, 165, 255), f"ALREADY IN TODAY: {student_name}"
    else:
        color, label = (0, 0, 220), f"DENY: {reason}"
    cv2.putText(frame, label, (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, color, 2)


def main(headless: bool = False) -> None:
    if not config.DEVICE_KEY:
        logger.warning(
            "GATE_DEVICE_KEY is not set — gateVerify calls will be rejected as unauthorized_device"
        )

    scanner = DebouncedScanner(debounce_seconds=config.QR_DEBOUNCE_SECONDS)
    tailgate_detector = TailgateDetector(
        model_path=config.PERSON_MODEL_PATH,
        window_seconds=config.TAILGATE_WINDOW_SECONDS,
        entry_line_y_ratio=config.ENTRY_LINE_Y_RATIO,
    )

    if config.SOUND_ENABLED:
        sounds.ensure_sound_files()

    threading.Thread(target=_offline_queue_flusher, daemon=True).start()

    cap = cv2.VideoCapture(config.CAMERA_INDEX)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open camera index {config.CAMERA_INDEX}")

    last_tailgate_check = time.time()
    last_status = None

    logger.info(
        "Gate device '%s' started on camera index %s (QR debounce: %.0fs)",
        config.DEVICE_ID, config.CAMERA_INDEX, config.QR_DEBOUNCE_SECONDS,
    )

    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                logger.warning("Camera read failed, retrying in 0.5s")
                time.sleep(0.5)
                continue

            # 1. QR scanning — decode and verify any codes in this frame
            for token in decode_frame(frame):
                if not scanner.should_process(token):
                    continue
                result = verify_scan(token)
                if result.allow:
                    tailgate_detector.register_scan()
                sounds.play(sounds.cue_for(result.allow, result.network_error))
                logger.info(
                    "Scan result: allow=%s reason=%s student=%r network_error=%s",
                    result.allow, result.reason, result.student_name, result.network_error,
                )
                last_status = (result.allow, result.student_name, result.reason)

            # 2. Tailgate detection — runs every frame, checked every window
            tailgate_detector.process_frame(frame)
            if time.time() - last_tailgate_check > config.TAILGATE_WINDOW_SECONDS:
                last_tailgate_check = time.time()
                is_tailgate, people_count, scan_count = tailgate_detector.check_tailgate()
                if is_tailgate:
                    logger.warning(
                        "Suspected tailgate: %s people crossed vs %s successful scans",
                        people_count, scan_count,
                    )
                    frame_url = ""
                    encoded_ok, buffer = cv2.imencode(".jpg", frame)
                    if encoded_ok:
                        frame_url = upload_tailgate_frame(buffer.tobytes())
                    report_tailgate(people_count, scan_count, frame_url)

            # 3. Local preview (skip for headless kiosk deployments)
            if not headless:
                if last_status:
                    _draw_status(frame, *last_status)
                cv2.imshow("Gate", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
    finally:
        cap.release()
        if not headless:
            cv2.destroyAllWindows()


if __name__ == "__main__":
    import sys

    main(headless="--headless" in sys.argv)
