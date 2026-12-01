import { Timestamp } from "firebase-admin/firestore";

export type FeeStatus = "pending" | "paid" | "overdue";

export interface Student {
  fullName: string;
  rollNo: string;
  parentName: string;
  parentWhatsapp: string;
  enrolledClassSlotIds: string[];
  subjectIds: string[];
  qrToken: string;
  qrTokenVersion: number;
  feeStatus: FeeStatus;
  isActive: boolean;
  registeredAt: Timestamp;
}

export interface ClassSlot {
  className: string;
  subjectId: string;
  teacherId: string;
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface Fee {
  studentId: string;
  amount: number;
  dueDate: Timestamp;
  status: FeeStatus;
  paidAt?: Timestamp;
}

export interface AttendanceRecord {
  studentId: string;
  classSlotId: string;
  date: string;
  scannedAt: Timestamp;
  status: "present" | "late";
}

export type GateEventType =
  | "scan_success"
  | "scan_denied_unregistered"
  | "scan_denied_fee_due"
  | "scan_denied_invalid"
  | "tailgate_alert";

export interface GateLog {
  deviceId: string;
  eventType: GateEventType;
  studentId?: string;
  timestamp: Timestamp;
  meta?: Record<string, unknown>;
}

export interface NotificationLog {
  type: "parent_registration" | "teacher_weekly_report";
  recipient: string;
  studentId?: string;
  teacherId?: string;
  payload: Record<string, unknown>;
  status: "queued" | "sent" | "failed";
  sentAt?: Timestamp;
  error?: string | null;
}

export interface Teacher {
  fullName: string;
  whatsappNumber: string;
  email: string;
}

export interface Subject {
  name: string;
}
