# Admin Portal (Next.js)

The only web portal in this system — teacher and parent portals were
descoped in favor of the WhatsApp flows already built in Sprint 1.

## Pages

- `/login` — admin sign-in (Firebase Auth email/password)
- `/students` — live list of registered students + a registration form
- `/gate-activity` — live feed of the most recent gate scans and tailgate
  alerts

## Setup

```bash
npm install
cp .env.local.example .env.local   # fill in your Firebase web app config
npm run dev
```

`.env.local.example`:
```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## Creating your first admin account

There's no self-serve signup — this is an internal tool. Create the user in
the Firebase Console (Authentication tab), then set their role claim with a
one-off script using the Admin SDK:

```js
const admin = require("firebase-admin");
admin.initializeApp();
await admin.auth().setCustomUserClaims("<uid>", { role: "admin" });
```

The user needs to sign out/in again (or their ID token needs to refresh)
for the new claim to take effect in the portal.

## Seed data needed before registering a student

The registration form pulls its subject and class-timing options live from
Firestore — `subjects` and `classSlots` need at least one document each
before the form is useful. There's no admin UI for managing these yet
(add them directly in the Firebase Console, or write a seed script).

## Design system

See `tailwind.config.ts` for the token definitions — deep navy `register`
primary, distinct `allow`/`deny`/`alert`/`pending` semantic colors (alert is
deliberately separate from deny: a tailgate suspicion is advisory, not a
hard denial). Newsreader for headers, IBM Plex Sans for UI text, IBM Plex
Mono for tabular data (roll numbers, timestamps, fee amounts).

## Build verification note

This was build-verified in a sandboxed environment that couldn't reach
`fonts.googleapis.com`, so the font-loading step was temporarily swapped to
confirm the rest of the app (routing, types, Tailwind, all 4 pages)
compiles cleanly — it does. The delivered code uses the real `next/font`
Google Fonts imports, which work normally in any environment with internet
access (i.e., your actual dev machine or CI).

## Not yet built

- Fee management UI (marking a fee paid, adjusting due dates) — currently
  only settable via Firestore directly or a future admin action
- Subject/class-slot management UI — same, currently Firestore-console-only
- Revoking/reissuing a lost card (bumping `qrTokenVersion`) — the backend
  supports it, no UI button exists yet
- Pagination on the students list and gate-activity feed (fine at small
  scale, will need it as data grows)
