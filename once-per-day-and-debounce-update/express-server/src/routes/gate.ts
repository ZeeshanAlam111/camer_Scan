import { Router } from "express";
import * as fs from "fs";
import * as path from "path";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebaseAdmin";
import { verifyQrToken } from "../utils/qrToken";
import { FRAMES_DIR } from "../config/paths";

export const gateRouter = Router();

function currentWeekdayAndTime(): { weekday: number; hhmm: string } {
  const now = new Date();
  return { weekday: now.getDay(), hhmm: now.toTimeString().slice(0, 5) };
}

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

async function logGateEvent(fields: Record<string, unknown>) {
  await db.collection("gateLogs").add({ timestamp: Timestamp.now(), ...fields });
}

/**
 * POST /api/gateVerify
 * Called by the gate device on every QR scan.
 *
 * Once-per-day rule: a student can only be ALLOWED through once per day.
 * A DENIED attempt (invalid card, fee overdue, etc.) does NOT count
 * against that limit — if the underlying problem is fixed (fee paid,
 * card reissued) later the same day, a retry can still succeed, and
 * that successful retry is the day's one allowed entry.
 *
 * Tracked with a single doc per student per day:
 *   dailyGateEntries/{studentId}_{YYYY-MM-DD}
 * A deterministic ID means no query and no new index is needed.
 */
gateRouter.post("/gateVerify", async (req, res) => {
  const { qrToken, deviceId } = (req.body || {}) as { qrToken?: string; deviceId?: string };
  if (!qrToken || !deviceId) {
    res.status(400).json({ allow: false, reason: "missing_fields" });
    return;
  }

  const verification = verifyQrToken(qrToken);

  if (!verification.valid || !verification.studentId) {
    await logGateEvent({
      deviceId,
      eventType: "scan_denied_invalid",
      meta: { reason: verification.reason },
    });
    res.json({ allow: false, reason: "invalid_qr" });
    return;
  }

  const studentSnap = await db.collection("students").doc(verification.studentId).get();

  if (!studentSnap.exists) {
    await logGateEvent({ deviceId, eventType: "scan_denied_unregistered" });
    res.json({ allow: false, reason: "not_registered" });
    return;
  }

  const student = studentSnap.data()!;

  if (!student.isActive || student.qrTokenVersion !== verification.version) {
    await logGateEvent({
      deviceId,
      eventType: "scan_denied_unregistered",
      studentId: studentSnap.id,
    });
    res.json({ allow: false, reason: "card_inactive_or_revoked" });
    return;
  }

  if (student.feeStatus === "overdue") {
    await logGateEvent({
      deviceId,
      eventType: "scan_denied_fee_due",
      studentId: studentSnap.id,
    });
    res.json({ allow: false, reason: "fee_overdue", studentName: student.fullName });
    return;
  }

  // The student would otherwise be allowed. Check the once-per-day limit
  // only NOW, after every denial check above, so a denied scan never
  // uses up the day's one entry.
  const dateStr = todayDateStr();
  const dailyEntryRef = db.collection("dailyGateEntries").doc(`${studentSnap.id}_${dateStr}`);
  const dailyEntrySnap = await dailyEntryRef.get();

  if (dailyEntrySnap.exists) {
    await logGateEvent({
      deviceId,
      eventType: "scan_denied_already_scanned_today",
      studentId: studentSnap.id,
    });
    res.json({
      allow: false,
      reason: "already_scanned_today",
      studentName: student.fullName,
    });
    return;
  }

  // Genuinely allowed: record the daily entry, log the scan, mark attendance.
  await dailyEntryRef.set({
    studentId: studentSnap.id,
    date: dateStr,
    scannedAt: Timestamp.now(),
    deviceId,
  });

  await logGateEvent({ deviceId, eventType: "scan_success", studentId: studentSnap.id });

  const enrolledIds: string[] = student.enrolledClassSlotIds || [];
  if (enrolledIds.length > 0) {
    const { weekday, hhmm } = currentWeekdayAndTime();
    const slotRefs = enrolledIds.map((id) => db.collection("classSlots").doc(id));
    const slotSnaps = await db.getAll(...slotRefs);

    const matchingSlot = slotSnaps.find((snap: any) => {
      if (!snap.exists) return false;
      const slot = snap.data()!;
      return slot.weekday === weekday && slot.startTime <= hhmm && hhmm <= slot.endTime;
    });

    if (matchingSlot) {
      const attendanceId = `${studentSnap.id}_${matchingSlot.id}_${dateStr}`;
      await db
        .collection("attendance")
        .doc(attendanceId)
        .set(
          {
            studentId: studentSnap.id,
            classSlotId: matchingSlot.id,
            date: dateStr,
            scannedAt: Timestamp.now(),
            status: "present",
          },
          { merge: true }
        );
    }
  }

  res.json({ allow: true, studentName: student.fullName });
});

/**
 * POST /api/tailgateAlert
 */
gateRouter.post("/tailgateAlert", async (req, res) => {
  const { deviceId, peopleCount, scanCount, frameUrl } = (req.body || {}) as {
    deviceId?: string;
    peopleCount?: number;
    scanCount?: number;
    frameUrl?: string;
  };

  if (!deviceId) {
    res.status(400).json({ ok: false, reason: "missing_deviceId" });
    return;
  }

  await logGateEvent({
    deviceId,
    eventType: "tailgate_alert",
    meta: { peopleCount, scanCount, frameUrl },
  });

  res.json({ ok: true });
});

/**
 * POST /api/uploadTailgateFrame
 * Saves the frame to a local folder (express-server/frames/) and returns
 * a URL served by express.static in index.ts.
 */
gateRouter.post("/uploadTailgateFrame", (req, res) => {
  const { deviceId, imageBase64 } = (req.body || {}) as {
    deviceId?: string;
    imageBase64?: string;
  };

  if (!deviceId || !imageBase64) {
    res.status(400).json({ ok: false, reason: "missing_fields" });
    return;
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(imageBase64, "base64");
  } catch {
    res.status(400).json({ ok: false, reason: "invalid_base64" });
    return;
  }

  const safeDeviceId = deviceId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${safeDeviceId}-${Date.now()}.jpg`;
  fs.writeFileSync(path.join(FRAMES_DIR, filename), buffer);

  const baseUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4000}`;
  res.json({ ok: true, frameUrl: `${baseUrl}/frames/${filename}` });
});
