#!/usr/bin/env node
/**
 * One-off admin bootstrap script.
 *
 * Creates (or finds) a Firebase Auth user by email and sets their
 * `role: "admin"` custom claim, which is what both the Firestore rules
 * and the `registerStudent` Cloud Function check.
 *
 * Usage:
 *   node setAdminRole.js --email admin@school.example --password "TempPass123!"
 *
 * Requires GOOGLE_APPLICATION_CREDENTIALS to point at a service account
 * JSON key with Firebase Admin permissions, e.g.:
 *   export GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
 *   node setAdminRole.js --email admin@school.example --password "TempPass123!"
 *
 * The user must sign out and back in (or force-refresh their ID token)
 * before the new claim takes effect in the admin portal.
 */
const admin = require("firebase-admin");

function parseArgs() {
  const args = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, "");
    args[key] = argv[i + 1];
  }
  return args;
}

async function main() {
  const { email, password } = parseArgs();

  if (!email) {
    console.error("Usage: node setAdminRole.js --email <email> [--password <password>]");
    process.exit(1);
  }

  admin.initializeApp();

  let user;
  try {
    user = await admin.auth().getUserByEmail(email);
    console.log(`Found existing user: ${user.uid}`);
  } catch (err) {
    if (err.code !== "auth/user-not-found") throw err;
    if (!password) {
      console.error(
        `No user found with email ${email}, and no --password was given to create one.`
      );
      process.exit(1);
    }
    user = await admin.auth().createUser({ email, password });
    console.log(`Created new user: ${user.uid}`);
  }

  await admin.auth().setCustomUserClaims(user.uid, { role: "admin" });
  console.log(`Set role=admin on ${email} (${user.uid}).`);
  console.log("The user must sign out/in again for the claim to take effect.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
