"""
Local durable queue for gate/tailgate events that couldn't reach the backend.
Lets the gate device keep operating during a network outage without losing
scan records — they're flushed to the Core API once connectivity returns.
"""
import sqlite3
import json
import time
from contextlib import contextmanager

from config import OFFLINE_QUEUE_DB

SCHEMA = """
CREATE TABLE IF NOT EXISTS queued_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,          -- 'gate_verify' | 'tailgate_alert'
    payload TEXT NOT NULL,       -- JSON-encoded request body
    queued_at REAL NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
);
"""

MAX_ATTEMPTS_BEFORE_DROP = 20


@contextmanager
def _conn():
    conn = sqlite3.connect(OFFLINE_QUEUE_DB)
    try:
        conn.execute(SCHEMA)
        yield conn
        conn.commit()
    finally:
        conn.close()


def enqueue(kind: str, payload: dict) -> None:
    with _conn() as conn:
        conn.execute(
            "INSERT INTO queued_events (kind, payload, queued_at) VALUES (?, ?, ?)",
            (kind, json.dumps(payload), time.time()),
        )


def pending_events(limit: int = 50):
    """Returns list of (id, kind, payload_dict, attempts)."""
    with _conn() as conn:
        cur = conn.execute(
            "SELECT id, kind, payload, attempts FROM queued_events ORDER BY id ASC LIMIT ?",
            (limit,),
        )
        rows = cur.fetchall()
    return [(row[0], row[1], json.loads(row[2]), row[3]) for row in rows]


def remove(event_id: int) -> None:
    with _conn() as conn:
        conn.execute("DELETE FROM queued_events WHERE id = ?", (event_id,))


def increment_attempts(event_id: int) -> int:
    with _conn() as conn:
        conn.execute("UPDATE queued_events SET attempts = attempts + 1 WHERE id = ?", (event_id,))
        cur = conn.execute("SELECT attempts FROM queued_events WHERE id = ?", (event_id,))
        row = cur.fetchone()
    return row[0] if row else 0


def queue_depth() -> int:
    with _conn() as conn:
        cur = conn.execute("SELECT COUNT(*) FROM queued_events")
        return cur.fetchone()[0]
