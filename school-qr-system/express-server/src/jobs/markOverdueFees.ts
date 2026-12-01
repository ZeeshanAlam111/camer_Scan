import { Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebaseAdmin";

export async function markOverdueFees(): Promise<void> {
  const now = Timestamp.now();
  const overdueSnap = await db
    .collection("fees")
    .where("status", "==", "pending")
    .where("dueDate", "<", now)
    .get();

  if (overdueSnap.empty) {
    console.log("markOverdueFees: nothing overdue.");
    return;
  }

  const batch = db.batch();
  overdueSnap.forEach((doc) => batch.update(doc.ref, { status: "overdue" }));
  await batch.commit();
  console.log(`markOverdueFees: updated ${overdueSnap.size} fee(s) to overdue.`);
}
