# School QR Attendance & Fee-Gate System

A working Firebase (Firestore + Cloud Functions) implementation, built
using Scrumban across 5 sprints: student registration + QR issuance, gate
verification with attendance and tailgate detection, both WhatsApp
notification flows, an admin portal, and CI/CD with automated tests.
**No teacher or parent portal** — both are reached exclusively via
WhatsApp (weekly attendance report / one-time registration confirmation).

## Why Firestore changed the design vs. the original Postgres plan

Firestore has no joins, so a few things are deliberately denormalized:

- **`student.feeStatus`** is a live copy of the student's current fee status.
  A Cloud Function trigger (`syncFeeStatusToStudent`) keeps it in sync any
  time a `fees` doc changes. This means the gate-verify endpoint only needs
  **one document read** to decide allow/deny — critical for keeping the
  gate responsive.
- **Attendance doc IDs are deterministic** (`studentId_classSlotId_date`)
  instead of query-then-insert. This makes "mark present" idempotent — if
  the gate device retries a request after a network blip, it won't create
  a duplicate or fail.
- **A "class" is a `classSlot`** — one teacher, one subject, one weekday,
  one time window — because the requirement is "1 teacher has many classes
  at different timings." Students hold an array of `enrolledClassSlotIds`
  rather than a single `classId`.

## Project layout

```
functions/       Cloud Functions backend (TypeScript) — the core API
gate-device/      Python service for the entrance camera hardware
web/              Admin portal (Next.js) — the only client-facing UI
scripts/          One-off setup scripts (admin bootstrap, data seeding)
docs/             WhatsApp template specs for Meta submission
.github/workflows/  CI (every push/PR) and manual-trigger deploy
firestore.rules, firestore.indexes.json, storage.rules, firebase.json
```

## What's included

| Area | File(s) | What it does |
|---|---|---|
| Data model | `functions/src/types/models.ts` | Firestore document shapes |
| QR security | `functions/src/utils/qrToken.ts` | Signed/verifiable QR token (HMAC) — tested in `qrToken.test.ts` |
| Registration | `functions/src/http/registerStudent.ts` | Admin-only: creates student + fee, sends the one-time parent WhatsApp message |
| Card revoke/reissue | `functions/src/http/reissueQrToken.ts` | Bumps `qrTokenVersion`, issues a new token — old card stops working immediately |
| Gate | `functions/src/http/gateVerify.ts` | Allow/deny + attendance marking, called by the gate device on every scan |
| Tailgate | `functions/src/http/uploadTailgateFrame.ts` | Stores the camera frame captured at the moment of a suspected tailgate, returns a signed URL |
| Fee sync | `functions/src/triggers/syncFeeStatus.ts` | Keeps `student.feeStatus` in sync with `fees` |
| Scheduled jobs | `functions/src/scheduled/markOverdueFees.ts`, `weeklyTeacherReport.ts` | Daily overdue sweep; weekly per-teacher WhatsApp report |
| Notifications | `functions/src/notifications/whatsapp.ts` | Shared WhatsApp Cloud API sender — tested in `whatsapp.test.ts` |
| Gate hardware | `gate-device/` | Camera QR scanning, YOLOv8n tailgate detection, offline queue — see `gate-device/README.md` |
| Admin portal | `web/` | Login, student registration + list, gate-activity feed, subjects/class-timing setup — see `web/README.md` |
| Setup scripts | `scripts/setAdminRole.js`, `scripts/seedSubjectsAndSlots.js` | Bootstrap the first admin account; seed initial subjects/class slots |
| WhatsApp templates | `docs/whatsapp-templates.md` | Exact copy + placeholder mapping, ready for Meta Business Manager submission |
| CI/CD | `.github/workflows/ci.yml`, `deploy.yml` | Type-check + test backend, build portal, smoke-test gate-device Python on every push; manual-trigger deploy |

## Running locally (before you deploy anything)

