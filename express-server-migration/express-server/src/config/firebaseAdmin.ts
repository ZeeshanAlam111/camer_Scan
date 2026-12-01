import * as dotenv from "dotenv";
dotenv.config();

import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

/**
 * Relies on GOOGLE_APPLICATION_CREDENTIALS (set in .env) pointing at your
 * downloaded service account key JSON — the standard Google Auth Library
 * lookup, same mechanism used in scripts/setAdminRole.js. No Cloud
 * Functions, no Blaze plan required: this is a plain Node process talking
 * to Firestore + Auth directly, both free on the Spark plan.
 */
if (!getApps().length) {
  initializeApp();
}

export const db = getFirestore();
export const auth = getAuth();
