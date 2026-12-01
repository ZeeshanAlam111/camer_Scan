import { initializeApp, getApps, getApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

/**
 * No `functions` export anymore — the backend (registration, card
 * reissue, gate verification) runs as a local Express server
 * (see express-server/), not Firebase Cloud Functions, so there's nothing
 * for the Functions SDK to call. See web/lib/api.ts.
 *
 * Optional local testing mode for Firestore/Auth ONLY. Both are free on
 * the Spark plan, so most of the time you can just leave this false and
 * point NEXT_PUBLIC_FIREBASE_PROJECT_ID at your real project — no
 * emulator needed. This toggle exists if you specifically want a fully
 * throwaway local Firestore/Auth instance instead.
 */
let emulatorsConnected = false;

if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true" && !emulatorsConnected) {
  connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "localhost", 8080);
  emulatorsConnected = true;
}
