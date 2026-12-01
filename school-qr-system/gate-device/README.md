# Gate Device — Camera Service

Runs on the hardware at the school entrance (a Raspberry Pi 4/5 or small
mini-PC with a USB/CSI camera). Talks to the `gateVerify` and
`tailgateAlert` Cloud Functions from the backend.

## What it does

1. **QR scanning** (`qr_scanner.py`) — decodes QR codes from camera frames
   (`pyzbar`), debounced so holding a card up doesn't fire repeated verify
   calls.
2. **Gate verification** (`api_client.py`) — sends each scanned token to
   `POST /gateVerify`; the backend replies allow/deny.
3. **Tailgate detection** (`person_tracker.py`) — runs YOLOv8n person
   detection + a centroid tracker to count distinct people crossing a
   virtual line at the entrance, and compares that count to successful
   scans in the same rolling window. A mismatch is reported to
   `POST /tailgateAlert` for the admin dashboard to review — this is
   advisory logging, not a hard lock, unless paired with real turnstile
   hardware.
4. **Offline resilience** (`offline_queue.py`) — if the backend is
   unreachable, events are queued in a local SQLite file and retried every
   30s by a background thread once connectivity returns.

## Setup

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# System dependency for pyzbar (Debian/Raspberry Pi OS):
sudo apt-get install libzbar0

export CORE_API_BASE_URL="https://us-central1-your-project-id.cloudfunctions.net"
export GATE_DEVICE_KEY="<one of the keys in the backend's GATE_DEVICE_KEYS secret>"
export GATE_DEVICE_ID="GATE-ENTRANCE-1"
export CAMERA_INDEX="0"

python main.py             # with a local preview window (for setup/calibration)
python main.py --headless  # for unattended kiosk deployment
```

## Calibrating the entry line

`ENTRY_LINE_Y_RATIO` (default `0.5`, i.e. the vertical middle of the frame)
controls where the virtual "line" is that counts a person as having
entered. Adjust this per-camera based on mounting height/angle — run with
the preview window first and watch where people's centroids cross relative
to the frame.

## Fail-open vs. fail-closed

`FAIL_OPEN_ON_NETWORK_ERROR=true` (default) means: if the backend can't be
reached at all, the gate allows entry rather than locking everyone out.
Set it to `false` for a stricter fail-closed policy. **This is a decision
the school needs to make explicitly** — it's not a purely technical choice.

## Running unattended (systemd example)

```ini
# /etc/systemd/system/gate-device.service
[Unit]
Description=School Gate QR/Tailgate Service
After=network-online.target
Wants=network-online.target

[Service]
EnvironmentFile=/opt/gate-device/gate-device.env
WorkingDirectory=/opt/gate-device
ExecStart=/opt/gate-device/venv/bin/python main.py --headless
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now gate-device.service
journalctl -u gate-device -f   # tail logs
```

## Not yet built (next sprint candidates)

- Uploading a saved frame image to storage on a tailgate alert (`frameUrl`
  param exists in `report_tailgate()` but nothing populates it yet —
  needs a Firebase Storage upload step).
- A physical actuator integration (turnstile/electric lock) — right now
  this only computes allow/deny and displays it; wiring that decision to
  actual hardware (GPIO relay, etc.) is site-specific.
- Multi-camera fusion for entrances wider than one camera's field of view.