You don't need the Blaze plan, real secrets, or a deploy to test this —
Firebase's emulators run Firestore/Functions/Auth/Storage entirely on your
machine.

**Terminal 1 — backend emulators:**
```bash
cd functions
npm install
cp .secret.local.example .secret.local   # local-only test secret values
npm run build
firebase emulators:start --only functions,firestore,auth,storage
```
This starts an emulator UI at `http://localhost:4000` where you can browse
and edit Firestore data, view function logs, and see Auth users — all
without touching your real project.

**Terminal 2 — admin portal:**
```bash
cd web
npm install
cp .env.local.example .env.local
# set NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true and
# NEXT_PUBLIC_FIREBASE_PROJECT_ID=<your project ID from `firebase use`>
npm run dev
```
Open `http://localhost:3000`.

**Creating a local admin user:** the emulator's Auth starts empty. Easiest
path — open the emulator UI (`localhost:4000` → Authentication), add a
user manually, then run `setAdminRole.js` pointed at the emulator:
```bash
cd scripts
npm install
export FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
node setAdminRole.js --email admin@test.local --password "TestPass123!"
```

**Testing the gate device against the emulator:**
```bash
cd gate-device
export CORE_API_BASE_URL="http://localhost:5001/<your-project-id>/us-central1"
export GATE_DEVICE_KEY="local-test-device-key"   # must match .secret.local
python main.py
```

Once everything works end-to-end locally — registration, QR scan → gate
verify → attendance, tailgate detection — move on to the real deploy
below.

## Setup & deploy

```bash
cd functions
npm install
npm run build
npm test              # 10 automated tests — run these before every deploy

# One-time secrets (production values, not committed):
firebase functions:secrets:set QR_SIGNING_SECRET
firebase functions:secrets:set WHATSAPP_TOKEN
firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
firebase functions:secrets:set GATE_DEVICE_KEYS   # comma-separated device keys

firebase deploy --only functions,firestore:rules,firestore:indexes,storage
```

Then bootstrap the first admin and seed data (see `scripts/`):
```bash
export GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
cd scripts && npm install
node setAdminRole.js --email admin@school.example --password "TempPass123!"
node seedSubjectsAndSlots.js   # edit the placeholders in the file first
```

For local development:
```bash
firebase emulators:start --only functions,firestore
```

CI runs automatically on push/PR (`.github/workflows/ci.yml`). The deploy
workflow (`deploy.yml`) is manual-trigger only and needs two repo secrets:
`FIREBASE_SERVICE_ACCOUNT` (service account key JSON) and
`FIREBASE_PROJECT_ID`.

## What's deliberately NOT built (out of scope by design)

- **Teacher and parent portals** — descoped; both audiences are reached via
  WhatsApp only.

## What's left before a real pilot

1. **Submit the two WhatsApp templates** (`docs/whatsapp-templates.md` has
   everything ready to paste into Meta Business Manager) — external review
   lag, start this regardless of remaining dev work.
2. **Physical actuator integration** — this system currently computes
   allow/deny and displays it; wiring that decision to an actual
   turnstile/electric lock (GPIO relay, etc.) is site-specific and needs to
   know what hardware the school has.
3. **Provision the real Firebase project** and run the setup scripts above
   against it.
4. **End-to-end integration tests** — current automated tests cover the QR
   signing logic and the WhatsApp sender in isolation; there's no
   Firestore-emulator-backed test of the full `gateVerify` flow yet.

## Design decisions worth knowing about

- **Fail-open on gate network outages** (`gate-device/config.py`,
  `FAIL_OPEN_ON_NETWORK_ERROR`): if the backend is unreachable, the gate
  currently lets students in rather than locking everyone out, and queues
  the event locally to sync later. This is configurable — confirm it's the
  right call for the school before deploying (see `gate-device/README.md`).
- **Tailgate detection is advisory, not a hard lock** — it logs a
  suspected mismatch (with a saved frame) for admin review; it doesn't by
  itself stop anyone. Pair with real turnstile hardware if a hard block is
  needed.
