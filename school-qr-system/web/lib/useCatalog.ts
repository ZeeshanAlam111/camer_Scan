"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebaseClient";

export interface SubjectOption { id: string; name: string; }
export interface ClassSlotOption { id: string; className: string; startTime: string; endTime: string; }

export function useCatalog() {
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [classSlots, setClassSlots] = useState<ClassSlotOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [subjectsSnap, slotsSnap] = await Promise.all([
        getDocs(collection(db, "subjects")),
        getDocs(collection(db, "classSlots")),
      ]);
      setSubjects(subjectsSnap.docs.map((d) => ({ id: d.id, name: d.data().name })));
      setClassSlots(
        slotsSnap.docs.map((d) => ({
          id: d.id,
          className: d.data().className,
          startTime: d.data().startTime,
          endTime: d.data().endTime,
        }))
      );
      setLoading(false);
    })();
  }, []);

  return { subjects, classSlots, loading };
}
