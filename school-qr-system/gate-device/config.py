import os

# Points at the local Express backend (express-server/) by default —
# no Cloud Functions involved anymore. Change this if the backend ends up
# running on a different machine on the school network.
CORE_API_BASE_URL = os.environ.get("CORE_API_BASE_URL", "http://localhost:4000/api")

GATE_VERIFY_URL = f"{CORE_API_BASE_URL}/gateVerify"
TAILGATE_ALERT_URL = f"{CORE_API_BASE_URL}/tailgateAlert"
UPLOAD_FRAME_URL = f"{CORE_API_BASE_URL}/uploadTailgateFrame"

# Must match one of the comma-separated values in the Express server's
# GATE_DEVICE_KEYS (express-server/.env)
DEVICE_KEY = os.environ.get("GATE_DEVICE_KEY", "")
DEVICE_ID = os.environ.get("GATE_DEVICE_ID", "GATE-ENTRANCE-1")

CAMERA_INDEX = int(os.environ.get("CAMERA_INDEX", "0"))
PERSON_MODEL_PATH = os.environ.get("PERSON_MODEL_PATH", "yolov8n.pt")
TAILGATE_WINDOW_SECONDS = int(os.environ.get("TAILGATE_WINDOW_SECONDS", "5"))
ENTRY_LINE_Y_RATIO = float(os.environ.get("ENTRY_LINE_Y_RATIO", "0.5"))

# How long a given QR token is "remembered" after a successful scan before
# it's allowed to trigger another verify call. 3 seconds was too short —
# holding a card up for a normal few-second moment could outlast the
# window and re-trigger. 15s comfortably covers a natural "show card,
# pause, pull away" motion without needing a long deliberate wait between
# different students.
QR_DEBOUNCE_SECONDS = float(os.environ.get("QR_DEBOUNCE_SECONDS", "15"))

# Play a sound for each scan result (see sounds.py). Set SOUND_ENABLED=false to mute.
SOUND_ENABLED = os.environ.get("SOUND_ENABLED", "true").lower() == "true"

OFFLINE_QUEUE_DB = os.environ.get("OFFLINE_QUEUE_DB", "offline_queue.sqlite3")
REQUEST_TIMEOUT_SECONDS = float(os.environ.get("REQUEST_TIMEOUT_SECONDS", "3.0"))
OFFLINE_QUEUE_FLUSH_INTERVAL_SECONDS = int(os.environ.get("OFFLINE_QUEUE_FLUSH_INTERVAL_SECONDS", "30"))

# See README: change this if the school wants fail-closed instead of
# fail-open when the backend is unreachable.
FAIL_OPEN_ON_NETWORK_ERROR = os.environ.get("FAIL_OPEN_ON_NETWORK_ERROR", "true").lower() == "true"
