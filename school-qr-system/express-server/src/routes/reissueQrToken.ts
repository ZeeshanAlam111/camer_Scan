import { Router } from "express";
import { db } from "../config/firebaseAdmin";
import { generateQrToken } from "../utils/qrToken";

export const reissueQrTokenRouter = Router();

reissueQrTokenRouter.post("/reissueQrToken", async (req, res) => {
  const { studentId } = (req.body || {}) as { studentId?: string };

  if (!studentId) {
    res.status(400).json({ error: "studentId is required" });
    return;
  }

  const studentRef = db.collection("students").doc(studentId);
  const snap = await studentRef.get();
  if (!snap.exists) {
    res.status(404).json({ error: "Student not found" });
    return;
  }

  const currentVersion: number = snap.data()!.qrTokenVersion || 1;
  const newVersion = currentVersion + 1;
  const qrToken = generateQrToken(studentId, newVersion);

  await studentRef.update({ qrToken, qrTokenVersion: newVersion });

  res.json({ qrToken, qrTokenVersion: newVersion });
});
