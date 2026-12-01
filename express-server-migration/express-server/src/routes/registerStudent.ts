import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebaseAdmin";
import { generateQrToken } from "../utils/qrToken";
import { sendWhatsAppTemplate } from "../notifications/whatsapp";

export const registerStudentRouter = Router();

interface RegisterStudentInput {
  fullName: string;
  rollNo: string;
  parentName: string;
  parentWhatsapp: string;
  enrolledClassSlotIds: string[];
  subjectIds: string[];
  feeAmount: number;
  feeDueDate: string;
}

registerStudentRouter.post("/registerStudent", async (req, res) => {
  const input = req.body as RegisterStudentInput;

  if (!input?.fullName || !input?.rollNo || !input?.parentWhatsapp) {
    res.status(400).json({ error: "fullName, rollNo and parentWhatsapp are required" });
    return;
  }
  if (!Array.isArray(input.subjectIds) || input.subjectIds.length === 0) {
    res.status(400).json({ error: "At least one subject must be registered" });
    return;
  }
  if (typeof input.feeAmount !== "number" || input.feeAmount <= 0) {
    res.status(400).json({ error: "feeAmount must be a positive number" });
    return;
  }

  const studentRef = db.collection("students").doc();
  const qrToken = generateQrToken(studentRef.id, 1);

  const batch = db.batch();

  batch.set(studentRef, {
    fullName: input.fullName,
    rollNo: input.rollNo,
    parentName: input.parentName,
    parentWhatsapp: input.parentWhatsapp,
    enrolledClassSlotIds: input.enrolledClassSlotIds || [],
    subjectIds: input.subjectIds,
    qrToken,
    qrTokenVersion: 1,
    feeStatus: "pending",
    isActive: true,
    registeredAt: Timestamp.now(),
  });

  const feeRef = db.collection("fees").doc();
  batch.set(feeRef, {
    studentId: studentRef.id,
    amount: input.feeAmount,
    dueDate: Timestamp.fromDate(new Date(input.feeDueDate)),
    status: "pending",
  });

  await batch.commit();

  const result = await sendWhatsAppTemplate(
    input.parentWhatsapp,
    "student_registration_confirmation",
    "en",
    [input.parentName, input.fullName, String(input.subjectIds.length), input.feeAmount.toFixed(2)]
  );

  await db.collection("notificationsLog").add({
    type: "parent_registration",
    recipient: input.parentWhatsapp,
    studentId: studentRef.id,
    payload: { subjectCount: input.subjectIds.length, feeAmount: input.feeAmount },
    status: result.ok ? "sent" : "failed",
    sentAt: Timestamp.now(),
    error: result.error || null,
  });

  res.json({ studentId: studentRef.id, qrToken, notificationSent: result.ok });
});
