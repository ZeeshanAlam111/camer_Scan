import { db } from "../config/firebaseAdmin";

/**
 * Replaces functions/src/triggers/syncFeeStatus.ts. Cloud Functions had a
 * Firestore trigger that fired on every `fees` write; a plain Node process
 * can do the same thing with a live onSnapshot listener — the trade-off is
 * this server has to actually be running for the sync to happen (a
 * Firestore trigger runs regardless of whether anything else is up).
 *
 * This is what keeps student.feeStatus in sync when the admin portal
 * writes directly to `fees` (e.g. the "Mark paid" button in
 * web/lib/api.ts's markFeePaid, which doesn't go through this server at
 * all — it writes straight to Firestore via the client SDK).
 */
export function startFeeStatusSync(): void {
  db.collection("fees").onSnapshot(
    (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        if (change.type === "removed") return;
        const fee = change.doc.data();
        if (!fee.studentId || !fee.status) return;

        try {
          await db.collection("students").doc(fee.studentId).update({
            feeStatus: fee.status,
          });
        } catch (err) {
          console.error(`Failed to sync feeStatus for student ${fee.studentId}:`, err);
        }
      });
    },
    (err) => {
      console.error("fees onSnapshot listener error:", err);
    }
  );

  console.log("Fee status sync listener attached (fees -> students.feeStatus).");
}
