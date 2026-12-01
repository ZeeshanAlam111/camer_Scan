"""
Tailgate detection: runs YOLOv8n person detection on each camera frame,
tracks people across frames with a lightweight centroid tracker (so the
same person isn't counted twice), and counts how many distinct people
cross the entry line in a rolling time window.

That count is compared against the number of successful QR scans reported
in the same window (via register_scan()). If more people crossed than
scanned, it's logged as a suspected tailgate for admin review — this is
advisory/logging only, not a hard lock (pair with real turnstile hardware
if you need a hard block).
"""
import time
import logging
from collections import OrderedDict

import numpy as np
from ultralytics import YOLO

logger = logging.getLogger("gate-device.person_tracker")

PERSON_CLASS_ID = 0  # COCO class id for "person"


class CentroidTracker:
    """Minimal centroid tracker: assigns a stable ID to each detected person
    across frames by nearest-centroid matching, so a single person doesn't
    get counted as multiple line-crossings."""

    def __init__(self, max_disappeared: int = 15, max_distance: int = 75):
        self.next_object_id = 0
        self.objects: "OrderedDict[int, tuple[int, int]]" = OrderedDict()
        self.disappeared: "OrderedDict[int, int]" = OrderedDict()
        self.max_disappeared = max_disappeared
        self.max_distance = max_distance

    def _register(self, centroid: tuple[int, int]) -> None:
        self.objects[self.next_object_id] = centroid
        self.disappeared[self.next_object_id] = 0
        self.next_object_id += 1

    def _deregister(self, object_id: int) -> None:
        del self.objects[object_id]
        del self.disappeared[object_id]

    def update(self, centroids: list[tuple[int, int]]) -> "OrderedDict[int, tuple[int, int]]":
        if len(centroids) == 0:
            for object_id in list(self.disappeared.keys()):
                self.disappeared[object_id] += 1
                if self.disappeared[object_id] > self.max_disappeared:
                    self._deregister(object_id)
            return self.objects

        if len(self.objects) == 0:
            for c in centroids:
                self._register(c)
            return self.objects

        object_ids = list(self.objects.keys())
        object_centroids = list(self.objects.values())

        distance_matrix = np.linalg.norm(
            np.array(object_centroids)[:, None, :] - np.array(centroids)[None, :, :], axis=2
        )

        rows = distance_matrix.min(axis=1).argsort()
        cols = distance_matrix.argmin(axis=1)[rows]

        used_rows: set[int] = set()
        used_cols: set[int] = set()

        for row, col in zip(rows, cols):
            if row in used_rows or col in used_cols:
                continue
            if distance_matrix[row, col] > self.max_distance:
                continue
            object_id = object_ids[row]
            self.objects[object_id] = centroids[col]
            self.disappeared[object_id] = 0
            used_rows.add(row)
            used_cols.add(col)

        unused_rows = set(range(len(object_centroids))) - used_rows
        for row in unused_rows:
            object_id = object_ids[row]
            self.disappeared[object_id] += 1
            if self.disappeared[object_id] > self.max_disappeared:
                self._deregister(object_id)

        unused_cols = set(range(len(centroids))) - used_cols
        for col in unused_cols:
            self._register(centroids[col])

        return self.objects


class TailgateDetector:
    def __init__(self, model_path: str, window_seconds: int = 5, entry_line_y_ratio: float = 0.5):
        self.model = YOLO(model_path)
        self.tracker = CentroidTracker()
        self.window_seconds = window_seconds
        self.entry_line_y_ratio = entry_line_y_ratio

        self._crossed_ids: set[int] = set()
        self._crossings_in_window: list[float] = []
        self._scans_in_window: list[float] = []
        self._prev_positions: dict[int, tuple[int, int]] = {}

    def register_scan(self) -> None:
        """Call this every time gateVerify returns allow=True."""
        self._scans_in_window.append(time.time())

    def process_frame(self, frame) -> None:
        height = frame.shape[0]
        entry_line_y = int(height * self.entry_line_y_ratio)

        results = self.model.predict(frame, classes=[PERSON_CLASS_ID], verbose=False)
        centroids: list[tuple[int, int]] = []
        for box in results[0].boxes.xyxy.cpu().numpy():
            x1, y1, x2, y2 = box
            centroids.append((int((x1 + x2) / 2), int((y1 + y2) / 2)))

        tracked = self.tracker.update(centroids)

        now = time.time()
        for object_id, (cx, cy) in tracked.items():
            prev = self._prev_positions.get(object_id)
            self._prev_positions[object_id] = (cx, cy)

            if prev is None or object_id in self._crossed_ids:
                continue

            crossed_downward = prev[1] < entry_line_y <= cy
            if crossed_downward:
                self._crossed_ids.add(object_id)
                self._crossings_in_window.append(now)

        self._trim_window(now)

    def _trim_window(self, now: float) -> None:
        cutoff = now - self.window_seconds
        self._crossings_in_window = [t for t in self._crossings_in_window if t > cutoff]
        self._scans_in_window = [t for t in self._scans_in_window if t > cutoff]

    def check_tailgate(self) -> tuple[bool, int, int]:
        """Returns (is_tailgate, people_crossed_count, scan_count) for the
        current rolling window."""
        now = time.time()
        self._trim_window(now)
        people_count = len(self._crossings_in_window)
        scan_count = len(self._scans_in_window)
        return people_count > scan_count, people_count, scan_count
