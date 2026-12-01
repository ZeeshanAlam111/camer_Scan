import { collection, getDocs, limit, query, updateDoc, where } from "firebase/firestore";
import { auth, db } from "./firebaseClient";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

export interface RegisterStudentInput {
  fullName: string;
  rollNo: string;
  parentName: string;
  parentWhatsapp: string;
  enrolledClassSlotIds: string[];
  subjectIds: string[];
  feeAmount: number;
  feeDueDate: string; // ISO date, e.g. "2026-09-01"
}

export interface RegisterStudentResult {
  studentId: string;
  qrToken: string;
  notificationSent: boolean;
}

export interface ReissueQrTokenResult {
  qrToken: string;
  qrTokenVersion: number;
}

/**
 * Calls the local Express backend (express-server/) instead of a Firebase
 * Cloud Function — see the top-level README for why. Sends the signed-in
 * admin's Firebase ID token as a Bearer header; the server verifies it and
 * checks the `role: admin` custom claim itself (Cloud Functions' onCall
 * used to do this automatically).
 */
async function callLocalBackend<T>(path: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You need to be signed in to do this.");
  }
  const token = await user.getIdToken();

  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export function registerStudent(input: RegisterStudentInput): Promise<RegisterStudentResult> {
  return callLocalBackend<RegisterStudentResult>("/api/registerStudent", input);
}

export function reissueQrToken(studentId: string): Promise<ReissueQrTokenResult> {
  return callLocalBackend<ReissueQrTokenResult>("/api/reissueQrToken", { studentId });
}

/**
 * Marks a student's outstanding fee as paid. This goes STRAIGHT to
 * Firestore, not through the backend — Firestore rules already grant
 * admins direct write access to `fees`. The Express server's
 * feeStatusSync watcher (a live onSnapshot listener) picks up this write
 * and syncs student.feeStatus automatically — which means the Express
 * server needs to be running for that sync to happen.
 */
export async function markFeePaid(studentId: string): Promise<void> {
  const feesQuery = query(
    collection(db, "fees"),
    where("studentId", "==", studentId),
    where("status", "in", ["pending", "overdue"]),
    limit(1)
  );
  const snap = await getDocs(feesQuery);
  if (snap.empty) {
    throw new Error("No outstanding fee found for this student.");
  }
  await updateDoc(snap.docs[0].ref, { status: "paid", paidAt: new Date() });
}
