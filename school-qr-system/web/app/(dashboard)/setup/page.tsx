"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

interface SubjectRow { id: string; name: string; }
interface TeacherRow { id: string; fullName: string; whatsappNumber: string; email: string; }
interface ClassSlotRow { id: string; className: string; subjectId: string; teacherId: string; weekday: number; startTime: string; endTime: string; }

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SetupPage() {
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [slots, setSlots] = useState<ClassSlotRow[]>([]);

  const [subjectName, setSubjectName] = useState("");
  const [subjectSubmitting, setSubjectSubmitting] = useState(false);

  const [teacherName, setTeacherName] = useState("");
  const [teacherWhatsapp, setTeacherWhatsapp] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherSubmitting, setTeacherSubmitting] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);

  const [className, setClassName] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [weekday, setWeekday] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [slotSubmitting, setSlotSubmitting] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);

  useEffect(() => {
    const unsubSubjects = onSnapshot(query(collection(db, "subjects"), orderBy("name")), (snap) => {
      setSubjects(snap.docs.map((d) => ({ id: d.id, name: d.data().name })));
    });
    const unsubTeachers = onSnapshot(query(collection(db, "teachers"), orderBy("fullName")), (snap) => {
      setTeachers(snap.docs.map((d) => ({ id: d.id, fullName: d.data().fullName, whatsappNumber: d.data().whatsappNumber, email: d.data().email || "" })));
    });
    const unsubSlots = onSnapshot(collection(db, "classSlots"), (snap) => {
      setSlots(snap.docs.map((d) => {
        const data = d.data();
        return { id: d.id, className: data.className, subjectId: data.subjectId, teacherId: data.teacherId, weekday: data.weekday, startTime: data.startTime, endTime: data.endTime };
      }));
    });
    return () => { unsubSubjects(); unsubTeachers(); unsubSlots(); };
  }, []);

  async function handleAddSubject(e: FormEvent) {
    e.preventDefault();
    if (!subjectName.trim()) return;
    setSubjectSubmitting(true);
    try {
      await addDoc(collection(db, "subjects"), { name: subjectName.trim() });
      setSubjectName("");
    } finally { setSubjectSubmitting(false); }
  }

  async function handleAddTeacher(e: FormEvent) {
    e.preventDefault();
    setTeacherError(null);
    if (!teacherName.trim() || !teacherWhatsapp.trim()) {
      setTeacherError("Name and WhatsApp number are both required — this is the number the weekly attendance report is sent to.");
      return;
    }
    setTeacherSubmitting(true);
    try {
      await addDoc(collection(db, "teachers"), { fullName: teacherName.trim(), whatsappNumber: teacherWhatsapp.trim(), email: teacherEmail.trim() });
      setTeacherName(""); setTeacherWhatsapp(""); setTeacherEmail("");
    } finally { setTeacherSubmitting(false); }
  }

  async function handleAddSlot(e: FormEvent) {
    e.preventDefault();
    setSlotError(null);
    if (!className.trim() || !subjectId || !teacherId) {
      setSlotError("Class name, subject, and teacher are all required.");
      return;
    }
    setSlotSubmitting(true);
    try {
      await addDoc(collection(db, "classSlots"), { className: className.trim(), subjectId, teacherId, weekday: parseInt(weekday, 10), startTime, endTime });
      setClassName("");
    } finally { setSlotSubmitting(false); }
  }

  async function handleDeleteSlot(id: string) { await deleteDoc(doc(db, "classSlots", id)); }
  async function handleDeleteSubject(id: string) { await deleteDoc(doc(db, "subjects", id)); }
  async function handleDeleteTeacher(id: string) {
    const stillInUse = slots.some((s) => s.teacherId === id);
    if (stillInUse) {
      alert("This teacher is assigned to one or more class timings — remove those first, or their weekly report will have nowhere to send to.");
      return;
    }
    await deleteDoc(doc(db, "teachers", id));
  }

  function teacherName_(id: string): string { return teachers.find((t) => t.id === id)?.fullName || "(unknown teacher)"; }
  function subjectName_(id: string): string { return subjects.find((s) => s.id === id)?.name || "(unknown subject)"; }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-10">
      <div>
        <p className="font-display text-3xl text-ink">Setup</p>
        <p className="text-sm text-ink-muted mt-1">Teachers, subjects, and class timings — the registration form and weekly reports pull from here.</p>
      </div>

      <section>
        <p className="font-display text-xl text-ink mb-1">Teachers</p>
        <p className="text-xs text-ink-muted mb-3">The WhatsApp number here is where the weekly attendance report gets sent.</p>
        <form onSubmit={handleAddTeacher} className="grid grid-cols-2 gap-3 mb-4">
          <input value={teacherName} onChange={(e) => setTeacherName(e.target.value)} placeholder="Teacher's full name"
            className="col-span-2 rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
          <input value={teacherWhatsapp} onChange={(e) => setTeacherWhatsapp(e.target.value)} placeholder="WhatsApp number, e.g. +92300..."
            className="rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
          <input value={teacherEmail} onChange={(e) => setTeacherEmail(e.target.value)} placeholder="Email (optional)"
            className="rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
          {teacherError && <p className="col-span-2 text-sm text-deny">{teacherError}</p>}
          <button type="submit" disabled={teacherSubmitting}
            className="col-span-2 rounded-md bg-register text-white py-2 text-sm font-medium hover:bg-register-light disabled:opacity-60">Add teacher</button>
        </form>
        <div className="bg-surface border border-border rounded-lg divide-y divide-border">
          {teachers.map((t) => (
            <div key={t.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{t.fullName}</p>
                <p className="text-ink-muted font-mono text-xs">{t.whatsappNumber}{t.email ? ` · ${t.email}` : ""}</p>
              </div>
              <button onClick={() => handleDeleteTeacher(t.id)} className="text-xs font-medium text-deny hover:underline">Remove</button>
            </div>
          ))}
          {teachers.length === 0 && <div className="px-4 py-8 text-center text-ink-muted text-sm">No teachers yet — add one above.</div>}
        </div>
      </section>

      <section>
        <p className="font-display text-xl text-ink mb-3">Subjects</p>
        <form onSubmit={handleAddSubject} className="flex gap-2 mb-4">
          <input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="e.g. Mathematics"
            className="flex-1 rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
          <button type="submit" disabled={subjectSubmitting}
            className="rounded-md bg-register text-white px-4 py-2 text-sm font-medium hover:bg-register-light disabled:opacity-60">Add</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs">
              {s.name}
              <button onClick={() => handleDeleteSubject(s.id)} className="text-ink-muted hover:text-deny" aria-label={`Remove ${s.name}`}>×</button>
            </span>
          ))}
          {subjects.length === 0 && <p className="text-xs text-ink-muted">No subjects yet — add one above.</p>}
        </div>
      </section>

      <section>
        <p className="font-display text-xl text-ink mb-3">Class timings</p>
        <form onSubmit={handleAddSlot} className="grid grid-cols-2 gap-3 mb-4">
          <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Class name, e.g. Grade 8 - Section A"
            className="col-span-2 rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register" />
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}
            className="rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register">
            <option value="">Select subject…</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}
            className="rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register">
            <option value="">Select teacher…</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
          <select value={weekday} onChange={(e) => setWeekday(e.target.value)}
            className="rounded-md border border-border px-3 py-2 text-sm focus:border-register focus:ring-1 focus:ring-register">
            {WEEKDAYS.map((day, idx) => <option key={day} value={idx}>{day}</option>)}
          </select>
          <div className="flex gap-2">
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)}
              className="flex-1 rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)}
              className="flex-1 rounded-md border border-border px-3 py-2 text-sm font-mono focus:border-register focus:ring-1 focus:ring-register" />
          </div>
          {slotError && <p className="col-span-2 text-sm text-deny">{slotError}</p>}
          {teachers.length === 0 && <p className="col-span-2 text-xs text-ink-muted">Add a teacher above first — class timings need one.</p>}
          <button type="submit" disabled={slotSubmitting}
            className="col-span-2 rounded-md bg-register text-white py-2 text-sm font-medium hover:bg-register-light disabled:opacity-60">Add class timing</button>
        </form>
        <div className="bg-surface border border-border rounded-lg divide-y divide-border">
          {slots.map((slot) => (
            <div key={slot.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{slot.className} — {subjectName_(slot.subjectId)}</p>
                <p className="text-ink-muted font-mono text-xs">{WEEKDAYS[slot.weekday]} · {slot.startTime}–{slot.endTime} · {teacherName_(slot.teacherId)}</p>
              </div>
              <button onClick={() => handleDeleteSlot(slot.id)} className="text-xs font-medium text-deny hover:underline">Remove</button>
            </div>
          ))}
          {slots.length === 0 && <div className="px-4 py-8 text-center text-ink-muted text-sm">No class timings yet — add one above.</div>}
        </div>
      </section>
    </div>
  );
}
