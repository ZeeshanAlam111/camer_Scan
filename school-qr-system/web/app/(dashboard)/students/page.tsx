"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import StatusBadge from "@/components/StatusBadge";
import StudentForm from "@/components/StudentForm";
import QrDisplayModal from "@/components/QrDisplayModal";
import StudentEditForm, { type EditableStudent } from "@/components/StudentEditForm";
import { markFeePaid, reissueQrToken } from "@/lib/api";

interface StudentRow {
  id: string; fullName: string; rollNo: string; parentName: string; parentWhatsapp: string;
  feeStatus: string; isActive: boolean; subjectIds: string[]; enrolledClassSlotIds: string[];
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reissued, setReissued] = useState<{ name: string; qrToken: string } | null>(null);
  const [editingStudent, setEditingStudent] = useState<EditableStudent | null>(null);

  useEffect(() => {
    const q = query(collection(db, "students"), orderBy("registeredAt", "desc"));
    const unsubscribe = onSnapshot(q, (snap) => {
      setStudents(snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id, fullName: data.fullName, rollNo: data.rollNo, parentName: data.parentName,
          parentWhatsapp: data.parentWhatsapp, feeStatus: data.feeStatus, isActive: data.isActive,
          subjectIds: data.subjectIds || [], enrolledClassSlotIds: data.enrolledClassSlotIds || [],
        };
      }));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  async function handleMarkPaid(studentId: string) {
    setActionError(null);
    setActioningId(studentId);
    try { await markFeePaid(studentId); }
    catch (err) { setActionError(err instanceof Error ? err.message : "Couldn't mark this fee as paid."); }
    finally { setActioningId(null); }
  }

  async function handleReissueCard(studentId: string, name: string) {
    setActionError(null);
    setActioningId(studentId);
    try {
      const result = await reissueQrToken(studentId);
      setReissued({ name, qrToken: result.qrToken });
    } catch (err) { setActionError(err instanceof Error ? err.message : "Couldn't reissue this card."); }
    finally { setActioningId(null); }
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="font-display text-3xl text-ink">Students</p>
          <p className="text-sm text-ink-muted mt-1">{students.length} registered{loading ? "…" : ""}</p>
        </div>
        <button onClick={() => setShowForm(true)} className="rounded-md bg-register text-white px-4 py-2 text-sm font-medium hover:bg-register-light">
          Register student
        </button>
      </div>

      <div className="bg-surface border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-bg text-ink-muted text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Roll no.</th>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Parent</th>
              <th className="text-left px-4 py-3 font-medium">Fee status</th>
              <th className="text-left px-4 py-3 font-medium">Card</th>
              <th className="text-left px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-t border-border">
                <td className="px-4 py-3 font-mono text-ink-muted">{s.rollNo}</td>
                <td className="px-4 py-3 font-medium">{s.fullName}</td>
                <td className="px-4 py-3 text-ink-muted">{s.parentName}</td>
                <td className="px-4 py-3"><StatusBadge status={s.feeStatus} /></td>
                <td className="px-4 py-3">
                  {s.isActive ? <span className="text-allow text-xs font-medium">Active</span> : <span className="text-deny text-xs font-medium">Revoked</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-3">
                    <button
                      onClick={() => setEditingStudent({
                        id: s.id, fullName: s.fullName, rollNo: s.rollNo, parentName: s.parentName,
                        parentWhatsapp: s.parentWhatsapp, subjectIds: s.subjectIds,
                        enrolledClassSlotIds: s.enrolledClassSlotIds, isActive: s.isActive,
                      })}
                      className="text-xs font-medium text-register hover:underline">Edit</button>
                    {s.feeStatus !== "paid" && (
                      <button onClick={() => handleMarkPaid(s.id)} disabled={actioningId === s.id}
                        className="text-xs font-medium text-allow hover:underline disabled:opacity-50">Mark paid</button>
                    )}
                    <button onClick={() => handleReissueCard(s.id, s.fullName)} disabled={actioningId === s.id}
                      className="text-xs font-medium text-register hover:underline disabled:opacity-50">Reissue card</button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && students.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">No students registered yet. Register the first one to get started.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {actionError && <p className="text-sm text-deny mt-3">{actionError}</p>}

      {showForm && <StudentForm onClose={() => setShowForm(false)} />}

      {editingStudent && (
        <StudentEditForm student={editingStudent} onClose={() => setEditingStudent(null)} onDeleted={() => setEditingStudent(null)} />
      )}

      {reissued && (
        <QrDisplayModal
          title="Card reissued"
          subtitle={`${reissued.name}\u2019s old card no longer works. Download and print this new QR code onto their replacement card.`}
          qrToken={reissued.qrToken}
          studentName={reissued.name}
          onClose={() => setReissued(null)}
        />
      )}
    </div>
  );
}
