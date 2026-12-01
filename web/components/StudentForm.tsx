"use client";

import { useState, type FormEvent } from "react";
import { registerStudent } from "@/lib/api";
import { useCatalog } from "@/lib/useCatalog";
import QrDisplayModal from "./QrDisplayModal";

function toggle(list: string[], setList: (v: string[]) => void, id: string) {
  setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
}

export default function StudentForm({ onClose }: { onClose: () => void }) {
  const { subjects, classSlots, loading: loadingOptions } = useCatalog();

  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [parentName, setParentName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [feeAmount, setFeeAmount] = useState("");
  const [feeDueDate, setFeeDueDate] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [registeredName, setRegisteredName] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedSubjects.length === 0) {
      setError("Select at least one subject.");
      return;
    }
    const amount = parseFloat(feeAmount);
    if (!amount || amount <= 0) {
      setError("Enter a valid fee amount.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerStudent({
        fullName, rollNo, parentName, parentWhatsapp,
        enrolledClassSlotIds: selectedSlots,
        subjectIds: selectedSubjects,
        feeAmount: amount,
        feeDueDate,
      });
      setQrToken(result.qrToken);
      setRegisteredName(fullName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (qrToken) {
    return (
      <QrDisplayModal
        title="Student registered"
        subtitle={`${registeredName}\u2019s ID card QR code — download and print this onto their card. A confirmation message has been sent to the parent\u2019s WhatsApp.`}
        qrToken={qrToken}
        studentName={registeredName || undefined}
        onClose={onClose}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-start justify-center overflow-y-auto p-6 z-50">
      <div className="bg-surface rounded-lg border border-border max-w-lg w-full mt-10">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <p className="font-display text-xl text-ink">Register student</p>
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
              <input required value={parentName} onChange={(e) => setParentName(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Parent WhatsApp</label>
              <input required placeholder="+92300..." value={parentWhatsapp} onChange={(e) => setParentWhatsapp(e.target.value)}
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
              {!loadingOptions && subjects.length === 0 && (
                <p className="text-xs text-ink-muted">No subjects yet — add some on the Setup page first.</p>
              )}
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
              {!loadingOptions && classSlots.length === 0 && (
                <p className="text-xs text-ink-muted">No class timings yet — add some on the Setup page first.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Fee amount</label>
              <input required type="number" min="0" step="0.01" value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-muted mb-1">Fee due date</label>
              <input required type="date" value={feeDueDate} onChange={(e) => setFeeDueDate(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
            </div>
          </div>

          {error && <p className="text-sm text-deny">{error}</p>}

          <button type="submit" disabled={submitting}
            className="w-full rounded-md bg-register text-white py-2 text-sm font-medium hover:bg-register-light disabled:opacity-60">
            {submitting ? "Registering…" : "Register & generate QR"}
          </button>
        </form>
      </div>
    </div>
  );
}
