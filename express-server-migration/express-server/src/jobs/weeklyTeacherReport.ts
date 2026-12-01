import { Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebaseAdmin";
import { sendWhatsAppTemplate } from "../notifications/whatsapp";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Report lines are joined with " | " rather than a newline. WhatsApp
 * template variables don't reliably preserve line breaks (confirmed by
 * the approved weekly_attendance_report wording, which embeds {{2}}
 * mid-sentence rather than on its own line) — see docs/whatsapp-templates.md.
 */
const LINE_SEPARATOR = " | ";

export async function sendWeeklyTeacherReports(): Promise<void> {
  const teachersSnap = await db.collection("teachers").get();

  for (const teacherDoc of teachersSnap.docs) {
    const teacher = teacherDoc.data();

    const slotsSnap = await db
      .collection("classSlots")
      .where("teacherId", "==", teacherDoc.id)
      .get();

    if (slotsSnap.empty) continue;

    const reportSections: string[] = [];

    for (const slotDoc of slotsSnap.docs) {
      const slot = slotDoc.data();

      const registeredSnap = await db
        .collection("students")
        .where("enrolledClassSlotIds", "array-contains", slotDoc.id)
        .where("isActive", "==", true)
        .get();
      const registeredCount = registeredSnap.size;

      const dayLines: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        if (d.getDay() !== slot.weekday) continue;

        const dateStr = d.toISOString().slice(0, 10);
        const attendanceSnap = await db
          .collection("attendance")
          .where("classSlotId", "==", slotDoc.id)
          .where("date", "==", dateStr)
          .get();

        dayLines.push(
          `${WEEKDAY_NAMES[d.getDay()]} (${dateStr}): ${attendanceSnap.size}/${registeredCount} present`
        );
      }

      if (dayLines.length > 0) {
        reportSections.push(`${slot.className} (${slot.startTime}-${slot.endTime})`);
        reportSections.push(...dayLines);
      }
    }

    if (reportSections.length === 0) continue;

    const reportBody = reportSections.join(LINE_SEPARATOR);

    const result = await sendWhatsAppTemplate(
      teacher.whatsappNumber,
      "weekly_attendance_report",
      "en",
      [teacher.fullName, reportBody]
    );

    await db.collection("notificationsLog").add({
      type: "teacher_weekly_report",
      recipient: teacher.whatsappNumber,
      teacherId: teacherDoc.id,
      payload: { reportBody },
      status: result.ok ? "sent" : "failed",
      sentAt: Timestamp.now(),
      error: result.error || null,
    });
  }

  console.log("weeklyTeacherReport: run complete.");
}
