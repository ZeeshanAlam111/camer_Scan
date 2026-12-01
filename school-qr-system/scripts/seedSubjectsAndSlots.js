#!/usr/bin/env node
/**
 * Seeds initial `subjects` and `classSlots` documents. Run this once
 * against a fresh Firestore before the first student registration —
 * the admin portal's registration form reads these collections but has
 * no UI (yet) to create them.
 *
 * Edit SUBJECTS / CLASS_SLOTS below to match the real school, then:
 *   export GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
 *   node seedSubjectsAndSlots.js
 *
 * You'll also need at least one `teachers` document per teacherId
 * referenced below — create those first (or edit this script to create
 * them too).
 */
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

const SUBJECTS = [
  { id: "math", name: "Mathematics" },
  { id: "english", name: "English" },
  { id: "science", name: "Science" },
  { id: "urdu", name: "Urdu" },
  { id: "islamiyat", name: "Islamiyat" },
];

// weekday: 0 = Sunday ... 6 = Saturday
// teacherId must match a document ID that exists in the `teachers` collection.
const CLASS_SLOTS = [
  {
    id: "grade8a-math-mon",
    className: "Grade 8 - Section A",
    subjectId: "math",
    teacherId: "REPLACE_WITH_REAL_TEACHER_ID",
    weekday: 1, // Monday
    startTime: "09:00",
    endTime: "10:00",
  },
  {
    id: "grade8a-math-wed",
    className: "Grade 8 - Section A",
    subjectId: "math",
    teacherId: "REPLACE_WITH_REAL_TEACHER_ID",
    weekday: 3, // Wednesday
    startTime: "09:00",
    endTime: "10:00",
  },
];

async function main() {
  const batch = db.batch();

  for (const subject of SUBJECTS) {
    const { id, ...data } = subject;
    batch.set(db.collection("subjects").doc(id), data);
  }

  for (const slot of CLASS_SLOTS) {
    const { id, ...data } = slot;
    batch.set(db.collection("classSlots").doc(id), data);
  }

  await batch.commit();
  console.log(`Seeded ${SUBJECTS.length} subjects and ${CLASS_SLOTS.length} class slots.`);
  console.log("Remember to replace the placeholder teacherId values with real teacher doc IDs.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
