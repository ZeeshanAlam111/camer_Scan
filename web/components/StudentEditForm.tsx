"use client";

import { useState, type FormEvent } from "react";
import { collection, deleteDoc, doc, getDocs, limit, query, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { useCatalog } from "@/lib/useCatalog";

function toggle(list: string[], setList: (v: string[]) => void, id: string) {
  setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
}

export interface EditableStudent {
  id: string; fullName: string; rollNo: string; parentName: string; parentWhatsapp: string;
  subjectIds: string[]; enrolledClassSlotIds: string[]; isActive: boolean;
}

export default function StudentEditForm({
  student, onClose, onDeleted,
}: { student: EditableStudent; onClose: () => void; onDeleted: () => void; }) {
  const { subjects, classSlots, loading: loadingOptions } = useCatalog();

  const [fullName, setFullName] = useState(student.fullName);
  const [rollNo, setRollNo] = useState(student.rollNo);
  const [parentName, setParentName] = useState(student.parentName);
  const [parentWhatsapp, setParentWhatsapp] = useState(student.parentWhatsapp);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(student.subjectIds || []);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(student.enrolledClassSlotIds || []);
  const [isActive, setIsActive] = useState(student.isActive);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !rollNo.trim() || !parentWhatsapp.trim()) {
      setError("Full name, roll number, and parent WhatsApp are required.");
      return;
    }
    if (selectedSubjects.length === 0) {
      setError("Select at least one subject.");
      return;
    }
    setSubmitting(true);
    try {
      await updateDoc(doc(db, "students", student.id), {
        fullName: fullName.trim(), rollNo: rollNo.trim(), parentName: parentName.trim(),
        parentWhatsapp: parentWhatsapp.trim(), subjectIds: selectedSubjects,
        enrolledClassSlotIds: selectedSlots, isActive,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save changes. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const feesSnap = await getDocs(query(collection(db, "fees"), where("studentId", "==", student.id), limit(10)));
      await Promise.all(feesSnap.docs.map((feeDoc) => deleteDoc(feeDoc.ref)));
      await deleteDoc(doc(db, "students", student.id));
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete this student. Try again.");
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-start justify-center overflow-y-auto p-6 z-50">
      <div className="bg-surface rounded-lg border border-border max-w-lg w-full mt-10">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <p className="font-display text-xl text-ink">Edit student</p>
          <button onClick={onClose} className="text-ink-muted hover:text-ink text-sm">Close</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Full name</label>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Roll number</label>
              <input required value={rollNo} onChange={(e) => setRollNo(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Parent name</label>
              <input value={parentName} onChange={(e) => setParentName(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Parent WhatsApp</label>
              <input required value={parentWhatsapp} onChange={(e) => setParentWhatsapp(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-muted mb-1">Subjects</label>
            <div className="flex flex-wrap gap-2">
              {subjects.map((subj) => (
                <button type="button" key={subj.id} onClick={() => toggle(selectedSubjects, setSelectedSubjects, subj.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border ${selectedSubjects.includes(subj.id) ? "bg-register text-white border-register" : "border-border text-ink-muted"}`}>
                  {subj.name}
                </button>
              ))}
              {!loadingOptions && subjects.length === 0 && <p className="text-xs text-ink-muted">No subjects exist yet.</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-muted mb-1">Class timings</label>
            <div className="flex flex-wrap gap-2">
              {classSlots.map((slot) => (
                <button type="button" key={slot.id} onClick={() => toggle(selectedSlots, setSelectedSlots, slot.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border ${selectedSlots.includes(slot.id) ? "bg-register text-white border-register" : "border-border text-ink-muted"}`}>
                  {slot.className} · {slot.startTime}–{slot.endTime}
                </button>
              ))}
              {!loadingOptions && classSlots.length === 0 && <p className="text-xs text-ink-muted">No class timings exist yet.</p>}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-border text-register focus:ring-register" />
            Card active (unchecking blocks them at the gate without deleting their record)
          </label>

          {error && <p className="text-sm text-deny">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            {confirmingDelete ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-deny">Delete this student permanently?</span>
                <button type="button" onClick={handleDelete} disabled={deleting}
                  className="text-sm font-medium text-white bg-deny rounded-md px-3 py-1.5 hover:bg-deny/90 disabled:opacity-60">
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button type="button" onClick={() => setConfirmingDelete(false)} className="text-sm font-medium text-ink-muted hover:underline">Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmingDelete(true)} className="text-sm font-medium text-deny hover:underline">Delete student</button>
            )}
            <button type="submit" disabled={submitting}
              className="rounded-md bg-register text-white px-4 py-2 text-sm font-medium hover:bg-register-light disabled:opacity-60">
              {submitting ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
